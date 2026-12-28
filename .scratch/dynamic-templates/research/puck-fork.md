# Research: what `@puckeditor/core` 0.24 offers for typed dynamic tags

Ticket: "Cosa offre il fork di Puck per i dynamic tags" (`.scratch/dynamic-templates/issues/02-...`).
Method: read the real code — the reference clone at `.reference/puck` (upstream `measuredco/puck`, tag `v0.24.0`, commit `d14401c`; read-only in the main repo), the installed `@puckeditor/core@0.24.2` type declarations and CHANGELOG, and this repo's Puck layer. Clone paths are relative to the clone root; app paths are relative to the repo root unless absolute. Facts verified in code are marked **[code]**; inferences are marked **[assumption]**.

## 0. Executive summary

- `@puckeditor/core` is **not a private fork**: it is upstream Puck itself, rescoped to the `puckeditor` org (clone `packages/core/package.json`: name `@puckeditor/core`, version `0.24.0`; installed: `@puckeditor/core@0.24.2`, homepage `puckeditor.com`; repo dependency is `^0.24.2`). **[code]** "Changing the fork" would mean creating a real fork for the first time — today upgrades are upstream releases. The clone lags the installed package by two patch releases. **[code]**
- Typed dynamic tags need **no core changes**. Every seam required is either already used by this repo (custom fields, metadata pipeline, hydration-time resolution) or shipped by the core and unused here (`AutoField` composition, `resolveFields`, `fieldTransforms` — the last already used by the repo on `<Render>`).
- The custom-field contract is rich enough for a picker: a custom `render` receives `field`, `name`, `id`, `value`, `onChange(value, uiState?)`, `readOnly` (declared) plus `Label`/`label`/`labelIcon` at runtime, and may call `createUsePuck()` to read sibling props and editor state. **[code]**
- "Adorning a native field" is possible without forking — `overrides.fieldTypes` wraps the default control as `children` — but this repo's panel grammar already **forbids native sidebar fields** except canvas-authored richtext, so the dynamic toggle belongs inside the existing custom fields, where the app already builds exactly this kind of UI. **[code]**
- **Puck 0.24 has no `templates` config option at all.** `ConfigInternal` has exactly three keys (`categories`, `components`, `root`); the only "Template" in the repo is a userland demo block. **[code]** The ticket's premise (and the map's "l'opzione `templates` di Puck non è mai usata nel repo") is therefore wrong in a useful way: it is not unused, it is nonexistent. Page-type templates are purely an app concept.
- The **collection-preview pattern** (server snapshot → Puck `metadata` → canvas renders and custom fields) extends to "sample entity for a template" with app-side changes only. The core's own answer to preview-time data (`resolveData`/`resolveFields`) exists and is per-instance, but the repo deliberately avoids it in favour of the metadata snapshot (zero browser fetches, zero editor re-resolve churn). **[code]**
- Upgrade risk is concentrated in the app's existing deep couplings (custom shell, text-edit gate, action-bar override, canvas stylesheet), not in anything dynamic tags would add. The 0.24.x seams relevant here are the newest part of the API; upstream labels the overrides API "highly experimental" — pin upgrades and re-run the `docs/puck-canvas.md` checklist. **[code]**

## 1. Custom field components

### 1.1 What the core provides **[code, clone]**

**Prop signature** — `packages/core/types/Fields.ts` lines 164–171:

```ts
type CustomFieldRender<Value> = (props: {
  field: CustomField<Value>;   // the full descriptor: label, labelIcon, metadata, your own params
  name: string;                // prop name, e.g. "title"
  id: string;                  // unique field instance id
  value: Value;
  onChange: (value: Value, uiState?: Partial<UiState>) => void;
  readOnly?: boolean;
}) => ReactElement;
```

`CustomField` (lines 173–178) adds `contentEditable?` and `key?` (forces remount when `resolveFields` swaps the render fn per instance). `BaseField` (19–24): `label?`, `labelIcon?`, `metadata?` (free-form `Record<string, any>`), `visible?`. At runtime the renderer also passes `Label` (the internal label component), `label`, `labelIcon`, `name?`, `onToggle?`, `expanded?` (`components/AutoField/index.tsx` lines 43–54, 247–249 — `FieldPropsInternal`).

**Registration — there is no global field registry.** Custom fields are declared per component: `config.components.MyComp.fields.myProp = { type: "custom", render }`. The config-level `fields` key (`types/Config.tsx` 249–259) is a **TypeScript generic only**, used to type-check new field types introduced via `overrides.fieldTypes`; grep finds zero runtime consumers. **[code, clone]**

**Renderer** (`components/AutoField/index.tsx`): `defaultFields` (lines 58–69) maps native type strings to components; the effective map is `overrides.fieldTypes` over defaults (96–112); `type: "custom"` uses `field.render` itself (205–216); an unknown type throws (223). Custom/overridden fields read their value from the field store (`readsValueFromStore`, 116–117) and `onChange` is wired through store sync + `useLocalValue` to avoid caret jumps (123–149).

**Composition primitives exported by the package** (verified in `dist/index.d.ts` and the clone's `bundle/core.ts`): `AutoField`, `FieldLabel`, `FieldGroup` (+ `FieldGroup.Item`), `FieldTab`, `Button`, `IconButton`, `Drawer`, `InlineTextField`, `ActionBar.*`. So a custom field can embed a **native** field via `<AutoField field={{ type: "textarea", ... }} value={...} onChange={...} />` without importing internals — the native field components themselves (`components/AutoField/fields/*`) are deliberately not exported. **[code]**

**Clone examples**: `apps/docs/pages/docs/extending-puck/custom-fields.mdx` (basic custom input, `<FieldLabel>`, nested `<AutoField>`, `onChange(value, uiState)`); `apps/docs/pages/docs/api-reference/fields/custom.mdx` (params table, `key` for `resolveFields` remounts); `apps/demo/config/blocks/Template/client.tsx` 31–115 — a real custom field mixing `createUsePuck()`, `FieldLabel`, `AutoField`, a `Button`, `localStorage` and `resolveData`.

### 1.2 What the app already does **[code, app]**

Every panel control is an inline custom field wrapped by `withAccordionField` (`src/puck/utils/with-accordion-field.tsx`), which supplies the accordion chrome; `withContentField` (`src/puck/utils/with-content-field.tsx`) adds the nested-object convention (`value` / `update(key, value)` / `reset(key)`). Examples:

- `src/puck/fields/image/index.tsx` — `ImageField`: `{ value: ImageProps, onChange }`, value is the whole object (src/alt/href/objectFit/loading + derived width/height/blurDataURL); the Media picker is `ImageView`.
- `src/puck/fields/form/index.tsx` — `FormField`: saved prop is only `{ id }`; content is hydrated at render (`hydratePuckForms`, called from `hydratePublishedPage`). Precedent for "thin reference stored, entity resolved later".
- `src/puck/fields/link/` — the Smart-link picker: `SidebarDialog` two-pane editor with a local draft committed on Save; saved `LinkProps` is a **typed union** distinguished by `type`, with `getSmartLinkType`/`SMART_LINK_TYPE_LABELS` (`types.ts`). The closest UI + data precedent for a dynamic-tag field.
- `src/puck/fields/animation/index.tsx` — a custom field that also writes **session-only preview state** to a Zustand store (`useEditorStore`) without touching the document.
- `src/puck/blocks/LatestPosts/field.tsx` — a custom field that reads server data via `usePuckMetadata()` to build its category Select.

`with-accordion-field.tsx` documents that custom-field renders may call hooks (including `usePuck`) and warns about React Compiler's hook caching — the clone confirms `createUsePuck()` inside a field render is the sanctioned pattern (demo Template block; `lib/use-puck.ts` — always pass a selector).

The forms builder (`src/modules/forms/builder/`) is **not** built on Puck's field API: it is an own designer (dnd-kit + Zustand) with a registry of elements each contributing designer/form/properties components and Zod schemas. Its value for this ticket is stylistic only (typed fields + property panels + Zod), not a Puck seam. **[code, app]**

### 1.3 Fit for dynamic tags

A dynamic tag field is an ordinary custom field. Store a typed union in the prop — the Smart-link union is the precedent; e.g. `{ mode: "static", value } | { mode: "dynamic", source: "post.title" }` — render the picker with the shared dialog/panel chrome, commit via `onChange`. For per-instance field shapes (e.g. the same Textarea field offering different sources depending on the page type), the core's `resolveFields` + `CustomField.key` combination is the ready-made mechanism (§4.1). **[code for the mechanisms; the union shape itself is a design proposal]**

## 2. Adorning native fields

### 2.1 The seams the core offers **[code, clone]**

Ordered by relevance to "add a dynamic button inside/beside a native field":

1. **`overrides.fieldTypes` — the strongest decorator** (`types/API/Overrides.ts` 69–85). Per field *type*: your component receives the standard field props **plus `children` = the default native node** and `name`. Rendering `{children}` inside extra UI adorns every field of that type globally, no fork. Also the way to *introduce* new field types (typed via the `fields` config generic) and to *hide* a type (set it to `null`; `lib/overrides/field-types.ts` `isFieldTypeHidden`). Plugin overrides of `fieldTypes` chain (curried through `lib/load-overrides.ts` 63–89).
2. **`overrides.fieldLabel`** (`Overrides.ts` 44–52): receives `{ children (the field control itself), icon, endIcon, label, el, readOnly, className }` — UI can be inserted around any field's control via the label wrapper (`components/AutoField/FieldLabel.tsx` 64–95).
3. **Component-level `renderFields`** (`types/Config.tsx` 57–59): receives every rendered field as a node keyed by prop name (`fields: Partial<Record<keyof FieldProps, ReactNode>>`); default layout is just `Object.values(fields)` (`components/Puck/components/Fields/index.tsx` 206–208). Group/reorder/wrap per component (`FieldGroup`, `FieldTab`).
4. **`overrides.fields`** (`Overrides.ts` 38–43): the same map at global level plus `isLoading`/`itemSelector` — reorder, wrap, or insert sibling UI around the whole set (consumed in `Fields/index.tsx` 295–328).
5. **Plugin API** (`types/API/index.ts` 48–56): `{ name, label, icon, render, overrides, fieldTransforms, mobilePanelHeight }`. No dedicated `wrapField` hook — plugins contribute field UI only through `overrides` and `fieldTransforms`.

Limitations: there is no `Field` component with a wrapper prop, and native field internals are **not exported** — the supported way to re-render a native field inside custom UI is `<AutoField field={{ type: ... }} />` (§1.1). **[code, clone]**

### 2.2 Why the question barely applies to this repo **[code, app]**

The panel grammar test (`src/puck/__tests__/block-field-grammar.test.ts`) enforces: every block panel field is `custom` or `slot`; `richtext` is the one native exception, and only because it is authored on the canvas (`visible: false`). The native `textarea`/`text`/`image` sidebar field types are not used at all. So a "dynamic" toggle goes **inside the existing custom fields** — the same place the Animation field already hosts a preview dot + When control, and the Link field hosts its picker button — with zero core involvement.

The one truly native surface is the **canvas richtext field**. All its extras were added without forking: custom Tiptap extensions composed on the descriptor (`src/puck/fields/rich-text/extensions.ts`, `presets.ts`), the action-bar override (§2.3), and menus portalled into the iframe (`docs/puck-canvas.md`). The clone confirms this is the intended extension path: `RichtextField` itself declares `renderMenu`/`renderInlineMenu`/`tiptap.extensions` hooks (`types/Fields.ts` 61–79), and `fieldTransforms` is documented as the way custom field values become editable inline in the canvas (`apps/docs/pages/docs/extending-puck/plugins.mdx` 126–159). **[code]**

### 2.3 What the editor shell already does **[code, app]**

`src/puck/editor-shell.tsx` mounts `<Puck>` with:

- `config={gateEditorConfig(config)}` — editor-only gates applied to every block render: `withTextEditGate` (`src/puck/editor/text-edit-mode/text-edit-gate.tsx`) and `withStyleStatePreviews`. The shared registry (`src/puck/config.ts`) and public render config stay clean of editor behaviour.
- `overrides={textEditOverrides}` — recomposes the action bar from the core's exported `ActionBar`, `ActionBar.Group`, `ActionBar.Action`, adding the Edit-text button (`text-edit-action-bar.tsx`).
- `dnd={editorDndConfig}` (`enableDragHandle: true`), `viewports`, `ui.viewports`.
- **Custom children**: the entire three-column shell is the app's (`src/puck/editor/ui/view/editor.tsx`) — own header, own left column (`ElementsPanel` = palette + `Puck.Outline`), canvas column wrapping `<Puck.Preview />` with a ResizeObserver zoom, right column (`EditorRootEntry` + `<PanelAccordions><Puck.Fields /></PanelAccordions>`). Puck's own drawer/header UI is not used.
- `metadata` goes both to `<Puck>` (block renders) and to the app's `PuckMetadataProvider` (`src/puck/metadata-context.tsx`) — **the app's own bridge making server data reachable from custom fields**, which the core does not provide (a custom field only receives its value; `usePuck`/metadata context is the workaround).

The region palettes (`src/puck/region/palettes.ts`) are plain app-side derivations (`pickComponentConfigs` over name tuples) — not fork code; a "Templates" palette would follow the same pattern.

## 3. The `templates` config option

**FACT: it does not exist in 0.24.** `ConfigInternal` (`packages/core/types/Config.tsx` 171–192) has exactly three keys: `categories`, `components`, `root`. A grep for `templates` across `packages/core` matches only an unrelated test fixture. Nothing in the insert flow (Drawer/`ComponentList`) offers templates, and no `{id, name, data}` template shape exists anywhere in core. **[code, clone]**

What does exist:

- `apps/demo/config/blocks/Template/` — a **userland demo component** (not core): a custom field + Slot + `resolveData` saving/restoring slot content to `localStorage`. It is a demo of the APIs in §1/§4, not a config option. **[code, clone]**
- Initial page data mechanisms: the `data` and `initialHistory` props on `<Puck>` (`components/Puck/index.tsx` 66, 89) and per-component `defaultProps`. **[code, clone]**

The wayfinder map's claim that "`templates` di Puck non è mai usata nel repo" should be corrected to "non esiste in Puck 0.24". **Implication for the spec [assumption]**: page-type templates (post detail, product detail, archives) are entirely an app concept — documents in the Root+Version model, an assignment-rule engine, fallbacks to today's hardcoded views — none of which Puck knows about. Pre-seeding a template document is trivially app-side: the builder page controls `initialData.puckData` passed to `PuckEditor` (`src/puck/editor-shell.tsx`), so "create page from template" is a data step before the editor opens, not a Puck feature.

## 4. External data patterns

### 4.1 What the core offers **[code, clone]**

- **`resolveData`** (`types/Config.tsx` 74–86), per component (and on `root`). Receives `(data, { changed, lastData, metadata, trigger, parent, root })`; returns `{ props?, readOnly? }` — `readOnly` is per-prop and persisted with the item (`types/Data.tsx` 6–10). Runs on: `insert` (`lib/insert-component.ts` 59), `move` (`lib/move-component.ts` 34), `replace` (every field edit and inline edit), `load` (mount, walking the tree — `store/index.ts` `resolveAndCommitData` 308–354), `force` (`resolveAllData`, exported on `@puckeditor/core/rsc` for server use). While resolving, the component shows a loading overlay and the Fields panel `isLoading`. A `lastChange` cache per id avoids re-runs.
- **`resolveFields`** (`types/Config.tsx` 62–73), per component and root: receives `(data, { changed, fields, lastFields, lastData, metadata, appState, parent })`, sync or async, and **replaces the fields shown for that component instance** (runtime in `store/slices/fields.ts` 35–115, debounced loading state, abort on selection/config change). Combined with `CustomField.key` this is the sanctioned "fields change per instance" mechanism.
- **`root`** is a full `ComponentConfig` minus required `render`: it supports `fields`, `resolveFields`, `resolveData`, `renderFields`, `defaultProps`. Every component's `resolveData` receives `root` — the documented page-level data flow.
- **`external` field type** (`types/Fields.ts` 145–162): `fetchList({query, filters})`, caching, row mapping — fetches **on field mount** from the browser. The older `Adaptor` shape is deprecated.
- **`fieldTransforms`** (`types/API/FieldTransforms.ts`): transforms prop values at render time — accepted on `<Puck>`, per plugin, **and on `<Render>`** (0.24 feature). Params include `value`, `propName`, `propPath`, `field`, `isReadOnly`, `componentId`.

### 4.2 What the repo does instead **[code, app]**

The repo uses **none** of the per-component resolvers. Its pattern:

1. **Server snapshot at builder-open** — `src/app/(admin)/admin/(routes)/pages/[rootId]/builder/page.tsx` reads site layout, settings, latest posts, categories, reviews in one `Promise.all` and passes them as Puck `metadata` (`CollectionsPreviewMetadata`, `src/puck/collection-preview.ts`).
2. **Canvas renders from metadata** — `LatestPosts`/`Reviews` editor renders call `readCollectionPreview(puck.metadata, COLLECTION)` and feed the same pure render as the page. The canvas never fetches from the browser.
3. **Fields read the same snapshot** via `usePuckMetadata()` (category Select in `LatestPosts/field.tsx`).
4. **Public render queries fresh** — server components `LatestPostsServer`/`ReviewsServer` via `render-config.tsx`, with `withPublicDefaults` restoring defaultProps parity.
5. **Typed references resolve in the hydration pipeline** — `hydratePublishedPage` (`src/modules/pages/server/queries/hydrate-published-page.ts`) runs `hydratePuckForms` and `resolveSmartLinksInPuckData` over the saved JsonB; the public render already installs `fieldTransforms` on `<Render>` for richtext (`publicFieldTransforms`, `src/puck/render-config.tsx`).

**Why [assumption, from the code's own comments]**: the metadata snapshot keeps the editor database-free and avoids re-resolve churn while editing; `resolveData`'s triggers (`replace` on every keystroke) and browser-side `fetchList` would both cut against the repo's "no canvas fetches" rule.

### 4.3 Extending to "sample entity for a template"

**[code for existing parts; assumption for the extension]**

- The mechanism is entity-agnostic: a templates builder page would read the current sample entities server-side and put them into metadata (e.g. `metadata.samples = { post, product }`, same shape family as `collections`); template blocks' canvas renders read them exactly like `LatestPosts` does. No core change.
- A **dynamic-tag picker**'s source catalogue per page type rides in the same metadata snapshot, keeping the picker offline.
- **Canvas preview of resolved tags**: the sample entity in metadata + the block render reading it covers it; the Animation field's session-preview pattern (`useEditorStore`) covers "peek the resolved value without saving".
- **The one real gap**: the snapshot is computed once per builder load from *fixed* queries. If the author picks an arbitrary sample entity (any post/product), the server read must widen — either scan the saved `puckData` for referenced sample ids before querying (Smart-link-style server scan) or ship a larger capped snapshot (title/cover/price of first N entities). Both are app-side builder-page changes.
- Note the core's `resolveData`/`resolveFields` are **not** needed for this: the repo's choice of metadata-snapshot over dynamic resolution remains the cheaper fit. `resolveFields` becomes interesting only if the *set of fields itself* must differ per page type (e.g. a Textarea that offers post sources in a post template and product sources in a product template) — and even that can be done app-side by building a different `Config` per template type, which the shell already supports (`config` prop of `PuckEditor`).

## 5. Fork vs app, and upgrade risk

### 5.1 What belongs where **[code]**

| Need | Where it lives | Evidence |
| --- | --- | --- |
| Dynamic-tag picker UI (typed sources, dialog/inline) | **App** — custom field | `src/puck/fields/link/` precedent; grammar test allows only custom fields |
| Server data for pickers and canvas preview | **App** — `metadata` + `PuckMetadataProvider` | `src/puck/collection-preview.ts`, `metadata-context.tsx`, builder page |
| Tag storage (typed union in props) | **App** — ordinary props in `puckData` | Smart-link union (`src/puck/fields/link/types.ts`), Form's `{id}` + hydration |
| Tag resolution at publish | **App** — hydration pipeline / `fieldTransforms` | `hydrate-published-page.ts`, `resolveSmartLinksInPuckData`, `publicFieldTransforms` |
| Per-page-type field shapes | **App** — per-type `Config` on `PuckEditor`'s `config` prop (or core `resolveFields`) | shell's `config` prop; region palettes precedent |
| Sample-entity snapshot widening | **App** — builder page server reads | `builder/page.tsx` |
| Inline dynamic tags inside rich text | **Mostly app** — Tiptap extensions on the core `richtext` field (`renderMenu`/`renderInlineMenu`/`tiptap.extensions` are designed-for hooks) | `src/puck/fields/rich-text/extensions.ts`, clone `types/Fields.ts` 61–79 |
| A brand-new *native* field type in the sidebar | Core, but unnecessary — `overrides.fieldTypes` already introduces new types from app/plugin land | clone `Overrides.ts` 69–85, docs `ui-overrides.mdx` 65–90 |

Nothing in the dynamic-tag feature list requires a core change. **[code for each seam's existence; the negative claim is verified to the extent of this investigation]**

### 5.2 Upgrade risk **[code]**

Versions: clone = 0.24.0 (2026-10-29), installed = 0.24.2 (2026-11-23). 0.24.1 added "new field types via modules", Dictionary type extensions, resize-handle fixes; 0.24.2 fixed array fields with nested slots sharing a name, Firefox drag targets, viewport selection retention. Patch-level; none of the seams above changed. The clone is the reading reference but lags the installed package — verify against `dist/*.d.ts` when a signature matters.

Existing couplings that make every upgrade deliberate (each documented in the code itself):

- The custom three-column shell replaces Puck's UI and relies on `Puck.Outline`'s internal scroll contract (`sidebar.tsx`, upgrade checklist in `docs/puck-canvas.md`).
- `gateEditorConfig` wraps every block render, intercepts `dragRef`, writes canvas attributes imperatively; `puck-base.css` §7 compensates for Puck's `[data-puck-overlay-portal]` `pointer-events: auto !important` (ADR-0042).
- The action-bar override depends on the `ActionBar` export shape and `currentRichText`/`renderInlineMenu` behaviour.
- The canvas stylesheet depends on Puck's richtext DOM structure (`.ProseMirror`, `.rich-text`, overlay portal).

Deprecations to watch (clone CHANGELOG + source comments): `renderDropZone`/`DropZone` → Slots; `Adaptor`/`ExternalFieldWithAdaptor`; plugin overrides `components`/`componentItem`; `renderHeader`/`renderHeaderActions` props → `overrides.header`/`headerActions`. Upstream docs label the whole overrides API "highly experimental" (`ui-overrides.mdx`) — yet it is exactly the surface this repo builds on, so treat 0.24.x→0.25 changes to `Overrides`/`AutoField`/`ActionBar` as the highest-risk diff in any upgrade.

**[assumption]** Because there is no private fork, "changing @puckeditor/core" means either upstreaming a proposal or starting a real fork with the maintenance burden of keeping the couplings above applied. §5.1 shows v1 needs neither for dynamic tags; the template-*page* work (types, assignment engine, admin section) is app territory regardless.

## 6. Open questions for the spec

1. **Sample-entity switching UX**: snapshot-at-open forces a reload when the author changes the sample entity (`docs/puck-canvas.md`'s no-canvas-fetches rule vs an authenticated editor API for live switching). Product decision left to the spec.
2. **Inline tags in rich text vs fields only**: the map fixes "Post body via a dedicated block", which may make v1 inline-text tags unnecessary — confirm in the composition ticket ("Composizione testo libero e valori dinamici").
3. **Reuse of the automations `{{ }}` engine** (`src/modules/automations/lib/interpolate.ts`) — deferred by the map to the pipeline ticket; nothing found here constrains either choice.
4. **Who declares the per-field source catalogue** (field factory vs block vs page-type registration) — pure app design; the core's `field.metadata` free-form bag and `resolveFields` both could host it, but so can a plain app-side map.
5. **Map correction**: update the wayfinder map's "l'opzione `templates` di Puck non è mai usata" — the option does not exist in Puck 0.24 (§3), which removes a possible false constraint from later tickets.

## Sources

- Installed package: `node_modules/@puckeditor/core/package.json` (0.24.2), `dist/index.d.ts` (export surface), CHANGELOG 0.24.1/0.24.2 entries.
- Reference clone `.reference/puck` (upstream `measuredco/puck` @ `v0.24.0`, `d14401c`): `packages/core/types/Fields.ts`, `types/Config.tsx`, `types/API/index.ts`, `types/API/Overrides.ts`, `types/API/FieldTransforms.ts`, `components/AutoField/index.tsx`, `components/AutoField/FieldLabel.tsx`, `components/Puck/index.tsx`, `components/Puck/components/Fields/index.tsx`, `lib/load-overrides.ts`, `lib/resolve-component-data.ts`, `lib/resolve-all-data.ts`, `store/index.ts`, `store/slices/fields.ts`, `plugins/*`; docs `apps/docs/pages/docs/{extending-puck/custom-fields,api-reference/fields/custom,api-reference/overrides/field-types,api-reference/overrides/field-label,api-reference/components/auto-field,api-reference/configuration/component-config,extending-puck/ui-overrides,extending-puck/plugins,integrating-puck/external-data-sources}.mdx`; demo `apps/demo/config/blocks/Template/`.
- App: `src/puck/{config.ts,editor-shell.tsx,collection-preview.ts,metadata.ts,metadata-context.tsx,render-config.tsx}`, `src/puck/utils/{with-accordion-field.tsx,with-content-field.tsx}`, `src/puck/fields/{image,form,link,animation,rich-text}/`, `src/puck/blocks/{LatestPosts,Reviews}/`, `src/puck/editor/` (shell, gates, action bar, store), `src/puck/__tests__/block-field-grammar.test.ts`, `src/app/(admin)/admin/(routes)/pages/[rootId]/builder/page.tsx`, `src/modules/pages/server/queries/hydrate-published-page.ts`, `src/puck/region/palettes.ts`, `docs/puck-canvas.md`, `docs/adr/0042-text-editing-mode-and-the-canvas-lock.md` (referenced), `.scratch/dynamic-templates/map.md`.
