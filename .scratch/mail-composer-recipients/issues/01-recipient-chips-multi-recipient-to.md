# 01: Recipient chips for multi-recipient To

**What to build:** In the New message composer, the To field becomes a Recipient field that shows valid addresses as removable Recipient chips and lets a backoffice user send one outbound one-to-one email to several To recipients end to end. The email reaches every To recipient through the provider, every To address is recorded on the outbound `EmailMessage`, the `Conversation` is anchored to the first To address as its Primary recipient, and the daily quota counts each recipient. The plain-text To input is replaced only in the New message composer; the Reply composer stays unchanged.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] The To row of the New message composer shows valid addresses as removable Recipient chips with the project chip style (`rounded-md` pill with border, no avatar), an accessible remove button named for the address, and an inline text input; chips wrap and long addresses truncate.
- [x] Enter, comma, semicolon, Tab and blur commit valid trimmed addresses as chips; pasting a comma/semicolon/whitespace-separated list creates chips for valid addresses and leaves invalid text in the input; clicking a chip's X removes it; Backspace in an empty input removes the last chip.
- [x] Invalid address text stays editable as plain text, never becomes a chip, is visually flagged with a dashed destructive underline and `aria-invalid`, and blocks Send with a sonner toast naming To.
- [x] Addresses are normalized to trimmed lowercase (canonical address), duplicate addresses within To are ignored case-insensitively, and adding more than 50 To addresses is blocked with a sonner notice.
- [x] `conversations.sendNew` accepts `to` as an array of 1–50 valid email strings, trims/lowercases them, rejects empty, invalid, over-limit or duplicate values as bad input, and keeps existing account-permission scoping and error mapping.
- [x] The provider contract for a one-to-one send carries `to` as a string array; the Resend adapter forwards the array to Resend; existing single-recipient callers (reply and other one-to-one sends) wrap their recipient in a one-element array and behave as before.
- [x] A sent message persists all To addresses on the outbound `EmailMessage`; the `Conversation` is created, reused or unarchived for the first To address (Primary recipient) only; an existing `EmailContact` is linked only for the Primary recipient and no contact or conversation is created for the other To recipients.
- [x] Daily quota accounting counts each OUTBOUND `EmailMessage` by total recipients across its To, Cc and Bcc lists, while each `EmailSendLog` row still counts once; a send whose total recipients exceed the available slots fails with `QUOTA_EXCEEDED` before the provider is called and writes no rows; the settings quota progress reflects the same count.
- [x] A provider failure leaves no `EmailMessage`, `Conversation` or attachment rows behind, as before.
- [x] The Reply composer and `conversations.sendReply` are unchanged: single recipient from the conversation's contact address, no Cc/Bcc fields.
- [x] Tests cover the use-case send with an injected adapter (provider payload, persistence, Primary recipient, contact linking, quota rejection, provider failure), quota counting, router validation, Resend adapter mapping, and interactive `RecipientFields` behavior in happy-dom; lint, typecheck, the full test suite and the agent production build are green.

## Comments

- 2026-12-15 — Landed in `9928f8ab`. Replaced the New message To input with `RecipientFields` chips (commit triggers, paste splitting, backspace removal, invalid-address flagging, canonicalization, dedupe and 50-address guard), updated `conversations.sendNew` to accept a canonical `to` array (with forward-compatible Cc/Bcc arrays and total-recipient validation), changed the provider contract to `to: string[]` with Resend mapping, anchored conversation/contact linking to the Primary recipient, and made the daily quota count per recipient across To/Cc/Bcc. Reply composer and `sendReply` are unchanged.
- Verification: `npm run lint` — 0 errors (244 existing warnings); `npm run typecheck` — passed; `npm run test:run` — 341 files / 3132 tests passed; `npm run build:agent` — passed. No browser probe ran.
