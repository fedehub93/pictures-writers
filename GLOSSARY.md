# Spindle CMS

Glossary for the CMS product: editorial content, catalog and commerce, email, automations, and the deployments it runs in. Pictures Writers is one Installation of it.

## Contents

Read the sections for the terms in play; the whole file is not a prerequisite.

- [Post editing](#post-editing)
- [Publishing state](#publishing-state)
- [Content versioning](#content-versioning)
- [Public rendering](#public-rendering)
- [Page templates](#page-templates)
- [Media](#media)
- [Forms](#forms)
- [Contacts and subscriptions](#contacts-and-subscriptions)
- [Email templates](#email-templates)
- [Outgoing email](#outgoing-email)
- [Email accounts and conversations](#email-accounts-and-conversations)
- [Backoffice users and authorization](#backoffice-users-and-authorization)
- [Catalog](#catalog)
- [Commerce](#commerce)
- [Site layout](#site-layout)
- [Puck editor fidelity](#puck-editor-fidelity)
- [Block styling](#block-styling)
- [FAQ](#faq)
- [Automation engine](#automation-engine)
- [External integrations](#external-integrations)
- [Admin dashboard](#admin-dashboard)
- [Product and tenancy](#product-and-tenancy)
- [Backup and recovery](#backup-and-recovery)

## Post editing

**Post**:
The logical identity of an editorial document in the blog CMS — equivalent to its root. It owns the stable slug, the first publication date, and the inbound references to it (ads, scheduling, widgets). Its content, metadata, authors, taxonomy links, FAQs, and SEO settings live on its versions.
_Avoid_: Article when referring to the CMS entity; using Post for a single revision.

**Post version**:
One revision of a Post's editable content (title, description, body, cover, authors, taxonomy links, SEO), with a status and a sequential number scoped to the Post. Editing the live version forks a new one; the live site changes only on publish.
_Avoid_: Draft when the version may be published; Post when referring to the revision.

**Scheduled publication**:
A publication instruction that makes the latest saved eligible version of a Post public at a future date and time chosen by the editor.
_Avoid_: Delayed post, queued article.

**Heading**:
A structural title inside post content. For the admin outline, headings are the Tiptap `h2`, `h3`, and `h4` blocks.
_Avoid_: Section title when referring to the content node.

**Outline**:
A temporary desktop navigation view derived from the headings in the active Tiptap post editor. It is not persisted as part of the post.
_Avoid_: Table of contents when referring to the admin editing aid; Layer tree when the post's heading navigation is meant.

**Tiptap editor**:
The single rich-text editor for editorial content (posts, product descriptions). It produces structured JSON content and is the source of the admin outline.
_Avoid_: Public table of contents.

**SEO panel**:
The post editing area for search metadata such as title, description, canonical URL, social metadata, and indexing directives.
_Avoid_: SEO outline when referring to the contextual helper displayed beside the panel.

**TableContentNode**:
A persistent Tiptap content node that can be inserted into a post for public display. It is separate from the temporary admin outline.
_Avoid_: Outline when referring to persisted post content.

**Table**:
A persistent Tiptap content node expressing tabular data as a rectangular grid of rows and columns, editable and rendered for public display in posts and product descriptions. Unlike Notion's database views, it is a plain data grid with no merged cells. Distinct from TableContentNode, which is an index of headings.
_Avoid_: TableContentNode when referring to a data grid; Grid or Data grid when referring to the editor node.

## Publishing state

**Published at**:
The moment a content version last became public. It is empty for content that has never been published, and it changes every time an already-published version is published again.
_Avoid_: Creation date, updated date when referring to this moment.

**First published at**:
The moment a content item first became public, shared by every later version of that item. It is empty until the first publication and never changes afterwards.
_Avoid_: Published at when referring to the latest publication.

**Current version**:
The most recent version of a content item, whether or not it is public. It is the version an editor works on and the one that represents the item in backoffice lists. Distinct from the live version, which is the published one.
_Avoid_: Latest version when referring to the live version.

**Live version**:
The version of a content item currently visible on the public site. A page's live version is the one referenced by its root's `liveVersionId`; unpublishing clears it. Distinct from the current version, which may be an unpublished draft.
_Avoid_: Latest version; published version when it could be confused with the current version.

**Root**:
The stable, logical identity of a content item, separate from its revisions. A root owns the stable slug, the first publication date, and the inbound references that must survive across revisions (ads, scheduling, widgets); it points at exactly one current version and, once published, one live version. Editorial relationships — SEO, authors, taxonomy links, FAQs — belong to the version, not the root. Implemented as `PageRoot`, `PostRoot`, and `ProductRoot`.
_Avoid_: Entity, parent, item when the identity/revision distinction matters.

**Version**:
One revision of a root: a snapshot of the mutable content (title, Puck data / body, status, publication dates, SEO, cover, authors, taxonomy links, FAQs) with a sequential number scoped to the root. Implemented as `PageVersion`, `PostVersion`, and `ProductVersion`. Editing a non-live version updates it in place; editing a live version forks a new version so the live site is unaffected until the new version is published.
_Avoid_: Revision when referring to the Prisma row; draft when the version may be published.

## Content versioning

**Versioning**:
The Root + Version model that separates a content item's stable identity from its revisions, so revisions can be drafted, published, and kept as history. It is reserved for long, frequently edited content, where protecting the live site from in-progress edits and preserving revision history has real value. Implemented for `Page`, `Post`, and `Product`. `ProductCategory`, like `Category` and `Tag`, is not versioned.
_Avoid_: applying versioning to short, rarely edited system records.

**Taxonomy**:
The blog's controlled vocabulary of Categories and Tags. Taxonomy is not versioned: a Category or Tag has no draft, publish, or history — there is one row per item, edited live, identified by a stable unique slug. Versioning is for long, frequently edited content; taxonomy is a set of stable system entities and opts out entirely.
_Avoid_: Category/Tag versions, draft category, publishing a tag.

**Category**:
A named grouping of Posts in the blog taxonomy. It is a single, directly-editable record (title, slug, description, SEO) with no revision model.
_Avoid_: Product category when referring to the shop grouping.

**Tag**:
A free-form label attached to Posts in the blog taxonomy. It is a single, directly-editable record with no revision model.
_Avoid_: Product category, Category when the distinction matters.

## Public rendering

**Home**:
The Page an Installation serves at `/`. It is a normal Page with its own revisions, cannot be deleted or unpublished, and is not also published at its slug.
_Avoid_: Homepage template, home component, front controller.

**On-demand revalidation**:
The mechanism (`revalidatePath`) that regenerates and re-caches a public route at publish/edit time so content changes go live without a full application build.
_Avoid_: Rebuild, deploy-on-publish when referring to the retired webhook-build flow.

**Route-level invalidation**:
Invalidating a whole URL path (or segment, via `revalidatePath(path, 'layout')`) rather than individual cached data. This is the chosen granularity because public pages read directly from the database.
_Avoid_: Tag-based invalidation when referring to the chosen approach.

**ISR backstop**:
The coarse time-based `revalidate` value on public routes (24h) that self-heals content if an on-demand revalidation is missed. It is a safety net, not the source of freshness.
_Avoid_: Cache TTL when referring to the strategy.

## Page templates

**Page template**:
A reusable Puck document assigned to a page type and rendered for each matching dynamic page instead of the hard-coded view. It has no URL of its own and never renders as a standalone page.
_Avoid_: template when an Email template is meant, dynamic template.

**Page type**:
One kind of dynamic page a template can serve, such as the post detail or a category archive. Page types are registered in code with their entity model, context and available dynamic sources; they are never created at runtime.
_Avoid_: custom post type, content type.

**Assignment rule**:
The link between one page type and one template, scoped to the type default, one category, or a single entity. Resolution is most-specific-first: entity beats category beats default, with the hard-coded view as the final fallback.
_Avoid_: display condition, condition set.

**Dynamic value**:
A value resolved at render time from the entity being viewed or from Installation settings, instead of fixed content stored in the document. It is what the author inserts with the editor's dynamic-value picker: a Token inside a text field, or the whole value of an image or link field.
_Avoid_: variable, merge tag, dynamic tag (a competitor's name for the same idea).

**Dynamic source**:
The origin of a dynamic value — a field of the page's entity or an Installation setting — offered only where its type is compatible with the field consuming it.
_Avoid_: dynamic tag when the origin is meant.

**Token**:
The occurrence of a dynamic value inside a field's authored content: the dynamic source's key between double braces, as in `{{ post.title }}`. Free text and tokens coexist in a text field; an unrecognized token renders as the text it is.
_Avoid_: placeholder, variable, merge tag, dynamic tag when the occurrence is meant.

**Sample entity**:
The published post, product or category a template is edited against: while the template is open in the editor, every dynamic value resolves as if that entity were the one being rendered. It is an editing concern only - the published page resolves against the entity each real request is for.
_Avoid_: preview entity, test data, dummy content.

**Content block**:
The template-only Puck block that renders the viewed entity's rich-text body — the post's body or the product's description — wherever the editor places it, reading the body from Puck metadata on both the public page and the Canvas sample. An absent body renders nothing publicly and keeps a selectable marker in the Canvas.
_Avoid_: post body block (it also renders a product's description), body block, Content field when the block is meant.

**Action button**:
The template-only Puck block offered in product detail templates that authors a product action from the code-registered product action catalog while reusing the Button block's visual fields, with no link target. An action the current product cannot run renders no button publicly and keeps a selectable marker with the reason in the Canvas.
_Avoid_: product button, checkout button, CTA block when the generic Action button block is meant.

**Post terms**:
The template-only Puck block offered in post detail templates (and the POST_DETAIL template palette only) that renders the viewed post's own tags or categories as the legacy label row and linked Badge list at `/blog/<slug>`, reading the post context from Puck metadata on both the public page and the Canvas sample. An empty taxonomy renders nothing publicly and keeps a selectable marker in the Canvas.
_Avoid_: tag widget, tags block, related terms, category list.

**Author box**:
The template-only Puck block offered in post detail templates (and the POST_DETAIL template palette only) that renders every author of the viewed post in editorial author order with the legacy automatic singular/plural heading (or a plain-text override), circular avatar frame, name and biography, reading the post context from Puck metadata on both the public page and the Canvas sample. Avatars and biographies are toggled, the avatar sits left by default or on top, and a post with no authors renders nothing publicly while keeping a selectable marker in the Canvas.
_Avoid_: author card, author widget, byline block, author bio block.

**Newsletter**:
The template-only Puck block offered in post detail templates (and the POST_DETAIL template palette only) that reproduces the legacy newsletter box over the existing subscription action: one inline rich-text copy field carrying the editorial copy and the inline-link privacy note, plain-text form strings with settings-token defaults, a submit-button variant and a GTM form location defaulting to `blog_post_bottom`. It renders the shared newsletter client form with double opt-in, the confirmation email and `form.submitted` against the internal newsletter Form identity unchanged, writes no FormSubmission, and is inert in the Canvas.
_Avoid_: newsletter CMS entity, newsletter widget when the block is meant, subscription form block.

**Product action catalog**:
The code-registered list of actions the Action button block exposes. Each entry declares its label, default label, behaviour and applicability to a product's type and acquisition mode; v1 registers `product.checkout`, `product.download` and `product.submission`. Adding a future action is a catalog entry, not a new block.
_Avoid_: action list, button type.

## Media

**Stored file**:
The record of where one file's bytes are: its storage key, the driver that owns it, the remote address when that driver is remote, content type, size, checksum, kind and origin. A Media is one role of a Stored file; attachments and avatars are other roles. One Stored file per file the Installation owns, independent of the role and the driver.
_Avoid_: Asset; file when the role matters; Kind for the location record, since kind is the role.

**Storage location**:
Where the bytes of a Stored file live: its storage key on one storage driver, plus the address the driver records when it is not local. It is stored per file, never per Installation, so choosing a driver and moving bytes are separate acts.
_Avoid_: Provider, path when referring to the record.

**Media**:
The logical identity of one uploaded file in the library: its name, type, alt text, revision and the manifest of the renditions derived from it. The location of its bytes - storage key, driver, content type, size, checksum - is its Stored file. One Media per original file; content references the Media, never a rendition.
_Avoid_: Asset, file, attachment when referring to the library entity; using Media for a derived rendition.

**Media folder**:
A container that organizes Media in the library, with a display name and an optional parent so folders nest at any depth. A Media belongs to at most one folder, and a folder that still holds Media or a subfolder cannot be deleted.
_Avoid_: Directory, collection, album, tag, category.

**My Drive**:
The library root: where a Media with no Media folder lives and where the folder tree starts. It is the implicit root of the tree, not a folder row, so it has no id to move or delete.
_Avoid_: Root folder, home, all files.

**Move to folder**:
Filing a Media into a Media folder, or back at the My Drive root, by changing its folder. It changes organization only: the Stored file's bytes stay where they are. The tRPC mutation is `media.moveMedia`.
_Avoid_: Re-home, which moves bytes between drivers; relocate, organize, archive.

**Recent**:
The preview surface that lists the latest active Media newest first, ignoring folder membership. It appears as the "Recent" box inside My Drive and is the read the Media picker uses, because a picker offers the whole library rather than one folder. It is no longer a separate page view in the sidebar.
_Avoid_: Latest, recents, all files; using Recent for the whole My Drive view.

**Media picker**:
The modal surface through which an author searches the library, uploads a new Media and picks one to hand back to the field that opened it. It chooses from the whole library through Recent rather than browsing a Media folder, and an upload returns the new Media as the selection.
_Avoid_: media modal, file browser, media library when only the picker is meant.

**Media type**:
The kind of file a Media holds - image, video, audio, document - which decides what metadata is meaningful and whether the file is processed at all.
_Avoid_: Kind, media category; MIME type, which is a property of the file rather than the library category.

**Media rendition**:
A derived copy of a Media's original at one fixed width and format, produced once and stored as its own object under the Media's storage key. Content is authored against a Media, not against a rendition; stored content may still name one rendition's address (a `srcset` copied with an article), and that address belongs to that rendition.
_Avoid_: Variant, size, thumbnail, transformed image.

**Media profile**:
A named entry in the rendition ladder, pairing a use in the interface with the widths and formats generated for it. Selecting a profile for a content role is configuration; the numbers behind it are code.
_Avoid_: Preset, variant.

**Storage key**:
The stable, storage-agnostic path identifying an object in the Installation's storage, held by the Stored file. A rendition derives its key from the original's.
_Avoid_: Path, filename, URL when referring to the identifier.

**Storage driver**:
The seam that writes, deletes and addresses objects: the `StorageDriver` contract plus the one implementation the product ships today, `local` disk. The active driver for new uploads is a fact of the Installation, stored in its settings and shown read-only in Settings; every file records the driver that wrote it, so delivery resolves per row.
_Avoid_: Provider, which is the external service; storage integration, which would be the Provider plus its stored secrets.

**Storage quota**:
The Installation's one byte budget for the disk, covering every Stored file whatever its role: a Media's original plus its rendition manifest, an attachment or avatar its own bytes, archived Media included. It is an Installation setting (`mediaQuotaMb`, default 5 GB). Permanent deletion, and deleting an attachment's or avatar's owner, are what free bytes.
_Avoid_: Media quota when attachments and avatars are in scope; disk limit, plan.

**Public-origin reserve**:
The share of the Storage quota that files of public origin - a visitor's form attachment - may occupy. It is an Installation setting (`publicOriginReserveMb`, default 512 MB, a tenth of the default quota). A public upload must fit both the quota and the reserve; the owner's uploads are bounded by the quota only, so a stranger can never block the library. Zero refuses every public upload, and an Installation with no public forms never reaches it.
_Avoid_: Upload limit, public quota (it is a ceiling inside the quota, not a second budget).

**Address check**:
The read-only command that requests the canonical address of every Stored file through the delivery route and reports how many answered, naming the first failure and exiting non-zero on any failure. It moves no byte and writes nothing, so it gates the Purge, a restore and any change to delivery. The Audit proves the database and the volume; the address check proves the route a visitor uses.
_Avoid_: Audit, which reads records and the disk; address sweep, which rewrites content.

**Address sweep**:
The one-time, idempotent command that rewrites every legacy provider address stored in the content a visitor can reach - each root's live version and current head, plus the single-row settings - into the canonical address of the Stored file it names. It moves no byte and changes no key, revision or driver; an address it cannot resolve is reported by field and count, and the run fails rather than leaving a provider host behind.
_Avoid_: URL migration, rewrite when it implies moving bytes or renaming keys.

**Checksum repair**:
The one-time command that re-reads every Stored file - a remote one from the address it records first, a local one from the volume - and rewrites the checksum, size and content type the bytes prove, so the record describes the object it owns rather than the source a rendition backfill read. It is idempotent, has a dry run, reports per driver, and leaves an unreadable file exactly as it was.
_Avoid_: Backfill, when the bytes are already stored; verify, which writes nothing.

**Re-home**:
Moving a Stored file's bytes from the driver that holds them to the active driver without changing its key or its canonical address. It copies and verifies the bytes, reads the copy back, then rewrites the file's driver and remote address; a file that cannot be read stays where it is and keeps serving, the address sweep must run before a move because the job no longer inspects a Media address, and an object it abandons on the source driver is recorded in the Purge journal.
_Avoid_: Migrate, sync, move when a revision or address changes, which is a replace rather than a re-home.

**Purge journal**:
The record of every object a Re-home abandoned, by driver and exact storage key, stamped when the move flipped the file. It is what lets the Purge delete exactly those objects after a grace window, including an object whose key is not namespaced and cannot be found by a prefix scan.
_Avoid_: Trash, backup, audit log; the journal names objects to delete, not files the library still serves.

**Purge**:
The one irreversible storage step: deletes exactly the objects the Purge journal recorded for one driver, after a grace window (seven days by default). It refuses while any Stored file still records that driver or the audit is not green, requires the driver's name typed by the operator, leaves younger entries waiting, and reports each driver failure by journal entry while the rest of the batch continues.
_Avoid_: Cleanup, sync, delete when it implies a prefix scan or an automatic step.

**Media revision**:
A counter on a Media that changes when its original file is replaced, giving every rendition a new storage key so no cache can serve the previous file.
_Avoid_: Version, reserved for the reviewed revisions of Post, Page and Product.

**Archived media**:
A Media hidden from the library while remaining served and referenceable by published content. Permanent deletion is a separate, manual act that removes each Media's objects through the driver recorded on its row.
_Avoid_: Deleted, trashed, soft-deleted as a model concept.

## Forms

**Form**:
A reusable form definition stored in the CMS, whose fields and content drive the public submission UI and whose submissions are recorded per Form. A Form can be embedded in pages and products, and Automations can subscribe to its submissions.
_Avoid_: Modulo, contact form when referring to the CMS entity.

**Form element**:
A configurable unit inside a Form definition — a field, a layout, or a display block. It has a public rendering part, a designer canvas part, and a properties-editing part.
_Avoid_: Field when referring to layouts or display blocks.

**Form runner**:
The public-facing engine that renders a Form definition and collects submissions. Distinct from the form designer used in the backoffice.
_Avoid_: Form renderer when referring to the runtime engine.

**Form designer**:
The backoffice drag-and-drop interface where a Form definition is composed and configured.
_Avoid_: Form builder when referring to the UI surface specifically.

**Properties component**:
The backoffice UI for editing the configuration of a single Form element, such as labels, validation rules, or rich default content.
_Avoid_: Settings panel, edit panel.

**Designer component**:
The backoffice UI representation of a Form element inside the drag-and-drop canvas.
_Avoid_: Canvas item, preview card.

**Form component**:
The public UI representation of a Form element as shown to visitors.
_Avoid_: Input component when referring to non-field elements.

**Form schema**:
The validation rules derived from a Form definition and used when a submission is validated.
_Avoid_: Validation object, Zod schema when referring to the concept.

**Initial value**:
The default value assigned to a Form element when a new submission begins.
_Avoid_: Default field value.

## Contacts and subscriptions

**Contact**:
The single representation of an email address in the platform, created by any public entry point (contact form, newsletter, lead magnet, product form). One address is one Contact, however it was written when captured; a Contact may belong to many Audiences and may or may not be a Subscriber.
_Avoid_: Lead, user, member, profile when referring to the captured address.

**Canonical address**:
The form of an email address that the platform treats as its identity. Two addresses that differ only in capitalisation are the same address, and therefore the same Contact; addresses that differ in any other way — an extra dot, a `+tag`, a different local part or domain — are different addresses and different Contacts.
_Avoid_: Normalized email, lowercase address, email key.

**Subscriber**:
A Contact who consented to receive marketing email. Consent is revoked — not deleted — when they unsubscribe.
_Avoid_: Member, mailing-list entry, user.

**Verified address**:
A Contact whose address ownership was proven by following a link sent to that address. Capturing an address never verifies it; only confirmation does.
_Avoid_: Confirmed contact, validated email, double opt-in flag.

**Confirmation**:
The act by which a Contact follows the subscription link and becomes a Subscriber with a Verified address; it is the moment the `subscription.confirmed` trigger event fires.
_Avoid_: Opt-in, signup, soft opt-in.

## Email templates

**Email template**:
A reusable email design stored in the CMS, holding the visual layout and the rendered HTML that outgoing mail can start from. It is a standalone asset, not owned by any single send.
_Avoid_: Newsletter when referring to the CMS entity.

**Template duplication**:
The act of creating a new, independent Email template by copying an existing one's design. The copy carries over the content only — never the settings that link a template to a subscription flow — and is edited on its own from the moment it is created.
_Avoid_: Clone, version when referring to this action.

## Outgoing email

**Preheader**:
The short summary text an inbox shows alongside the subject line before the message is opened. It accompanies the subject on an outgoing email and is not part of an Email template's design.
_Avoid_: Preview text when referring to the concept (that is the UI label), summary line.

## Email accounts and conversations

**Marketing email**:
A bulk or segmented send to subscribers, implemented through `EmailSingleSend` or automations. Not counted against `maxEmailsPerDay`.
_Avoid_: Newsletter when referring to the CMS entity; broadcast when the distinction from one-to-one matters.

**Transactional email**:
An automatic or one-to-one email tied to a specific interaction (order, conversation, confirmation). Counted against `maxEmailsPerDay`.
_Avoid_: System email when the limit applies.

**Email account**:
An email address managed by the CMS for inbound and outbound conversations. It belongs to the globally configured provider and has a receiving address, display name, and signature. It can be enabled for one or more backoffice users.
_Avoid_: Mailbox, inbox when referring to the CMS entity.

**Email account permission**:
The association between a backoffice user and the `EmailAccount` records they may use.
_Avoid_: Account assignment.

**Conversation**:
A sequence of inbound and outbound emails between an external contact and an `EmailAccount`, grouped by the contact's email address and belonging to one `EmailAccount`. For a new outbound message, the contact is the Primary recipient.
_Avoid_: Thread, ticket when referring to the CMS entity.

**Primary recipient**:
The first address in the To field of a new outbound one-to-one email; it anchors the Conversation and its linked Contact. Additional To, Cc and Bcc recipients receive the message without anchoring a conversation.
_Avoid_: Main contact, owner, sender.

**Inbound email**:
A message received through a provider webhook and associated with an `EmailAccount` based on the `to` address.
_Avoid_: Received message when the direction matters.

**Outbound one-to-one email**:
A message sent manually by an admin through an `EmailAccount` to one or more recipients in the To field, optionally with Cc and Bcc recipients. Each recipient counts separately against `maxEmailsPerDay`. Distinct from marketing sends.
_Avoid_: Direct message, reply when the entity is a stored email.

**Recipient field**:
One of the address rows of a new outbound one-to-one email — To, Cc or Bcc — holding zero or more Recipient chips. To requires at least one chip; Cc and Bcc are revealed on demand.
_Avoid_: Address field, recipient input, mail field.

**Recipient chip**:
A validated email address inside a Recipient field, shown as a removable pill. Text that is not a valid address stays as flagged plain text and never becomes a chip; the same address cannot appear in more than one Recipient field.
_Avoid_: Pill, tag, token.

**Attachment**:
The role a Stored file has when it belongs to an email message or a form submission. The role keeps the original filename and the external provider id; the file keeps the bytes, address, content type and size. Exactly one owner, and it is deleted with that owner.
_Avoid_: Email attachment when the submission case matters; file, upload when the role is what is meant.

**Avatar**:
The role a Stored file has when it is a user's profile image. The user's image column keeps the canonical `/files/<key>` address, because the auth layer owns it; the stored-file record is what makes the image die with the user.
_Avoid_: Profile image file, user image as the storage record.

**HTML part**:
The formatted body of an email, stored on `EmailMessage.bodyHtml`. It is what the composer sent or the sender's provider delivered, and it is untrusted: the mailbox never injects it as markup into the admin document.
_Avoid_: Body, content, raw HTML when the HTML/text distinction matters.

**Text part**:
The plain-text body of an email, stored on `EmailMessage.bodyText`. Outbound mail derives it from the HTML part and composers never supply it; it is the fallback for a message with no HTML part, not the preferred source for rendering or previews.
_Avoid_: Body, plain text, snippet when referring to the stored part (the snippet is a separate preview derived from the HTML part, with the text part as fallback).

**Remote content**:
Images, CSS `url()` references and other resources referenced by an email body that point outside the message itself, so loading them confirms to the sender that the message was opened. Remote content is blocked by default and revealed per message.
_Avoid_: External images, tracking pixels, remote assets when referring to every such reference.

**Message sheet**:
The light, isolated surface inside the thread where an email's HTML part is rendered — inset from the message header, rounded and bordered, with its own typographic rhythm. It is deliberately light in both admin themes so the sender's colours stay readable; it is not a theme-aware surface.
_Avoid_: Bubble, card, preview when referring to the rendered body.

**Unread conversation**:
A conversation that has received a new inbound email not yet seen by a given backoffice user. Read state is personal: two users with access to the same email account may see the same conversation as unread and read respectively.
_Avoid_: New message when referring to the conversation state; unread inbox when the scope is per-user.

**Conversation read state**:
Per-backoffice-user information about a conversation: whether its inbound mail has been read and whether that user starred it. It is personal and never changes what other users see.
_Avoid_: Seen flag, unread flag when referring to the stored state (the flag is derived).

**Mailbox view**:
One of the named ways of looking at the mail of an Email account — Inbox, Sent, Starred, Archive, Trash. A view is a query, not a container: messages are never moved into one, and a conversation appears in every view whose rule it satisfies.
_Avoid_: Folder, label, mailbox when referring to the view.

**Inbox**:
The Mailbox view of conversations that are neither archived nor deleted.
_Avoid_: Mailbox, folder when referring to the view.

**Sent**:
The Mailbox view listing outbound one-to-one messages, newest first, across conversations. Distinct from a Conversation, which groups inbound and outbound mail by contact.
_Avoid_: Outbox; sent conversations.

**Archive**:
The Mailbox view of conversations whose triage is finished. Archiving removes a conversation from the Inbox without deleting it.
_Avoid_: Done, closed.

**Trash**:
The Mailbox view of deleted conversations, where a conversation can be restored or permanently deleted.
_Avoid_: Bin, recycle bin.

**Starred conversation**:
A conversation a backoffice user marked as important to them. The star is personal state and never changes what other users see.
_Avoid_: Flagged, important when referring to the stored state.

**Shared triage**:
The rule that archiving, restoring, and permanently deleting a conversation act on the conversation itself, so they affect every backoffice user who can access its Email account. Read state and star are personal and exempt.
_Avoid_: Team state; shared read.

**Filtered**:
The mailbox navigation group that gathers views narrowing the mail rather than listing a mailbox: Starred and Archive. It is a presentation grouping, not a Mailbox view.
_Avoid_: Folder group; custom mailbox.

## Backoffice users and authorization

**Backoffice user**:
An identity managed by the CMS that is allowed, or may be allowed in the future, to access the `/admin` area. This context does not currently include public-site users.
_Avoid_: Customer or visitor when referring to a CMS backoffice identity.

**Role**:
A named, reusable set of permissions assigned to one or more backoffice users. A backoffice user has one role in the initial module. `ADMIN` is the only protected system role. Other roles, including the seeded `EDITOR` role, may be configured by administrators.
_Avoid_: User type when referring to an authorization profile.

**Permission**:
An authorization to perform one action within one backoffice area, such as reading or updating users.

**Backoffice area**:
A functional part of the CMS to which permissions apply, such as users, posts, settings, or dashboard widgets. The initial authorization scope is area and action, not individual records.

**Suspended account**:
A backoffice user account that remains stored but cannot authenticate or access the backoffice. Suspension replaces physical deletion for the initial user-management module.
_Avoid_: Deleted user when the account is retained.

**Invitation**:
A time-limited email flow through which an administrator enables a new backoffice user to establish their account credentials and profile.
An invitation is a separate pending entity and becomes an account only after acceptance. Expired and cancelled invitations remain historical records but cannot be used.

**Administrative activity**:
A record of a sensitive user-management or authorization operation and the backoffice user who performed it.
Activities are retained indefinitely in the initial module and exclude passwords, tokens, invitation links, and other secrets.

**Account status**:
The lifecycle state of a backoffice user: `pending` while an invitation is not accepted, `active` after activation, and `suspended` when access is disabled. Invitation expiry is a state of the invitation, not a permanent account status.

**Authorization policy**:
The server-side rule that evaluates a backoffice user’s role and permissions. It is the single security boundary shared by admin pages, tRPC procedures, and REST endpoints.

## Catalog

**Product**:
A sellable offering in the shop — an ebook, service, webinar, or affiliate link — managed in the CMS with its description, pricing, media, FAQs, SEO, and publishing state.
_Avoid_: Item, offering, listing when referring to the catalog entity.

**Product version**:
One revision of a Product's editable content (title, description, pricing, metadata, media, category link, form, FAQs, SEO), with a status and a sequential number scoped to the Product. Editing the live version forks a new one; the live site changes only on publish.
_Avoid_: Draft when the version may be published; Product when referring to the revision.

**Product category**:
A named grouping that organizes Products in the shop and drives the public shop listing. It is a single, directly-editable record with no revision model, like the blog's Category.
_Avoid_: Shop category, Category when referring to the blog taxonomy.

**Review**:
A customer testimonial attached to a Product, carrying a rating and an optional comment, shown publicly once published.
_Avoid_: Testimonial, rating, feedback when referring to the entity.

## Commerce

**Customer**:
A person or organization that buys or may buy products and services through the platform. Distinct from a Contact (just an email address) and from a Backoffice user (CMS identity). A Customer may have a name, email, phone, billing details, and optional notes. A Customer may exist without having placed an Order.
_Avoid_: User, subscriber, or contact when referring to the commercial buyer.

**Order**:
A commercial request by a Customer to buy one or more products or services. It has a lifecycle status, a total amount, one or more Order items, and zero or more Payments. An Order is created manually by a backoffice user or by an Automation.
_Avoid_: Purchase when referring to the new canonical order entity.

**Order item**:
A single line inside an Order: a product reference, a quantity, and the price/name snapshot taken at the time the Order was created.
_Avoid_: Cart item, product line.

**Payment**:
A record of money received or expected for an Order, with a method (offline, Stripe, etc.), a status, an amount, and a reference. One Order may have multiple Payments (deposits, refunds).
_Avoid_: Transaction, purchase.

**Order completion**:
The manual transition, performed by an authorized backoffice user, that moves an Order from a pending state to a completed state and records the corresponding Payment as received. It is the canonical business moment that triggers downstream events such as post-purchase automations and analytics.
_Avoid_: Closing the order, paid flag.

## Site layout

**Site region**:
A shared area of the public site layout rendered on every page, such as the header or footer. A Site region belongs to one Installation, is versioned like a Page, and its published content is resolved at render time by the public layout.
_Avoid_: global component, global section, widget when the dashboard widget is meant.

**Header region**:
The Site region rendered at the top of every public page. It may contain Puck blocks such as TopBar, Brand, NavbarBlock, and SearchBar.
_Avoid_: navbar when the whole top region is meant.

**Sticky header**:
The Header region held at the top of the viewport while the page scrolls, instead of scrolling away with the content. It is a setting of the Header region, saved and published with it; the surface behind it comes from the blocks or containers the region is built with.
_Avoid_: fixed header, pinned navbar when referring to the whole region.

**Footer region**:
The Site region rendered at the bottom of every public page.

**Site layout preview**:
The Header and Footer regions drawn around the Page being edited in the page editor canvas, so the author sees the whole page. It is read-only, is not part of the Page document, and shows the layout as visitors would get it once the regions are published.
_Avoid_: page preview, full-page preview, chrome.

**Container**:
The Puck block that arranges other blocks in a slot, whose display mode — block, flex, grid, or none for responsive visibility — is a property of the block rather than a different block. It is the only layout block, so a flex row and a grid are the same Container with a different mode.
_Avoid_: Flex block, Grid block, section, wrapper.

**Top bar**:
A Puck block placed inside the Header region, typically a full-width strip above the main navbar. It is a generic container with a Puck slot for arbitrary content and an optional dismissal, not an announcement-specific block.
_Avoid_: announcement bar, promo bar when referring to the CMS block.

**Brand block**:
A Puck block that renders the Installation logo and/or site name from Installation settings, with optional overrides for text and image.

**NavbarBlock**:
A Puck block that renders the site navigation. Its menu structure is stored as a typed JSON tree and rendered responsively; it does not use generic Puck children for menu items.
_Avoid_: Nav, big menu when referring to the block.

**Menu item**:
One entry of a NavbarBlock menu, either a link, a column of links, a card, or a call to action. A column's links may each carry an icon and a description. Menu items are ordered and typed; they are never arbitrary blocks.
_Avoid_: nav link, menu node, page.

**Menu collapse point**:
The Breakpoint at which a NavbarBlock replaces its inline menu with the hamburger. It is chosen per NavbarBlock and always names one of the shared Breakpoints, so it cannot introduce a width the rest of the layout does not know.
_Avoid_: mobile menu breakpoint, hamburger size.

**Mega panel**:
The panel a menu item with children opens on desktop when the NavbarBlock uses the mega layout: a grid of cards, each with an optional icon, a title and a description. On mobile the same content is projected as a vertical accordion.
_Avoid_: dropdown, submenu, flyout.

**Smart link**:
A link target stored by identity rather than by URL — a Page, Post, Product or category, or a plain URL — and resolved server-side when the document is rendered, so moving or renaming the entity does not break the pages that point at it. A target that cannot be resolved renders as text.
_Avoid_: internal link, dynamic link, permalink.

**Button block**:
A Puck block that renders an anchor carrying a text, an optional icon and a target, styled as a call to action; it authors a standalone Smart link outside a list or the NavbarBlock, as a Container does when its HTML tag is the anchor.
_Avoid_: link block (its former name), CTA (a NavbarBlock menu item), button when a form's submit control is meant.

**Link list**:
A Puck block that renders a titled list of links, used primarily in the Footer region.

**Breakpoint**:
One of the three width ranges a responsive value is authored for: mobile, tablet, desktop. A Breakpoint names a range, not a device, and every responsive control in the CMS ranges over the same three.
_Avoid_: device, screen size, media query.

**Canvas**:
The live preview inside the page, Page template or Site region editor, drawn at the selected Breakpoint. It shares the layout contract with the published page but is not the published page: the content it draws is inert, so clicking a link selects its block instead of navigating or opening a tab, while the published page, the interactive preview and the Draft preview keep links live.
_Avoid_: preview page, editor view.

**Draft preview**:
The preview route at `/draft/<slug>/` that renders a Page's current draft as the page document, with live links: Smart links are resolved against their published targets exactly as on the published page, so a target with no live version stays plain text. It is the page document in draft form, distinct from the two editor surfaces: the Canvas draws the stored document and is inert, while the interactive preview navigates inside the editor without leaving it.
_Avoid_: draft page, staging page; Canvas or interactive preview when the draft route is meant.

**Editor root**:
The document-wide settings of a single Puck document — what an editor sets when no block is selected. It belongs to one version of a Page, Page template or Site region and is distinct from a Root, which is the item's stable content identity.
_Avoid_: root when the content identity is meant; page props.

**Block layout**:
The per-breakpoint arrangement a block applies to its children: display mode, flex direction and alignment, gaps, or grid columns. It only means something for blocks that contain other blocks.
_Avoid_: style, size, spacing.

**Responsive visibility**:
The per-breakpoint display state of a block: whether it occupies space at that viewport. It is authored on the viewport selected in the editor and inherits from desktop to tablet to mobile.
_Avoid_: mobile version, hide flag, hidden prop.

**Hidden at the current viewport**:
A block whose responsive visibility hides it at the viewport being edited. The editor canvas still draws it as a placeholder so it stays selectable; the public site renders it without occupying space.
_Avoid_: invisible block, disabled block, removed block.

**Site layout permission**:
The backoffice permission area that governs editing and publishing Site regions, distinct from the pages permission.
_Avoid_: global settings, appearance when the permission is meant.

## Puck editor fidelity

**Live source of truth**:
The public Puck `<Render>` output is the canonical rendering; the editor canvas approximates it as closely as possible without breaking drag-and-drop or selection. Discrepancies that cannot be eliminated are documented, not hidden.
_Avoid_: treating the editor canvas as a pixel-perfect preview.

**Block root**:
The outermost element a Puck block renders. It carries the block's size and spacing, layout, typography and decoration variables and the containing block for positioned descendants, in the canvas and on the published page alike; a block that renders nothing (no link, no items) has no root at all. In the canvas it is also the element the editor selects, hovers, drags and outlines: every block declares `inline: true` and attaches Puck's `dragRef` to this element, so nothing sits between a block and its parent. For a Container the root is the slot element; a slot-owning block with a box of its own, such as the Top bar, keeps that box as the root.
_Avoid_: block wrapper, component wrapper, editor wrapper (there is none); expecting the selection outline on a child of the block.

**Block base width**:
The width a block resolves to when no width is authored at any breakpoint: the natural size it declares because its root is a text-level box (a Button is `fit-content`). It is emitted on the desktop rung so the responsive ladder inherits it, it outranks the implied fill a content area gets from a max width, and any authored width — own or inherited, the explicit `auto` included — outranks it. It is a block constant, not a stored document value, so it needs no migration; the Width control's *Auto* row names it as `block default (<value>)`.
_Avoid_: document width, stored default, fallback width; treating it as a prop of the document.

**Root zone**:
The editor-only element Puck renders the document's root content into (`[data-puck-dropzone="root:default-zone"]`). It has no counterpart on the published page, where the top-level blocks are children of the root; it declares the container half of the root's Layout contract so the top level is arranged the same way in both paths. It is canvas chrome, never part of the document.
_Avoid_: root wrapper, root div, canvas root; treating it as a layout surface that must be mirrored on the published page.

**Public defaultProps**:
Puck merges `defaultProps` into a block's props in the editor canvas only. The public render path applies the same defaults through a shared helper so a freshly dropped block looks identical in both environments.
_Avoid_: relying on Puck to apply defaults on the public site; relying on saved documents to store defaults.

**Inline text editing**:
The authoring surface where a block's text is written and formatted on the block itself in the canvas, through the editor Puck renders in place of the prop value. It is the only surface for a Content field. It is entered one block at a time through Text editing mode; a text block that is not in it is a Locked text block.
_Avoid_: inline editor, WYSIWYG, in-canvas rich text; the canvas is not a preview of the page.

**Text editing mode**:
The state of a single text block in which its Content field is live: a click in the text places the caret and the text can be written and formatted on the canvas. It is entered deliberately — never by landing on the block — and while it lasts the block keeps its selection and its Block toolbar, whose formatting controls are shown whenever the editor holds the focus. It is left with `Esc`, **Done**, a click on another block or a press on the page background.
_Avoid_: edit mode, inline mode, WYSIWYG mode; "armed" is the internal name for the same state, not the name of the concept.

**Locked text block**:
A text block in its default state: its Content field does not take the pointer, so a click selects the block without placing a caret and a long press with movement drags it, and writing means entering Text editing mode first. The block is still editable, only not yet in the mode.
_Avoid_: read-only block (Puck's read-only is a different state), disabled block, preview block.

**Content field**:
The single prop of a text block that holds its authored text as rich text HTML. It has no sidebar control by design, so the canvas is where its value is read and written.
_Avoid_: text field, body, description, rich text field when the storage format is not the point.

**Block toolbar**:
The bar Puck anchors to the selected block in the canvas: it hosts the block's actions and, while a text block is in Text editing mode, the formatting controls of its Content field.
_Avoid_: bubble menu, floating menu, selection toolbar (those name a menu anchored to the selection instead of the block).

**Layer tree**:
The tree of blocks the editor's left column draws from the document, one row per block, read top to bottom in document order. It is the editor's map of the document, and it scrolls inside its tab while its own header stays put. Distinct from the admin Outline, which is derived from the headings of a Tiptap post and is not a tree of blocks.
_Avoid_: Outline when the tree itself is meant (the word names the tab), layer panel, DOM tree.

**Panel control**:
One control of the editor's properties panel — a text field, a number-and-unit field, a select, a segmented choice, a picker — drawn as one compact box at the panel's own size and with the panel's one fill, so that a section reads as a single form. It is deliberately smaller than a backoffice form control and does not take its background from whatever surface it is nested in.
_Avoid_: sidebar field, prop input, widget when a control is meant.

**Heading level**:
The `h1`–`h6` element a Heading block emits, authored as a block property in the sidebar and independent of the text it contains. A Text block has no Heading level of its own: the levels it may contain are inline content.
_Avoid_: heading tag, title level, H-select.

## Block styling

**Style variable**:
The CSS custom property that carries one style value of a block at one Breakpoint and State, named `<prop>-[<state>-]<breakpoint>` — `--bgc-d` is the desktop background of the base state, `--bgc-h-d` the hover one. A value the author writes is written inline on the Block root; the look a block starts from — its Variant and its base box — is declared by the block's own class. Inline outranks the class, which is what makes an authored value win. The values cascade desktop → tablet → mobile through the stylesheet's fallback chain.
_Avoid_: style token, theme variable, class.

**Quick control**:
A block's curated authoring surface for its most common style decisions, shown before the shared style groups. It edits the same style values as those groups rather than holding its own, so both views always agree and a reset in either clears the same value.
_Avoid_: dedicated prop, preset, variant when a shortcut over a shared style value is meant.

**Inline highlight**:
A semantic emphasis applied to a run of text inside a block's Content field that gives that run its own background colour, distinct from the block-level decoration that paints the whole Block root. The document records that the run is highlighted and its colour; the Installation's theme decides the highlight's shape, so the same stored text takes each Installation's visual identity without being rewritten.
_Avoid_: text background when the block-level decoration is meant, selection colour, highlight class.

**Paired line-height default**:
The line height that belongs to a font-size preset and applies automatically when the author has not chosen a line height of their own. It is not stored in the document: changing the font-size preset changes it, and resetting the line height returns to it, while only an explicit override is kept. A custom font size has no paired default.
_Avoid_: automatic line height, computed leading, stored default, second override.

**Text transform**:
The presentational `text-transform` keyword authored in the shared Typography group — `uppercase`, `lowercase` or `capitalize` — stored as a Style variable on the Block root per Breakpoint and State like every other typography value. Absence inherits from an ancestor block. It changes how the stored text and its resolved dynamic tokens are drawn without changing the stored text itself, and it is not animated.
_Avoid_: uppercase mark, rich-text transform, stored case, per-word transform.

**Variant**:
A named starting point for a block's style — for the Button, primary, secondary, outline or ghost. The document stores the name; the look is a class on the Block root that declares the Variant's Style variables from the desktop rung — the ladder carries them to every Breakpoint — and in the States the Variant dictates, so no value is repeated per instance and an authored value still wins. It is data — one prop — and the class only carries its values.
_Avoid_: preset (a suggested value inside a unit input), theme, skin, type.

**Base box**:
The part of a block's starting look that belongs to the block rather than to a Variant: for the Button, the four paddings that make it a target-sized control. It is declared by the block's own class as Style variables, so it is not a stored document value and a cleared field returns it instead of unsetting the box. The Block base width carries the same idea in a render constant instead, because the Width control quotes the same value.
_Avoid_: default style, preset, block padding.

**State**:
An alternate visual condition of a block, such as pointer hover or keyboard focus, under which it may show different style values from its base. It describes appearance, not a change to the block's content or behavior, and is distinct from an editor mode. A State and a hover-triggered Animation preset are independent: the State changes values, the preset plays motion, and a block may carry both. The canvas previews either through the same temporary hover signal.
_Avoid_: interaction when only appearance is meant; hover when another state is meant; pseudo-class as the name of the concept; trigger for a State.

**Animation preset**:
A named, code-defined motion applied to a Block root, stored on the block as the preset's name and played either always or on hover. It is distinct from a State — a visual condition whose style values may transition and that lives inside the style tree — and from a future Interaction, a trigger-driven behaviour with its own runtime. The document stores only the name, the stylesheet owns the motion, and it is disabled for visitors who prefer reduced motion.
_Avoid_: animation class, custom CSS animation, transition, interaction, state.

**CSS ID**:
An optional, normalized fragment stored beside the breakpoints of a block's Layout value. It is the Block root's `id`, so the block becomes an in-page destination such as `#testimonials`; it is not responsive, and one saved Page or Site region version cannot give two blocks the same fragment.
_Avoid_: anchor when referring to the attribute (anchors are links), CSS class, selector.

**HTML tag**:
An optional element chosen for a Container's Block root, authored in the Layout group beside its CSS ID. *Default* keeps the native `div`; any other choice replaces the root element while keeping the same box and styles. Choosing the anchor turns the Container into one link around its whole content, carrying an optional Smart link; without a resolvable link the Container falls back to its native root. A link authored inside a linked Container is a nested link: the editor flags it rather than blocking it. Only the Container has an HTML tag; it is not responsive and has no states.
_Avoid_: wrapper tag, semantic wrapper, anchor option, HTML tag on leaf blocks.

## FAQ

**Faq**:
A generic Prisma model storing a question-and-answer pair, linked to exactly one content entity (Product or Post) via optional foreign keys. Content is per-entity, never shared across entities.
_Avoid_: ProductFAQ, PostFAQ, FaqItem when referring to the Prisma model.

**FaqSection**:
The public accordion component that renders a list of Faqs on a page. Shared across products and posts.
_Avoid_: FAQ accordion when referring to the component.

**FaqPageJsonLd**:
The component that generates FAQPage JSON-LD structured data from a list of Faqs. Still parsed by AI answer engines and non-Google crawlers; Google no longer produces rich results from it (removed May 2026).
_Avoid_: FAQ rich result when referring to the component.

## Automation engine

**Automation**:
An authored, versioned workflow blueprint in the CMS: a set of Nodes joined by Connections, with the trigger that starts it. Built in the visual canvas editor and published as a snapshot.
_Avoid_: Workflow when referring to the CMS entity (the naming kept from the earlier tutorial model), flow.

**Node**:
An authored element of an Automation; either a Trigger (manual, cron, webhook, internal event) or an Action (conditional, wait, send email, http, llm, web search). Configured via position and data; may reference a Credential.
_Avoid_: Step when referring to the authored element.

**Connection**:
A directed link between two Nodes over which the source Node's output is delivered to the target Node's input. Multiple outgoing connections (fan-out) are allowed; cycles are rejected by the editor.
_Avoid_: Edge, Link.

**Trigger event**:
A typed, internal event emitted by a CMS module (e.g. `form.submitted`) that an Automation can subscribe to start a Run. The in-process counterpart of the external webhook trigger.
_Avoid_: Event hook, pub/sub event.

**Run**:
A single execution of an Automation, created when its trigger fires; owns a snapshot of the trigger payload and a ledger of Steps. There is no concept of a "paused execution": a waiting step is a Step with a resume time.
_Avoid_: Execution (ambiguous with deployment/CI), session.

**Step**:
The run-time record of one Node execution inside a Run: input/output snapshots, status, attempt count, resume time, and error. Distinct from Node, which is author-time.
_Avoid_: Task, Node when referring to a run-time record.

**Run cancellation**:
The terminal transition, performed by an authorized backoffice user, that moves a Run from `RUNNING` to `CANCELED` and skips its pending Steps. It never recalls a Step already in flight, and it frees the Run's idempotency key so the same trigger may start a new Run.
_Avoid_: Terminate, stop, or abort when referring to the action; "paused" Run.

**Published snapshot**:
The frozen copy of an Automation's graph that Runs execute; captured at publish time so editing the draft never affects running or historical executions.
_Avoid_: Version, revision.

**Credential**:
A stored, encrypted secret (API key, webhook secret) that Nodes reference by id. Secrets never live in Node configuration.
_Avoid_: API key when referring to the stored record.

**Idempotency key**:
The opaque string a caller passes to the trigger ingestion (`enqueueRun`) so the engine silently skips a Run when another Run with the same Automation and key already exists. Callers choose the key; the engine never interprets it.
_Avoid_: Dedup key, contact key.

**Site time zone**:
The single IANA time zone, configured once in site settings, in which scheduled features read wall-clock times — the Cron trigger's time of day and the Wait node's anchoring. Sites start in `Europe/Rome`; an unset or invalid value falls back to UTC.
_Avoid_: User time zone, server time zone, per-node time zone.

**Wait anchor**:
The rule that turns the Wait node's delay plus a time of day into a resume moment: N calendar days after the current wall date, at that time in the Site time zone, rolled forward one day when the moment has already passed.
_Avoid_: Absolute delay, countdown, offset.

## External integrations

**Provider**:
An external service a CMS feature talks to, identified by the service itself rather than by the credentials used to reach it (email, file storage, analytics, payments, consent management).
_Avoid_: Vendor, integration when referring to the service.

**Integration**:
The site's configuration for one Provider: the Provider it targets, whether it is active, its non-secret configuration, and, when the Provider needs them, its stored secrets. Secrets are optional: a Provider such as a consent manager may be configured entirely through public identifiers and declare no secret fields at all.
_Avoid_: Connection (reserved for Automations), account, settings.

## Admin dashboard

**Dashboard widget**:
A self-contained unit displayed on the admin dashboard, whose visibility is governed by the permission it declares and which the backoffice user may reorder, remove, re-add, configure, and rename. It shows the default title and description of its Widget definition, and the active Widget filters, unless the user gives it a title override. Distinct from the Site widget rendered on the public site.
_Avoid_: Widget when the dashboard is in scope; card, panel, module.

**Widget definition**:
The catalog entry describing one kind of Dashboard widget — its identity, the group it belongs to, the permission it requires, its default title and description, its default size preset, and, when it is configurable, the config schema it exposes. The Dashboard widget is an instance of a definition: the definition is author-time, the widget is what the user arranges. Definitions are code, not database rows, and each belongs to the module whose data its widget presents.
_Avoid_: Widget type, widget kind.

**Widget size preset**:
One of the discrete sizes — small, medium, full — a Widget definition seeds a newly added Dashboard widget with, and the step by which a widget is resized without a pointer. A Dashboard widget's actual size is its place on the grid; the preset is only the size it started from and a keyboard-resize step.
_Avoid_: Widget size when referring to a widget's concrete grid placement.

**Widget title override**:
The display title a backoffice user gives a Dashboard widget, replacing the default title its Widget definition provides on the card. A title override starts empty and clearing it reverts the widget to its default title. Distinct from the definition's default title, which every instance of that kind shares and which can itself depend on the instance's subject.
_Avoid_: Label, custom name, alias.

**Widget group**:
The presentation category the widget library sorts Widget definitions into (Content, Shop, Automations, Analytics), used to browse the library. It is a library taxonomy, distinct from the fascia a widget belongs to (operational or analytics) and from the permission that gates it.
_Avoid_: Category, module when the library grouping is in scope.

**Metric**:
A named, permission-scoped time series of CMS data (e.g. contact growth, form submissions, ebook downloads, revenue) exposed by the dashboard's metric registry. The Trend widget renders exactly one Metric at a time.
_Avoid_: Statistic, chart, report, KPI.

**Widget filter**:
A narrowing of a Dashboard widget's data chosen per instance — a subset of forms, content statuses, scheduled action types, order statuses, or review publication states. A filter is optional; when it is left wide open the widget is unfiltered and shows none. Distinct from the Metric a Trend instance renders, which is the widget's subject (named in its title) rather than a restriction on the data.
_Avoid_: Config, query, parameters, options.

**Dashboard layout**:
The positioned arrangement of Dashboard widgets a backoffice user has placed on their dashboard — each widget occupying its own place and size on a shared grid — filtered to the Widget definitions permitted to that user. A user who has placed none has an empty dashboard; there is no seeded default.
_Avoid_: Dashboard config, dashboard settings, default layout; ordered list when referring to the layout model.

**Site widget**:
A configurable block rendered on the public site (hero, popup, post sidebar or bottom), managed under the public Widgets area. Distinct from the Dashboard widget.
_Avoid_: Widget when the dashboard is in scope.

## Product and tenancy

**Installation**:
One running copy of the CMS — its own application container, its own PostgreSQL database, its own domain and its own Installation settings — serving exactly one Tenant. Installations share the application image and nothing else: no database, no media, no credentials.
_Avoid_: Instance, site, deployment, environment.

**Tenant**:
The owner of one Installation, recorded only in the Control plane. A Tenant has no representation inside the Installation: the CMS never knows that other Installations exist.
_Avoid_: Customer, account, workspace, organization.

**Control plane**:
The separate service that provisions, deploys and observes Installations and is the sole holder of the Tenant registry. It runs no editorial, commerce or email code, and no Installation depends on it to answer a request.
_Avoid_: Admin, dashboard, orchestrator (that is Coolify), platform.

**Host**:
The Docker machine an Installation runs on.
_Avoid_: Server, node, VPS.

**Fleet**:
All the Installations one Control plane manages, across one or more Hosts.
_Avoid_: Cluster, pool, network.

**Installation settings**:
The single-row configuration an Installation owns and its backoffice edits - site name, contact email, locale, default country, organisation name, founder, founding date and address, logo, timezone, storage quota and public-origin reserve, active storage driver. The canonical URL is recorded once by Bootstrap and shown read-only afterwards. Its public identity - contact, language, country, organisation data and logo - is what metadata, structured data and the llms files publish. It belongs to that Installation alone and is never supplied through environment variables.
_Avoid_: Site config, global settings, tenant settings.

**Bootstrap**:
The one-time step in which an Installation creates its first backoffice user and records its canonical URL, guarded by a secret the operator holds. Refusal is judged by the existence of an active administrator, not by spending the secret, so the step stays closed once it has succeeded. It is the counterpart of WordPress's `wp core install`, and distinct from the setup that follows the first login.
_Avoid_: Seed, installer, first run; setup wizard when the post-login onboarding is meant.

## Backup and recovery

**Dump**:
The logical copy of one Installation's database, produced by `pg_dump` on the database service's nightly schedule and written as a custom-format object that `pg_restore` reads back. It carries every row — users, contacts and cleartext session tokens — and forms the recovery pair with the media archive of the same night.
_Avoid_: Backup when the media archive is meant; snapshot, which copies the disk rather than the rows.

**Storage backup**:
Coolify's schedule that archives a mounted volume into a `.tar.gz` and uploads it to an S3-compatible destination, applying a retention and notifying failures. On an Installation it is the media copy: one archive of the media volume per night, retained for the same window as the Dump.
_Avoid_: Backup when the database dump is meant; volume snapshot, which names the provider image rather than Coolify's archive.

**Off-site copy**:
A copy that lives outside the Host — today the nightly Dump and the media Storage backup, each in its own private bucket with its own scoped token. A copy on the Host's own disk is not one, whatever its path.
_Avoid_: Backup when the copy sits on the same machine; archive, which names the media object alone.
