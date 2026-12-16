Status: ready-for-agent
Labels: ready-for-agent

# Mail composer recipient fields with Cc and Bcc

## Problem Statement

A backoffice user composing a **new outbound one-to-one email** can only address one recipient through a plain text `To` input. There is no way to add Cc or Bcc recipients, even though the message model already stores `ccAddresses` and `bccAddresses` and inbound mail already populates them. Outbound messages write both lists as empty.

The plain input also gives poor feedback while addressing: an accepted address is not shown as a **Recipient chip**, so multiple addresses cannot be managed cleanly, and invalid text is not flagged before sending. Common business flows — keeping a colleague informed with Cc, hiding recipients with Bcc, or sending the same message to several people — are therefore awkward or impossible.

## Solution

Upgrade the **Recipient field** of the New message composer to hold multiple **Recipient chips** in To, Cc and Bcc, with Gmail-like chip editing and validation and the project's own visual style. Cc and Bcc stay hidden behind `Cc` and `Bcc` reveal links on the To row and open on demand. An address becomes a chip only when it is valid; invalid text stays editable in the field with a dashed red underline, and sending is blocked with a sonner toast naming the offending field.

On the server, sending a new message accepts arrays for To, Cc and Bcc, validates them with the same rules as the client, hands all recipients to the provider, persists all three lists on the outbound `EmailMessage`, and anchors the **Conversation** to the **Primary recipient** (the first To address). The daily transactional quota counts every recipient separately, matching the provider's published accounting. The open thread header shows Cc and Bcc when present. The Reply composer is unchanged.

## User Stories

1. As a backoffice user, I want to enter several To recipients as removable Recipient chips, so that I can send one message to more than one primary recipient.
2. As a backoffice user, I want to add Cc recipients, so that colleagues receive a copy while the To recipients remain the primary audience.
3. As a backoffice user, I want to add Bcc recipients, so that I can send a copy without exposing their addresses to other recipients.
4. As a backoffice user, I want Cc and Bcc hidden until I click their reveal links on the To row, so that the composer stays compact for ordinary messages.
5. As a backoffice user, I want a revealed Cc or Bcc row to stay visible while I compose, so that I never send addresses from a field I cannot see.
6. As a backoffice user, I want a valid address to turn into a Recipient chip when I press Enter, comma, semicolon or Tab, or when I leave the field, so that addressing feels natural.
7. As a backoffice user, I want pasting several separated addresses into a Recipient field to create chips for the valid ones and flag the invalid ones, so that bulk addressing is fast.
8. As a backoffice user, I want to remove a Recipient chip by clicking its X, so that I can correct a recipient without retyping the list.
9. As a backoffice user, I want Backspace in an empty Recipient field to remove the last chip, so that keyboard-only editing is quick.
10. As a backoffice user, I want invalid address text to stay editable as plain text with a dashed red underline, so that I can see and fix the mistake instead of losing what I typed.
11. As a backoffice user, I want Send blocked with a sonner toast naming the field that still contains invalid text, so that I know exactly what to fix.
12. As a backoffice user, I want the same address rejected from a second Recipient field with a clear notice, so that I do not accidentally address the same person twice.
13. As a backoffice user, I want typing the same address twice in one field to be ignored automatically, so that the chip list stays clean.
14. As a backoffice user, I want a postbox-level guard on the number of recipients, so that I cannot exceed the provider's per-message limits.
15. As a backoffice user, I want addresses normalized to trimmed lowercase form, so that `Alice@Example.com` and `alice@example.com` are treated as the same address.
16. As a backoffice user, I want the first To address to act as the conversation's Primary recipient, so that the sent message appears in the thread for the main correspondent.
17. As a backoffice user, I want Cc, Bcc and additional To addresses not to create extra conversations or contacts, so that my inbox is not fragmented by copies.
18. As a backoffice user, I want an existing Contact linked to the conversation when the Primary recipient matches it, so that the conversation keeps the contact's name and identity.
19. As a backoffice user, I want the message sent to every To, Cc and Bcc recipient, so that the email reaches all intended people.
20. As a backoffice user, I want the sent `EmailMessage` to record the To, Cc and Bcc lists, so that the thread has an accurate record of who received the message.
21. As a backoffice user, I want the daily quota to count every recipient of a message separately, so that the installation's quota guard matches the provider's actual quota accounting.
22. As a backoffice user, I want the send rejected before contacting the provider when there are not enough daily quota slots for all recipients, so that partially counted sends never happen.
23. As a backoffice user, I want a provider failure to record nothing, so that failed sends do not pollute threads or quota history.
24. As a backoffice user, I want to see Cc and Bcc in the open message header when present, so that I can verify who received a sent message and who was copied on an inbound one.
25. As a backoffice user, I want the Sent list to keep showing only To recipients, so that it stays scannable while the thread holds the full recipient detail.
26. As a backoffice user, I want the Reply composer to behave exactly as before, so that replying to a thread stays simple.
27. As a backoffice user who can access an email account, I want sending to keep the existing account-permission check, so that recipients cannot be abused on accounts I cannot use.
28. As a keyboard and screen-reader user, I want labelled Recipient fields, labelled remove buttons, `aria-invalid` on invalid text and accessible reveal controls, so that the new composer is usable without a mouse.
29. As a backoffice user, I want chips to wrap inside the composer and long addresses to truncate, so that many or long recipients do not break the layout.
30. As a backoffice user, I want the composer controls disabled while a send is pending, so that I cannot change recipients mid-send.

## Implementation Decisions

### Domain terms and grouping

- **Recipient field**: one of the To, Cc or Bcc rows of the New message composer. To requires at least one chip; Cc and Bcc default to empty.
- **Recipient chip**: a validated email address shown as a removable pill inside a Recipient field. Invalid text never becomes a chip.
- **Primary recipient**: the first address in the To field after canonicalization. It anchors the `Conversation` and the linked `EmailContact`. Additional To, Cc and Bcc recipients receive the message without anchoring a conversation or contact.
- **Canonical address**: addresses are trimmed and lowercased (`normalizeEmail` semantics) so identity, deduplication and storage agree with the Contact identity rule (ADR-0034). Format validation stays at the Zod boundary.
- **Conversation reuse**: a reused non-deleted conversation for the account and Primary recipient is unarchived and receives the message, as today. Multiple recipients do not create multiple conversations.
- No Prisma migration is needed: `EmailMessage.ccAddresses` and `EmailMessage.bccAddresses` already exist. Inbound mail continues to store them as before.

### Composer UI

- The New message composer keeps its current layout (From, To, Cc, Bcc, Subject, body, attachments, actions) and its left label column. The three recipient rows share one new controlled component covering the reveal links, chip lists, text inputs and validation state.
- Each Recipient field renders Recipient chips inline with a text input:
  - chips use the project's existing chip language (`rounded-md` pill with border, neutral surface, truncating address text and an accessible X remove button named `Remove <address>`); no avatar or initial is shown;
  - a chip is created only when trimmed text is a valid email under the shared validation rule;
  - commit triggers: Enter, comma, semicolon, Tab, blur;
  - pasting a list separated by comma, semicolon or whitespace splits it, creating chips for valid addresses and leaving invalid text in the input flagged;
  - Backspace in an empty input removes the last chip; clicking a chip's X removes that chip;
  - duplicate addresses within the same field are ignored case-insensitively; an address already present in another Recipient field is rejected with a sonner toast and not added;
  - limits: at most 50 addresses per field and 100 addresses total, enforced client-side with a sonner notice.
- Cc and Bcc reveal:
  - the To row shows `Cc` and `Bcc` reveal controls at its trailing edge while the corresponding rows are hidden;
  - clicking `Cc` reveals the Cc row; clicking `Bcc` reveals the Bcc row;
  - once revealed, a row stays visible for that composition session; there is no hide control, so no field containing addresses can be sent while hidden.
- Invalid text:
  - remains plain editable text in the field, never converted to a chip;
  - shown with red destructive text plus a dashed red underline and `aria-invalid` on the input;
  - no inline error message under the row (to keep row height stable);
  - `Send` is blocked and a specific sonner toast names the field (e.g. `Fix or remove the invalid email address in To`).
- Sending:
  - the payload sends arrays for `to`, `cc` and `bcc`; empty Cc/Bcc are sent as empty arrays or omitted consistently with the API schema;
  - the existing checks (account selected, To present, subject present, body present) remain, with To validated as at least one valid chip and no invalid pending text in any field;
  - controls are disabled while the send mutation is pending;
  - no draft persistence is added.
- Accessibility: fields keep their `aria-label` (`To`, `Cc`, `Bcc`), chips have labelled remove buttons, invalid inputs are `aria-invalid`, reveal controls are keyboard accessible buttons.

### API, provider and persistence

- New message input schema (`conversations.sendNew`):
  - `to`: array of valid email strings, 1–50 items;
  - `cc` and `bcc`: optional arrays of valid email strings, 0–50 items each;
  - total recipients across all three fields ≤ 100;
  - all addresses trimmed and lowercased by the schema/normalization;
  - no address may appear more than once across all three fields after canonicalization; violations are rejected as bad input;
  - existing `emailAccountId`, `subject`, `bodyHtml`, `attachments` stay unchanged.
- The send-new-message use case accepts arrays and resolves the Primary recipient from the first To address. It calls the provider with all three arrays, then persists all three arrays on the outbound `EmailMessage`.
- Provider contract: the one-to-one send parameters carry `to: string[]` plus optional `cc` and `bcc` arrays. The Resend adapter maps them to Resend's native `to`, `cc`, `bcc` fields, omitting empty Cc/Bcc; existing reply/automation callers wrap their single recipient in a one-element array. Other callers' behavior is unchanged.
- Outbound message creation helper accepts Cc/Bcc arrays (defaulting to empty for reply), so reply keeps writing empty Cc/Bcc.
- The reply composer and `conversations.sendReply` are unchanged: single recipient is the conversation's Primary recipient/contact address.
- `conversations.getSentMessages` remains To-only in its returned recipients shape. `conversations.getOne` already returns `ccAddresses` and `bccAddresses` on each message; no change needed there.

### Quota accounting

- Resend counts each To, Cc and Bcc recipient as a separate email toward its daily quota. The installation's `maxEmailsPerDay` guard must follow the same rule.
- `getEmailsSentToday` counts each OUTBOUND `EmailMessage` by the total number of recipients in its To, Cc and Bcc lists (not by row count), plus one per `EmailSendLog` row as today.
- Before calling the provider, the new-message use case requires at least as many free slots today as the total number of recipients in the message; otherwise it fails with the existing `QUOTA_EXCEEDED` error. Reply keeps one recipient and therefore its existing quota behavior.

### Thread display

- In the open thread, each `MessageItem` shows `to ...` as today and appends `cc ...` and `bcc ...` segments when the corresponding arrays are non-empty, for both inbound and outbound messages. Text truncates/wraps within the existing message header.
- The Sent list stays unchanged and shows To recipients only.

## Testing Decisions

Good tests assert observable behavior at module/component boundaries, not private helpers or implementation structure. Seams confirmed with the user:

1. **Use-case seam — `sendNewMessage`** (real test database + injected `EmailProviderAdapter`, following the existing new-message tests):
   - provider receives `to`/`cc`/`bcc` arrays with canonical addresses;
   - outbound `EmailMessage` stores all three lists and attachments as before;
   - `Conversation` is created/reused/unarchived for the Primary recipient only;
   - existing Contact linking uses the Primary recipient and is not created/linked for Cc, Bcc or extra To;
   - quota rejects when free slots are fewer than total recipients and does not call the provider or write rows;
   - provider failure records nothing.
2. **Quota seam — `getEmailsSentToday` / `getTodayEmailsAvailable`** (existing quota tests):
   - an outbound message with multiple To/Cc/Bcc counts the sum of its recipients;
   - `EmailSendLog` rows still count once each;
   - unconfigured limit still returns infinite availability.
3. **Router seam — `conversations.sendNew`** (existing router tests):
   - accepts arrays and forwards them to the use case;
   - rejects empty To, invalid addresses in any field, more than 50 per field, more than 100 total, and duplicate addresses across fields;
   - keeps account-permission scoping and error mapping.
4. **Provider seam — `ResendAdapter.sendOneToOne`** (existing fake Resend client tests):
   - maps `to`/`cc`/`bcc` arrays to Resend `emails.send` payload;
   - omits `cc`/`bcc` when empty;
   - preserves attachment, header and idempotency behavior.
5. **UI seam — new `RecipientFields` component** (happy-dom interactive tests using `createRoot` + `act`, as in the existing Puck component tests):
   - commit keys and paste create chips for valid addresses;
   - invalid text does not become a chip and renders flagged/`aria-invalid`;
   - replace/remove with X and Backspace-on-empty; toggle links reveal Cc and Bcc and stay visible;
   - duplicate-within-field ignored, duplicate-across-fields rejected, limits enforced.
6. **Rendering seam — `MessageItem`** (existing static rendering tests):
   - header includes Cc/Bcc segments when present and omits them when empty;
   - existing To/date/body/attachment rendering is unchanged.

The `NewMessagePanel` wiring (sonner toast on invalid Send, payload assembly, mutation pending state) is verified through typecheck, lint, build and the use-case/router contracts; no new mocked-hook component seam is introduced. Before closing the work run lint, typecheck, the full test suite and the agent production build.

## Out of Scope

- Cc/Bcc or Reply-all in the Reply composer.
- Draft persistence or Gmail's "Draft saved" indicator.
- Contact autocomplete/suggestions and avatars/initials inside Recipient chips.
- Editing recipients after a message has been sent.
- Showing Cc/Bcc in the Sent list or conversation list preview.
- Adding Cc/Bcc to marketing sends, single sends, templates or automations.
- Database schema changes or migrations.
- Creating conversations or contacts for Cc, Bcc or secondary To recipients.
- Provider implementations beyond the existing Resend adapter (the adapter contract changes, but only Resend ships).
- Changing inbound parsing or inbound account-routing rules.
- Localization changes; UI copy stays in English like the rest of the mail module.

## Further Notes

- Resend's published docs state that multiple To, Cc or Bcc recipients in a sent email count as separate emails toward the transactional quota, and support `to`, `cc` and `bcc` arrays on `emails.send`; To is documented with a 50-address cap. The agreed 50-per-field / 100-total limits stay within the provider's per-field constraints.
- The existing schema columns and inbound mapping mean this feature extends outbound behavior only; the spec is careful not to imply a new migration.
- Domain vocabulary was recorded in `GLOSSARY.md` during grilling: **Primary recipient**, **Recipient field**, **Recipient chip**, plus the updated definitions of **Conversation** and **Outbound one-to-one email**.
- The "Bozza salvata" text in the reference screenshot belongs to Gmail; it is not a feature of this composer.
