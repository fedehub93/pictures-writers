# Browser probe

`scripts/browser-probe.mjs` opens a URL in headless Chrome, performs one click or key press, and
prints what the browser actually did. Reach for it when the behaviour depends on the browser:
navigation, default actions, middle and modifier clicks, the Puck canvas iframe. Its session also
drives drags and double clicks, which a single-action CLI run cannot express.

Unit tests run in happy-dom, which has no navigation and no Puck listener, so a passing test can
sit on top of a broken interaction. The probe is the check that settles it.

## Run it

The dev server must already be running.

```bash
# Does a link navigate?
node scripts/browser-probe.mjs --url http://localhost:3000/ --target a --text Blog

# The editor canvas: the link lives in the iframe
node scripts/browser-probe.mjs --url http://localhost:3000/admin/pages/<id>/builder/ \
  --frame preview-frame --target a --text Blog

# Middle click, modifier click, and Enter on the focused link
node scripts/browser-probe.mjs --url <url> --target a --text Blog --button middle
node scripts/browser-probe.mjs --url <url> --target a --text Blog --modifier ctrl
node scripts/browser-probe.mjs --url <url> --target a --text Blog --key Enter
```

An admin route needs the session cookie:

```bash
node scripts/browser-probe.mjs --url <builder> --cookie "better-auth.session_token=<value>"
```

## Reading the report

| Field | Meaning |
| --- | --- |
| `target` | what matched: tag, `href`, visible text |
| `cancelled` | `defaultPrevented` after every handler ran — `true` means nothing followed the link. `null` when the page navigated away before it could be read |
| `event` | the event that fired (`click` or `auxclick`), its button, and the same `prevented` flag |
| `navigated.top` | the top window changed location |
| `navigated.frame` | the canvas iframe changed location; `null` without `--frame` |
| `navigated.newTabs` | tabs opened behind the page: a middle click, a modifier click, a `_blank` target |
| `errors` | page exceptions raised during the run |

Exit code is `0` when the target was found and the action ran, `1` otherwise.

## Options

| Option | Default | Meaning |
| --- | --- | --- |
| `--url` | — | page to open (required) |
| `--target` | `a` | CSS selector, resolved inside `--frame` when set |
| `--text` | — | exact visible text, to pick one of several matches |
| `--frame` | — | iframe id; the selector is resolved through its `contentDocument` |
| `--button` | `left` | `left`, `middle`, `right` |
| `--modifier` | — | `ctrl`, `meta`, `shift`, `alt`; repeatable |
| `--key` | — | `Enter`, `Tab`, `Space`; focuses the target and presses it instead of clicking |
| `--cookie` | — | `name=value`; repeatable, for routes behind auth |
| `--timeout` | `30000` | how long to wait for the target to appear, in ms |
| `--settle` | `1500` | how long to wait after the action before reading the result, in ms |
| `--port` | `0` | devtools port; `0` lets Chrome pick one per run |

## Notes

- Chrome or Edge is required. Set `CHROME_PATH` if neither is in a standard location.
- The probe dispatches real input events at the element's coordinates instead of calling
  `element.click()`, because a middle click only produces an `auxclick` through real input. The
  coordinates are mapped through the canvas iframe's CSS transform.
- `runProbe` is exported: import it for a flow that needs more than one action, or import
  `withSession` to keep one browser across several actions. The session also exposes
  `doubleClickAt`, and `canvasPoint`/`dragBy`, which take canvas pixels and convert them.
- The canvas itself is described in `docs/puck-canvas.md`.

## The agent environment

Agent sessions do not run against `pictures_writers_dev`. That database can be a restored
production dump — real users, real content, real session tokens — and a probe that writes
there would put synthetic pages next to real data.

```bash
npm run agent:env     # once: creates .env.agent (agent database URL, agent-only secrets)
npm run agent:seed    # applies pending migrations, creates the probe user, resets the probe page
npm run dev:agent     # next dev against .env.agent
npm run build:agent   # the production build against the same database
```

`dev:agent` and `build:agent` refuse to run unless `.env.agent` points at
`pictures_writers_agent` on localhost, and `builder-probe` repeats that check before signing in. The probe logs in through
`/api/auth/sign-in/email` as `PROBE_ADMIN_EMAIL`: it never reads `BETTER_AUTH_SECRET` and never
touches the development database.

The seeded probe page at `/probe` contains five blocks:

- `Container` — anchored link `#probe-anchor-link` (`Jump to heading`) to `#probe-heading`
- `Container` — anchored link `#probe-anchor-full` (`Jump to heading (full URL)`) to `/probe/#probe-heading`
- `Heading` — `#probe-heading` (`Probe heading`)
- `Text` — `#probe-hover` with hover Decoration and Typography styles
- `Icon` — `#probe-icon` (`circle-chevron-down`)

The seed also creates a **Probe post template** (`PROBE_TEMPLATE_ROOT_ID` in `.env.agent`), a
`POST_DETAIL` template with a Heading, Text, Button and Image whose sample is the probe post. Open
its builder to drive the dynamic-value picker end to end;
`scripts/probe-steps/dynamic-value-picker.json` asserts the popover's context groups, sample
previews and search, both triggers (canvas toolbar button and `{{` typeahead in the Content and
sidebar fields), the whole-value link and image chips with their canvas previews, and the
save-time unrecognized-token warning. Every outcome is a `waitFor` assertion, so a missing chip,
preview, value or toast fails the run:

```bash
# replace <id> with PROBE_TEMPLATE_ROOT_ID from .env.agent, or read it in the shell
node --env-file=.env.agent scripts/builder-probe.mjs \
  --url "http://localhost:3000/admin/page-templates/<id>/" \
  --steps scripts/probe-steps/dynamic-value-picker.json --server
```

Run `npm run agent:seed` first (and again afterwards) so the template starts from its fixture and the
steps' save does not persist into the next run.

## Driving the builder

`scripts/builder-probe.mjs` logs in as the probe user, opens the builder, waits for the canvas
iframe to render, then runs a JSON list of steps. Typing into the canvas needs several actions
in one browser, which a single `runProbe` call cannot do; this reuses the same CDP layer through
`withSession`.

```json
[
  { "action": "focus" },
  { "action": "press", "key": "a", "modifiers": ["ctrl"] },
  { "action": "press", "key": "b", "modifiers": ["ctrl"] },
  { "action": "read", "target": ".ProseMirror" }
]
```

```bash
npm run agent:seed
node --env-file=.env.agent scripts/builder-probe.mjs --steps steps.json
node --env-file=.env.agent scripts/builder-probe.mjs --steps steps.json --server
```

`--server` starts `scripts/dev-agent.mjs` when nothing answers, waits for the app, and stops it
when the run ends: a session should not have to start, poll and kill `next dev` by hand.
`npm run agent:probe -- --steps …` does not work: npm 12 swallows the flags after `--`, so the
command goes through node to load `.env.agent`.

The report is JSON on stdout: one entry per step, plus `errors` (page exceptions). A failed step
exits `1` with `step N (action): …`.

Every target-resolving step accepts an optional `frame`: omit it to inherit `--frame`, set
`"frame": "top"` (or `""` / `null`) to target the top admin document, or name another iframe.
That lets one run click a block in the canvas and then click the properties panel or a dialog:

```json
[
  { "action": "click", "target": "#probe-icon" },
  { "action": "click", "target": "[data-accordion-field='animations']", "frame": "top" },
  { "action": "click", "target": "button[aria-label^='Choose animation']", "frame": "top" },
  { "action": "click", "target": "[data-animation-preset='bounce']", "frame": "top" },
  {
    "action": "waitFor",
    "expression": "document.getElementById('preview-frame').contentDocument.querySelector('#probe-icon')?.classList.contains('puck-anim-bounce')"
  }
]
```

`evaluate` always runs in the top document, regardless of any step `frame`. `waitFor` too: its
expression polls until truthy, so reach into the canvas explicitly (the example above does) and
prefer it over a fixed `wait` after a mutation, navigation or cache revalidation. Accordion fields
expose `data-accordion-field="<slug>"` on their trigger, for example
`[data-accordion-field='animations']` in the top document before clicking the field's opener.

| Action | Fields | Reports |
| --- | --- | --- |
| `click` | `target`, optional `text`, `button`, `modifiers` | the matched tag and text |
| `doubleClick` | `target`, optional `text`, `button`, `modifiers` | the matched tag, the `dblclick` that fired, and where the caret landed |
| `hover` | `target`, optional `text` | the matched tag after the pointer moves to its centre; read `getComputedStyle` in an `evaluate` step to verify the hover state |
| `drag` | `target` (or `x`/`y` canvas coordinates), optional `text`, `dx`, `dy` | `from` (canvas point, screen point, element under it), `to` (canvas), `distance`, `scale` |
| `focus` | optional `target` (default `.ProseMirror`), `attempts` | `{ attempts, focused, tag }` |
| `type` | `text` | — (types at the caret, via `Input.insertText`) |
| `press` | `key`, optional `modifiers` | — (letters, digits, `Enter`, `Tab`, `Space`, arrows, `Escape`, `Backspace`) |
| `read` | `target` | `{ tag, text, html }` |
| `exists` | `target` | `found` |
| `wait` | `ms` | — |
| `waitFor` | `expression`, optional `timeout` (default 10000), `interval` (default 100) | the first truthy value, `attempts`, `waitedMs` |
| `evaluate` | `expression` | the expression's value, in the top document |

Notes that save a run:

- `target` resolves inside the step's `frame` (default `--frame`, which defaults to
  `preview-frame`), so `h2` is the block's heading and not the admin chrome. Use
  `"frame": "top"` for the properties panel and dialogs, and check the step report's `frame`
  field when a selector unexpectedly matches in the other document.
- `focus` is what puts the caret in the inline editor. A click on the block selects it and the
  editor takes the caret, but an automation click can land before Tiptap is ready to accept one;
  `focus` clicks until `document.activeElement` is contenteditable and reports how many attempts
  that took. `attempts: 2` is a fact worth recording, not noise.
- The toolbar sits in the block action bar with `title="Bold"`, `title="Italic"`,
  `title="Underline"`; `Add link` and `Text color` are the labelled buttons.
- **Format with shortcuts, assert the toolbar.** `press` with `ctrl` applies bold, italic and
  underline every time (3/3 runs); clicking the toolbar button is racy, because the mousedown
  moves focus out of the iframe and Tiptap sometimes restores the selection after the command has
  run, so the mark silently does not apply. Use the shortcut for the effect, and `exists` on
  `button[title="Bold"]` to prove the button is there. The button itself is a manual check.
- `read` on `.ProseMirror` returns the editor's HTML — what Save persists.
- **Repeated fragment click.** `#probe-anchor-link` and `#probe-anchor-full` both point at
  `#probe-heading`. Scroll the heading below the viewport, click an anchor, scroll back, and
  click it again: both clicks must scroll the heading into view even with `#probe-heading`
  already in the URL. The fragment-only Smart link renders as a native `<a>`, while the full
  URL to the current page is handled by `SmartLinkAnchor` (see `docs/puck-canvas.md`).
- Seeding is the reset: `npm run agent:seed` rewrites the probe page from its fixture, so a run
  that typed into the canvas starts from a known state next time.
- `--login-only` prints the cookie name the sign-in produced and nothing else, which is what
  separates "the server is down" from a 403 (`Missing or null Origin`) or a 400
  (`Invalid email`).

### Dragging and double-clicking

These two gestures answer questions happy-dom cannot: whether a press starts a drag, and whether
a double click reaches the block at all. They stay a tool a human or an agent launches and reads,
not a test in CI. Both are steps of `builder-probe` because both need several events on one page.

```json
[
  { "action": "drag", "target": "h2", "dx": 0, "dy": 400 },
  {
    "action": "evaluate",
    "expression": "Array.from(document.getElementById('preview-frame').contentDocument.querySelectorAll('[data-puck-component]')).map((el) => el.textContent.trim())"
  },
  { "action": "doubleClick", "target": "h2" }
]
```

- **`drag`** presses the element's centre (or the `x`/`y` point inside the frame), holds for
  250 ms, moves in six steps with the button down, then releases. The hold is what makes it a
  drag: Puck activates dnd-kit's `PointerSensor` with `Delay(200) + Distance(5)`, so a press
  that moves straight away is a click with a wobble. `dx` and `dy` are **canvas pixels**, not
  screen pixels: the builder scales the iframe to fit the preview pane, and the step multiplies
  them by that scale (reported as `scale`) before sending pointer events. `from.hit` names what
  the press landed on — a press inside `.ProseMirror` never drags, because dnd-kit refuses
  targets inside `[contenteditable]`, and that is the fact a failed drag otherwise hides.
- **`doubleClick`** sends two press/release pairs at the same point, with `clickCount` 1 and
  then 2. That is what makes the browser synthesise a real `dblclick` with `detail: 2`; two
  `click` steps never do. The step reports `event` (`detail`, `target`, `connected`, `prevented`,
  `inContenteditable`) and `caret` (`activeTag`, `contenteditable`, `anchorOffset`,
  `selectionInsideActive`), so "the double click reaches the block and the caret is in the text"
  is a single line of JSON. On a cold dev server the inline editor's lazy chunk can mount under
  the gesture: the event still fires but `connected` is `false` and the caret stays on `body` —
  the DOM the press landed on was replaced. A `wait` step before the double click is the remedy,
  the same reason `focus` retries.
