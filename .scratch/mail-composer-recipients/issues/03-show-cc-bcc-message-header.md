# 03: Show Cc and Bcc in the open message header

**What to build:** In the open message thread, each message header shows the Cc and Bcc recipients alongside the To line when those lists are non-empty, for both inbound and outbound messages. The Sent list keeps showing To recipients only.

**Blocked by:** 02 Cc and Bcc recipients end to end

**Status:** done

- [x] The open message header renders a `cc ...` segment when the message has Cc addresses and a `bcc ...` segment when it has Bcc addresses, for both inbound and outbound messages.
- [x] Segments are omitted when the corresponding list is empty, and the existing `to ...`, sender, date, status badge, body and attachment rendering is unchanged.
- [x] Long recipient lists truncate or wrap within the existing message header without breaking the layout.
- [x] The Sent list continues to show only To recipients.
- [x] Rendering tests cover messages with To only, To + Cc, To + Cc + Bcc, and messages with empty Cc/Bcc (including inbound and outbound fixtures); lint, typecheck, the full test suite and the agent production build are green.

## Comments

- 2026-12-16 — Landed in `1fa1dde6`. `MessageItem` now renders conditional `cc ...` and `bcc ...` segments beside the existing `to ...` segment for inbound and outbound messages, with a wrapping, truncatable recipient block in the metadata row. Added rendering tests covering inbound and outbound To-only, To+Cc, and To+Cc+Bcc fixtures plus long recipient lists, and extended the `getSentMessages` router fixture with Cc/Bcc to verify the Sent list keeps returning To recipients only.
- Verification: `npm run lint` — 0 errors (244 existing warnings); `npm run typecheck` — passed; `npm run test:run` — 341 files / 3143 tests passed; `npm run build:agent` — passed; `npm run check:doc-citations` — 0 broken citations. No browser probe ran.
