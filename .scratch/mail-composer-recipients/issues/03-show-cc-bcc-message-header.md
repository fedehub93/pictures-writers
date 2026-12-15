# 03: Show Cc and Bcc in the open message header

**What to build:** In the open message thread, each message header shows the Cc and Bcc recipients alongside the To line when those lists are non-empty, for both inbound and outbound messages. The Sent list keeps showing To recipients only.

**Blocked by:** 02 Cc and Bcc recipients end to end

**Status:** ready-for-agent

- [ ] The open message header renders a `cc ...` segment when the message has Cc addresses and a `bcc ...` segment when it has Bcc addresses, for both inbound and outbound messages.
- [ ] Segments are omitted when the corresponding list is empty, and the existing `to ...`, sender, date, status badge, body and attachment rendering is unchanged.
- [ ] Long recipient lists truncate or wrap within the existing message header without breaking the layout.
- [ ] The Sent list continues to show only To recipients.
- [ ] Rendering tests cover messages with To only, To + Cc, To + Cc + Bcc, and messages with empty Cc/Bcc (including inbound and outbound fixtures); lint, typecheck, the full test suite and the agent production build are green.
