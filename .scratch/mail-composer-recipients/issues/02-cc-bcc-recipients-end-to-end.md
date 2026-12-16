# 02: Cc and Bcc recipients end to end

**What to build:** A backoffice user can add Cc and Bcc recipients in the New message composer through Gmail-like reveal links on the To row, and those recipients receive the email. Cc and Bcc use the same Recipient chip editing, validation and error feedback as To; the same address cannot appear in more than one Recipient field; the total recipient cap is 100 with 50 per field. The API, provider, quota and outbound `EmailMessage` all carry the Cc and Bcc lists.

**Blocked by:** 01 Recipient chips for multi-recipient To

**Status:** done

- [x] The To row shows `Cc` and `Bcc` reveal controls at its trailing edge while the corresponding row is hidden; clicking `Cc` reveals the Cc row and clicking `Bcc` reveals the Bcc row; once revealed, a row stays visible for that composition session and cannot be hidden, so no addressed field can be sent while hidden.
- [x] Cc and Bcc rows use the same Recipient field behavior as To: chips for valid addresses, commit triggers, paste, X removal, Backspace-on-empty, invalid text flagged with dashed destructive underline and `aria-invalid`, and Send blocked by a sonner toast naming the offending field.
- [x] Duplicate addresses inside one field are ignored case-insensitively; an address already present in another Recipient field is rejected with a sonner toast and not added; at most 50 addresses per field and 100 total across To, Cc and Bcc are enforced client-side with a sonner notice.
- [x] `conversations.sendNew` accepts optional `cc` and `bcc` arrays of valid email strings (0–50 each), requires 1–50 To, enforces a total of at most 100 recipients, rejects duplicates across all three fields after canonicalization, and keeps existing account-permission scoping and error mapping.
- [x] The send use-case passes `to`, `cc` and `bcc` arrays to the provider; the Resend adapter maps them to Resend's native fields and omits `cc`/`bcc` when empty; the outbound `EmailMessage` stores the normalized To, Cc and Bcc lists.
- [x] The send use-case rejects with `QUOTA_EXCEEDED` before calling the provider when the combined To + Cc + Bcc recipient count exceeds the available daily slots, and daily quota accounting includes all Cc and Bcc recipients of outbound messages.
- [x] Cc and Bcc recipients do not anchor conversations or link/create contacts; the `Conversation` remains anchored to the Primary recipient (first To) and existing Contact linking applies only to it.
- [x] The Reply composer and `conversations.sendReply` remain unchanged and continue to record empty Cc/Bcc lists.
- [x] Tests cover interactive `RecipientFields` behavior (reveal links, Cc/Bcc chips, cross-field duplicates, total limit), router validation for arrays and limits, use-case provider payload and persistence of Cc/Bcc, Resend adapter mapping and omission of empty lists, quota rejection/counting across all three fields, and reply regression; lint, typecheck, the full test suite and the agent production build are green.

## Comments

- 2026-12-16 — Landed in `3f868968`. Upgraded `RecipientFields` to the controlled To/Cc/Bcc fields with `Cc`/`Bcc` reveal links on the To row, reveal-once behavior, shared chip/commit/paste/invalid-text handling, cross-field duplicate rejection, and 50-per-field / 100-total notices. `NewMessagePanel` now commits all three fields on Send (toasting the offending field for invalid text), sends the `to`/`cc`/`bcc` arrays, and keeps committed chips visible after a blocked or failed send. The server side from ticket 01 (schema, use-case, provider contract, Resend mapping, quota, anchoring, reply unchanged) was verified and its tests extended for Bcc limits, cross-field Cc/Bcc duplicates and reply persistence of empty Cc/Bcc.
- Verification: `npm run lint` — 0 errors (244 existing warnings); `npm run typecheck` — passed; `npm run test:run` — 341 files / 3136 tests passed; `npm run build:agent` — passed; `npm run check:doc-citations` — 0 broken citations. No browser probe ran.
