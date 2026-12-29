/**
 * Seed the agent database: an admin probe user, one page the browser probe can drive,
 * and one published post.
 *
 *   npm run agent:seed
 *
 * It applies pending migrations first, so a schema change does not need a manual step.
 * Idempotent and it doubles as the probe's reset: the page content is rewritten from the
 * fixture on every run, so a probe that typed into the canvas starts from a known state.
 *
 * The published post is not for the probe: `/blog` reads `posts[0]` without a guard, so a
 * database with no published post cannot prerender. Without it `next build` only runs
 * against the development database, which is exactly what the agent database exists to
 * avoid.
 *
 * The script only writes to `pictures_writers_agent` on localhost. That guard is the point:
 * the development database can hold a restored production dump, and a seed that ran there
 * would create accounts and pages next to real data.
 */

import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { hashPassword } from "better-auth/crypto";

import {
  ContentStatus,
  TemplatePageType,
  type SiteRegionKey,
} from "@/generated/prisma";
import { createPostVersionSeo } from "@/modules/blog/posts/lib/post-seo";
import { createPage } from "@/modules/pages/server/create-page";
import { SITE_REGION_KEYS } from "@/modules/site-regions/constants";
import { db } from "@/shared/lib/db";

const AGENT_DATABASE = "pictures_writers_agent";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

const PROBE_SLUG = "probe";
const PROBE_TITLE = "Probe page";
const PROBE_HEADING_TEXT = "<p>Probe heading</p>";
const PROBE_PARAGRAPH_TEXT = "<p>Probe paragraph</p>";

/**
 * The blocks every probe flow starts from: two anchored `Container`s (a bare
 * fragment and a full URL to the same page), one `Heading`, one `Text`, one
 * `Icon`. Both Containers link to the Heading's CSS ID so a probe can click a
 * fragment link repeatedly.
 */
const PROBE_PUCK_DATA: PrismaJson.PuckData = {
  root: {},
  content: [
    {
      type: "Container",
      props: {
        id: "probe-anchor",
        link: { type: "external", url: "#probe-heading" },
        styles: {
          base: {
            layout: { htmlTag: "a", cssId: "probe-anchor-link" },
          },
        },
        items: [
          {
            type: "Text",
            props: {
              id: "probe-anchor-text",
              text: "<p>Jump to heading</p>",
            },
          },
        ],
      },
    },
    {
      type: "Container",
      props: {
        id: "probe-anchor-full",
        link: { type: "external", url: "/probe/#probe-heading" },
        styles: {
          base: {
            layout: { htmlTag: "a", cssId: "probe-anchor-full" },
          },
        },
        items: [
          {
            type: "Text",
            props: {
              id: "probe-anchor-full-text",
              text: "<p>Jump to heading (full URL)</p>",
            },
          },
        ],
      },
    },
    {
      type: "Heading",
      props: {
        id: "probe-heading",
        text: PROBE_HEADING_TEXT,
        level: "h2",
        styles: { base: { layout: { cssId: "probe-heading" } } },
      },
    },
    {
      type: "Text",
      props: {
        id: "probe-text",
        text: PROBE_PARAGRAPH_TEXT,
        styles: {
          base: {
            layout: { cssId: "probe-hover" },
            typography: {
              desktop: { color: "#0000ff", fontSize: "16px" },
            },
            decoration: { desktop: { backgroundColor: "#ff0000" } },
          },
          states: {
            hover: {
              decoration: {
                values: { desktop: { backgroundColor: "#00ff00" } },
                transitionDuration: 0.5,
              },
              typography: {
                values: {
                  desktop: { color: "#ff00ff", fontSize: "20px" },
                },
                transitionDuration: 0.4,
              },
            },
          },
        },
      },
    },
    {
      type: "Icon",
      props: {
        id: "probe-icon",
        icon: { name: "circle-chevron-down" },
        styles: {
          base: {
            layout: { cssId: "probe-icon" },
            typography: { desktop: { color: "#0000ff" } },
          },
        },
      },
    },
  ],
  zones: {},
};

const PROBE_POST_SLUG = "blog/probe-post";
const PROBE_POST_TITLE = "Probe post";
const PROBE_POST_TEXT = "Probe post body";

/** A post-detail template the probe drives the dynamic-value picker through. */
const PROBE_TEMPLATE_NAME = "Probe post template";
const PROBE_TEMPLATE_PUCK_DATA: PrismaJson.PuckData = {
  root: {},
  content: [
    {
      type: "Heading",
      props: {
        id: "probe-template-heading",
        text: "<p>Probe heading</p>",
        level: "h2",
      },
    },
    {
      type: "Text",
      props: {
        id: "probe-template-text",
        text: "<p>Probe paragraph</p>",
      },
    },
    {
      type: "Button",
      props: {
        id: "probe-template-button",
        button: {
          variant: "primary",
          link: { type: "external", url: "https://example.com/", label: "Read more" },
        },
      },
    },
    {
      type: "Image",
      props: {
        id: "probe-template-image",
        styles: { base: { layout: { cssId: "probe-template-image" } } },
      },
    },
  ],
  zones: {},
};

/** The smallest TipTap document the renderer accepts, matching the test fixture shape. */
const PROBE_POST_BODY: PrismaJson.TipTapBodyData = {
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: PROBE_POST_TEXT }] }],
};

/**
 * One distinct marker per region, so a request that returns the header document
 * where the footer belongs is visible in the HTML instead of looking plausible.
 * The public layout reads both regions on every page.
 */
const PROBE_REGION_MARKERS: Record<SiteRegionKey, string> = {
  HEADER: "SITE-REGION-HEADER-9f2c",
  FOOTER: "SITE-REGION-FOOTER-4a71",
};

function regionPuckData(marker: string): PrismaJson.PuckData {
  return {
    root: {},
    content: [
      {
        type: "Text",
        props: { id: `probe-region-${marker}`, text: `<p>${marker}</p>` },
      },
    ],
    zones: {},
  };
}

function assertAgentDatabase() {
  const raw = process.env.DATABASE_URL;

  if (!raw) {
    throw new Error("DATABASE_URL is not set. Run this through npm run agent:seed.");
  }

  const url = new URL(raw);
  const database = url.pathname.replace(/^\//, "");

  if (!LOCAL_HOSTS.has(url.hostname) || database !== AGENT_DATABASE) {
    throw new Error(
      `Refusing to seed ${url.hostname}/${database}: this script writes only to ${AGENT_DATABASE} on localhost.`,
    );
  }
}

/**
 * Apply pending migrations before the first query. The agent database is
 * disposable, so a schema change is safe to apply here, and `agent:seed`
 * stays a one-command reset rather than asking for a separate migrate step.
 */
function runMigrations() {
  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK: "true" },
  });
}

async function upsertProbeUser() {
  const email = process.env.PROBE_ADMIN_EMAIL;
  const password = process.env.PROBE_ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error("PROBE_ADMIN_EMAIL and PROBE_ADMIN_PASSWORD must be set in .env.agent.");
  }

  const adminRole = await db.role.findUnique({ where: { key: "ADMIN" } });

  if (!adminRole) {
    throw new Error("The ADMIN role is missing; run prisma migrate deploy against the agent database.");
  }

  const existing = await db.user.findUnique({ where: { email } });

  const user =
    existing ??
    (await db.user.create({
      data: {
        id: randomUUID(),
        name: "Probe user",
        email,
        emailVerified: true,
        role: "ADMIN",
        roleId: adminRole.id,
        accountStatus: "ACTIVE",
      },
    }));

  if (existing) {
    await db.user.update({
      where: { id: user.id },
      data: { role: "ADMIN", roleId: adminRole.id, accountStatus: "ACTIVE", emailVerified: true },
    });
  }

  const passwordHash = await hashPassword(password);

  await db.account.upsert({
    where: {
      issuer_accountId: { issuer: "local:credential", accountId: user.id },
    },
    create: {
      userId: user.id,
      accountId: user.id,
      providerId: "credential",
      issuer: "local:credential",
      password: passwordHash,
    },
    update: { password: passwordHash },
  });

  return user;
}

async function upsertProbePage(userId: string) {
  const existing = await db.pageRoot.findUnique({
    where: { slug: PROBE_SLUG },
    include: { currentVersion: true },
  });

  if (!existing) {
    const created = await createPage({ title: PROBE_TITLE, slug: PROBE_SLUG, userId });

    await db.pageVersion.update({
      where: { id: created.id },
      data: { puckData: PROBE_PUCK_DATA, title: PROBE_TITLE },
    });

    return created.rootId;
  }

  if (!existing.currentVersion) {
    const version = await db.pageVersion.create({
      data: {
        rootId: existing.id,
        version: 1,
        title: PROBE_TITLE,
        puckData: PROBE_PUCK_DATA,
        userId,
      },
    });

    await db.pageRoot.update({
      where: { id: existing.id },
      data: { currentVersionId: version.id },
    });

    return existing.id;
  }

  await db.pageVersion.update({
    where: { id: existing.currentVersion.id },
    data: { puckData: PROBE_PUCK_DATA, title: PROBE_TITLE },
  });

  return existing.id;
}

/**
 * Record the agent site's canonical URL, the same write the Bootstrap will
 * perform on a new Installation. Without it the build and the probes emit
 * `null/...` absolute links, and the media address check refuses to run.
 */
async function upsertSiteUrl() {
  const siteUrl = process.env.BETTER_AUTH_URL?.trim().replace(/\/+$/, "");

  if (!siteUrl) {
    throw new Error("BETTER_AUTH_URL must be set in .env.agent.");
  }

  const existing = await db.settings.findFirst({ select: { id: true } });

  if (existing) {
    await db.settings.update({ where: { id: existing.id }, data: { siteUrl } });
    return;
  }

  const seo = await db.seo.create({
    data: { title: "Agent Installation", version: 1 },
  });

  await db.settings.create({
    data: { siteName: "Agent Installation", siteUrl, seoId: seo.id },
  });
}

/**
 * A post version owns a SEO row from creation, and the admin post page reads it
 * without a null guard: a version without one crashes the page on CharsCounter.
 */
async function createProbePostSeo(): Promise<string> {
  const seo = await createPostVersionSeo(db, PROBE_POST_TITLE, {});

  return seo.id;
}

/** Repair a version a previous seed created without its SEO row. */
async function ensureProbePostSeo(
  versionId: string,
  seoId: string | null,
): Promise<string> {
  if (seoId) {
    await db.seo.update({
      where: { id: seoId },
      data: { title: PROBE_POST_TITLE },
    });

    return seoId;
  }

  const created = await createProbePostSeo();

  await db.postVersion.update({
    where: { id: versionId },
    data: { seoId: created },
  });

  return created;
}

/** Create the single published version the static build needs, plus its author edge. */
async function createProbePostVersion(rootId: string, userId: string) {
  const seoId = await createProbePostSeo();

  return db.postVersion.create({
    data: {
      rootId,
      version: 1,
      title: PROBE_POST_TITLE,
      status: ContentStatus.PUBLISHED,
      publishedAt: new Date(),
      tiptapBodyData: PROBE_POST_BODY,
      seoId,
      userId,
      authors: { create: [{ userId, sort: 0 }] },
    },
  });
}

async function upsertProbePost(userId: string) {
  const existing = await db.postRoot.findUnique({
    where: { slug: PROBE_POST_SLUG },
    include: { currentVersion: true, liveVersion: true },
  });

  if (!existing) {
    const root = await db.postRoot.create({
      data: { slug: PROBE_POST_SLUG, firstPublishedAt: new Date() },
    });

    const version = await createProbePostVersion(root.id, userId);

    await db.postRoot.update({
      where: { id: root.id },
      data: { currentVersionId: version.id, liveVersionId: version.id },
    });

    return root.id;
  }

  const liveVersionId = existing.liveVersionId ?? existing.currentVersionId;

  if (!liveVersionId) {
    const version = await createProbePostVersion(existing.id, userId);

    await db.postRoot.update({
      where: { id: existing.id },
      data: {
        currentVersionId: version.id,
        liveVersionId: version.id,
        firstPublishedAt: existing.firstPublishedAt ?? new Date(),
      },
    });

    return existing.id;
  }

  await ensureProbePostSeo(liveVersionId, existing.liveVersion?.seoId ?? null);

  if (
    existing.currentVersionId &&
    existing.currentVersionId !== liveVersionId
  ) {
    await ensureProbePostSeo(
      existing.currentVersionId,
      existing.currentVersion?.seoId ?? null,
    );
  }

  await db.postVersion.update({
    where: { id: liveVersionId },
    data: {
      title: PROBE_POST_TITLE,
      status: ContentStatus.PUBLISHED,
      publishedAt: existing.liveVersion?.publishedAt ?? new Date(),
      tiptapBodyData: PROBE_POST_BODY,
    },
  });

  await db.postAuthor.upsert({
    where: { postId_userId: { postId: liveVersionId, userId } },
    create: { postId: liveVersionId, userId, sort: 0 },
    update: {},
  });

  await db.postRoot.update({
    where: { id: existing.id },
    data: {
      currentVersionId: existing.currentVersionId ?? liveVersionId,
      liveVersionId,
      firstPublishedAt: existing.firstPublishedAt ?? new Date(),
    },
  });

  return existing.id;
}

/** Publish one version of a region, so the layout reads a stored document instead of its fallback. */
async function createProbeRegionVersion(rootId: string, puckData: PrismaJson.PuckData, userId: string) {
  return db.siteRegionVersion.create({
    data: {
      rootId,
      version: 1,
      status: ContentStatus.PUBLISHED,
      publishedAt: new Date(),
      puckData,
      userId,
    },
  });
}

async function upsertProbeRegion(key: SiteRegionKey, userId: string) {
  const puckData = regionPuckData(PROBE_REGION_MARKERS[key]);

  const existing = await db.siteRegion.findUnique({
    where: { key },
    include: { currentVersion: true, liveVersion: true },
  });

  if (!existing) {
    const root = await db.siteRegion.create({
      data: { key, firstPublishedAt: new Date() },
    });

    const version = await createProbeRegionVersion(root.id, puckData, userId);

    await db.siteRegion.update({
      where: { id: root.id },
      data: { currentVersionId: version.id, liveVersionId: version.id },
    });

    return root.id;
  }

  const liveVersionId = existing.liveVersionId ?? existing.currentVersionId;

  if (!liveVersionId) {
    const version = await createProbeRegionVersion(existing.id, puckData, userId);

    await db.siteRegion.update({
      where: { id: existing.id },
      data: {
        currentVersionId: version.id,
        liveVersionId: version.id,
        firstPublishedAt: existing.firstPublishedAt ?? new Date(),
      },
    });

    return existing.id;
  }

  await db.siteRegionVersion.update({
    where: { id: liveVersionId },
    data: {
      status: ContentStatus.PUBLISHED,
      publishedAt: existing.liveVersion?.publishedAt ?? new Date(),
      puckData,
    },
  });

  await db.siteRegion.update({
    where: { id: existing.id },
    data: {
      currentVersionId: existing.currentVersionId ?? liveVersionId,
      liveVersionId,
      firstPublishedAt: existing.firstPublishedAt ?? new Date(),
    },
  });

  return existing.id;
}

/** Seed one post-detail template the builder probe can open against the probe post. */
async function upsertProbeTemplate(userId: string) {
  const existing = await db.templateRoot.findFirst({
    where: { name: PROBE_TEMPLATE_NAME, pageType: TemplatePageType.POST_DETAIL },
    include: { currentVersion: true },
  });

  if (!existing) {
    const root = await db.templateRoot.create({
      data: { pageType: TemplatePageType.POST_DETAIL, name: PROBE_TEMPLATE_NAME },
    });
    const version = await db.templateVersion.create({
      data: {
        rootId: root.id,
        version: 1,
        status: ContentStatus.DRAFT,
        puckData: PROBE_TEMPLATE_PUCK_DATA,
        userId,
      },
    });
    await db.templateRoot.update({
      where: { id: root.id },
      data: { currentVersionId: version.id },
    });
    return root.id;
  }

  if (existing.currentVersion) {
    await db.templateVersion.update({
      where: { id: existing.currentVersion.id },
      data: { puckData: PROBE_TEMPLATE_PUCK_DATA },
    });
    return existing.id;
  }

  const version = await db.templateVersion.create({
    data: {
      rootId: existing.id,
      version: 1,
      status: ContentStatus.DRAFT,
      puckData: PROBE_TEMPLATE_PUCK_DATA,
      userId,
    },
  });
  await db.templateRoot.update({
    where: { id: existing.id },
    data: { currentVersionId: version.id },
  });
  return existing.id;
}

/** Keep the probe ids in step with the database, so the probe needs no Prisma import. */
function writeAgentEnv(values: Record<string, string>) {
  const path = resolve(process.env.AGENT_ENV_FILE ?? ".env.agent");
  let next = readFileSync(path, "utf8");

  for (const [key, value] of Object.entries(values)) {
    const line = `${key}=${value}`;
    next = new RegExp(`^${key}=.*$`, "m").test(next)
      ? next.replace(new RegExp(`^${key}=.*$`, "m"), line)
      : `${next.trimEnd()}\n${line}\n`;
  }

  writeFileSync(path, next, "utf8");
}

async function main() {
  assertAgentDatabase();
  runMigrations();
  await upsertSiteUrl();

  const user = await upsertProbeUser();
  const rootId = await upsertProbePage(user.id);
  const postRootId = await upsertProbePost(user.id);
  const templateRootId = await upsertProbeTemplate(user.id);

  for (const key of SITE_REGION_KEYS) {
    await upsertProbeRegion(key, user.id);
  }

  writeAgentEnv({
    PROBE_PAGE_ROOT_ID: rootId,
    PROBE_TEMPLATE_ROOT_ID: templateRootId,
  });

  console.log(`probe user: ${user.email}`);
  console.log(`probe page: /${PROBE_SLUG} (${rootId})`);
  console.log(`probe post: /${PROBE_POST_SLUG} (${postRootId})`);
  console.log(`probe template: ${PROBE_TEMPLATE_NAME} (${templateRootId})`);
  console.log(`probe regions: ${SITE_REGION_KEYS.join(", ")} (${PROBE_REGION_MARKERS.HEADER} / ${PROBE_REGION_MARKERS.FOOTER})`);
  console.log("builder URL: /admin/pages/" + rootId + "/builder/");
  console.log("template builder URL: /admin/page-templates/" + templateRootId);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
