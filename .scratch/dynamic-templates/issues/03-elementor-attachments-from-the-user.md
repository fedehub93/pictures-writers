# Elementor attachments from the user

Type: task
Status: resolved

## Question

Collect from the user the Elementor screenshots (dynamic tags on a text field, dynamic tags on an image field, site settings fields) as the visual reference for the downstream tickets: "Composing free text and dynamic values" and "Prototype: the dynamic tags picker".

## Answer

Resolved at charting, 2026-12-28. The user provided **1 screenshot out of 3** (the other two declared similar and not re-sent): Elementor's **Heading** widget with the **Title** field containing free text ("sadasda") and, inside the field on the right, the **dynamic tags button** (database icon); the open dropdown lists the sources grouped by context:

- **Post**: Excerpt, ID, Terms, Time, Title
- **Archive**: Description, Meta, Title
- **Site**: Page Title, Site Tagline, Site Title

Relevant facts for the downstream tickets:

1. The picker is **contextual to the single field** (a button inside the field), not a separate panel.
2. Sources are **grouped by context** (current entity / archive / site) — matching the "entity sources + global sources" structure fixed at charting.
3. **Free text and the dynamic tag coexist in the same field** (the tag icon is active while text is written) — direct input for the composition ticket.

The original image lives only in chat (not saved to a file): this description is the durable reference. More screenshots (image field, site settings) can be requested from the user in the downstream tickets — a model that can read images will be needed.
