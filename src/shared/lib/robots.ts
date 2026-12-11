/**
 * The Installation's crawl rules, served as `robots.txt`.
 *
 * The configuration lives in `Settings.robots` and is edited from the
 * backoffice. The defaults are exactly the rules the site served when the file
 * was hand-written, so an Installation that never saves the form serves the
 * same file as before.
 *
 * Pure module: the server route, the settings API and the admin form all read
 * the same constants, parser and renderer.
 */

export type RobotsAiPolicy = "allow" | "block";

export interface RobotsConfig {
  /** Paths the generated rules disallow, each starting with `/`. */
  disallowRules: string[];
  /** Whether `aiCrawlers` are allowed or blocked outright. */
  aiCrawlerPolicy: RobotsAiPolicy;
  /** User-agent tokens the policy applies to. */
  aiCrawlers: string[];
  /** Whether the file ends with this Installation's `Sitemap:` line. */
  sitemapEnabled: boolean;
  /** Raw directives appended after the generated rules, validated on save. */
  extraBlock: string;
}

/**
 * Non-public surfaces present in every Installation: the backoffice, the API,
 * authentication and invitation pages, the draft preview, the subscription
 * actions, and the transactional shop routes. None of these belongs in a search
 * index, and none carries a customer's content.
 *
 * Content rules belong to the Installation and are added from the backoffice;
 * the defaults must not mention one customer's pages or slugs. Wildcards in the
 * shop patterns are the `*` the robots standard supports and the major crawlers
 * honour.
 */
export const DEFAULT_ROBOTS_DISALLOW_RULES: string[] = [
  "/admin/",
  "/api/",
  "/sign-in",
  "/forgot-password",
  "/reset-password",
  "/first-run",
  "/invite/",
  "/draft/",
  "/conferma-sottoscrizione",
  "/rimuovi-sottoscrizione",
  "/shop/checkout/",
  "/shop/*/download",
  "/shop/*/submission",
];

/**
 * AI crawlers the site allows today. Being cited by AI answers requires these
 * bots to have access: blocking any of them means that engine cannot cite us.
 * `CCBot` (Common Crawl, training-only) is intentionally left to the default
 * `*` rule rather than blocked.
 */
export const DEFAULT_ROBOTS_AI_CRAWLERS: string[] = [
  "GPTBot", // OpenAI — ChatGPT search
  "ChatGPT-User", // ChatGPT browsing mode
  "OAI-SearchBot", // OpenAI search index
  "PerplexityBot", // Perplexity
  "ClaudeBot", // Anthropic — Claude
  "anthropic-ai", // Anthropic (legacy)
  "Claude-User", // Claude browsing mode
  "Google-Extended", // Google Gemini / AI Overviews
  "Applebot-Extended", // Apple Intelligence
  "Bingbot", // Microsoft Copilot (via Bing)
];

export const DEFAULT_ROBOTS_CONFIG: RobotsConfig = {
  disallowRules: [...DEFAULT_ROBOTS_DISALLOW_RULES],
  aiCrawlerPolicy: "allow",
  aiCrawlers: [...DEFAULT_ROBOTS_AI_CRAWLERS],
  sitemapEnabled: true,
  extraBlock: "",
};

interface RobotsExtraBlockError {
  /** 1-based line number inside the extra block. */
  line: number;
  /** The offending line, trimmed. */
  text: string;
  reason: string;
}

export type RobotsConfigValidation =
  | { ok: true; config: RobotsConfig }
  | { ok: false; error: string };

type ListValidation<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

const CRAWLER_TOKEN = /^(?:\*|[A-Za-z0-9._-]+)$/;
const NON_EMPTY_TOKEN = /^\S+$/;
const CRAWL_DELAY = /^\d+(?:\.\d+)?$/;
const ABSOLUTE_URL = /^https?:\/\/\S+$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cloneDefaults(): RobotsConfig {
  return {
    ...DEFAULT_ROBOTS_CONFIG,
    disallowRules: [...DEFAULT_ROBOTS_CONFIG.disallowRules],
    aiCrawlers: [...DEFAULT_ROBOTS_CONFIG.aiCrawlers],
  };
}

/**
 * Reads a stored configuration for rendering. Anything the stored JSON cannot
 * answer falls back to the defaults, so a hand-edited or older row still serves
 * a valid file. An explicit empty array is respected: it means the admin
 * removed every rule, which is different from never having saved.
 */
export function readRobotsConfig(value: unknown): RobotsConfig {
  const config = cloneDefaults();

  if (!isRecord(value)) {
    return config;
  }

  const disallowRules = readStringList(value.disallowRules);
  const aiCrawlers = readStringList(value.aiCrawlers);

  if (disallowRules !== undefined) config.disallowRules = disallowRules;
  if (aiCrawlers !== undefined) config.aiCrawlers = aiCrawlers;

  if (value.aiCrawlerPolicy === "allow" || value.aiCrawlerPolicy === "block") {
    config.aiCrawlerPolicy = value.aiCrawlerPolicy;
  }

  if (typeof value.sitemapEnabled === "boolean") {
    config.sitemapEnabled = value.sitemapEnabled;
  }

  if (typeof value.extraBlock === "string") {
    config.extraBlock = value.extraBlock;
  }

  return config;
}

function readStringList(value: unknown): string[] | undefined {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    return undefined;
  }

  return value.map((item: string) => item.trim()).filter(Boolean);
}

/**
 * Validates what the admin form submits. Returns the normalized configuration
 * to store, or an error naming the line that put the input outside the robots
 * grammar.
 */
export function validateRobotsConfigInput(
  value: unknown,
): RobotsConfigValidation {
  if (!isRecord(value)) {
    return { ok: false, error: "The robots configuration is missing." };
  }

  const disallowRules = validatePathList(value.disallowRules, "Disallow");
  if (!disallowRules.ok) {
    return disallowRules;
  }

  const aiCrawlers = validateCrawlerList(value.aiCrawlers);
  if (!aiCrawlers.ok) {
    return aiCrawlers;
  }

  const policy = value.aiCrawlerPolicy;
  if (policy !== "allow" && policy !== "block") {
    return {
      ok: false,
      error: 'The AI crawler policy must be "allow" or "block".',
    };
  }

  if (typeof value.sitemapEnabled !== "boolean") {
    return {
      ok: false,
      error: 'The sitemap switch must be "true" or "false".',
    };
  }

  if (typeof value.extraBlock !== "string") {
    return { ok: false, error: "The robots extra block must be text." };
  }

  const extraBlock = normalizeNewlines(value.extraBlock);
  const invalidLine = validateRobotsExtraBlock(extraBlock);
  if (invalidLine) {
    return {
      ok: false,
      error: `Invalid robots extra block at line ${invalidLine.line} ("${invalidLine.text}"): ${invalidLine.reason}`,
    };
  }

  return {
    ok: true,
    config: {
      disallowRules: disallowRules.value,
      aiCrawlerPolicy: policy,
      aiCrawlers: aiCrawlers.value,
      sitemapEnabled: value.sitemapEnabled,
      extraBlock: extraBlock.trim(),
    },
  };
}

function validatePathList(
  value: unknown,
  label: string,
): ListValidation<string[]> {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    return { ok: false, error: `${label} rules must be a list of paths.` };
  }

  const rules: string[] = [];

  for (const entry of value as string[]) {
    const rule = entry.trim();
    if (!rule) continue;

    if (!rule.startsWith("/") || /[\r\n]/.test(rule)) {
      return {
        ok: false,
        error: `${label} rule "${rule}" must be a path starting with "/" and must not contain a line break.`,
      };
    }

    rules.push(rule);
  }

  return { ok: true, value: rules };
}

function validateCrawlerList(value: unknown): ListValidation<string[]> {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    return { ok: false, error: "AI crawlers must be a list of user-agent names." };
  }

  const crawlers: string[] = [];

  for (const entry of value as string[]) {
    const crawler = entry.trim();
    if (!crawler) continue;

    if (!CRAWLER_TOKEN.test(crawler)) {
      return {
        ok: false,
        error: `AI crawler "${crawler}" is not a valid user-agent name.`,
      };
    }

    if (!crawlers.includes(crawler)) {
      crawlers.push(crawler);
    }
  }

  return { ok: true, value: crawlers };
}

function normalizeNewlines(value: string): string {
  return value.replace(/\r\n?/g, "\n");
}

/**
 * Validates each non-empty, non-comment line of the extra block against the
 * directives robots files are allowed to carry. A rule must follow a
 * `User-agent` group: a block that opens with `Disallow` has no group to belong
 * to, because the block is appended after the generated groups rather than
 * merged into them.
 */
function validateRobotsExtraBlock(
  block: string,
): RobotsExtraBlockError | null {
  const lines = normalizeNewlines(block).split("\n");
  let groupOpen = false;

  for (const [index, rawLine] of lines.entries()) {
    const text = rawLine.trim();

    if (!text) {
      // A blank line separates groups, as it does in a robots file.
      groupOpen = false;
      continue;
    }

    if (text.startsWith("#")) continue;

    const colon = text.indexOf(":");
    if (colon <= 0) {
      return {
        line: index + 1,
        text,
        reason: 'Expected "directive: value".',
      };
    }

    const name = text.slice(0, colon).trim();
    const directive = name.toLowerCase();
    const directiveValue = text.slice(colon + 1).trim();

    if (GROUP_DIRECTIVES.has(directive) && !groupOpen) {
      return {
        line: index + 1,
        text,
        reason: `${name}: a rule must follow a User-agent line.`,
      };
    }

    const invalid = validateDirectiveLine(directive, directiveValue);

    if (invalid) {
      return { line: index + 1, text, reason: `${name}: ${invalid}` };
    }

    if (directive === "user-agent") {
      groupOpen = true;
    }
  }

  return null;
}

const GROUP_DIRECTIVES = new Set([
  "allow",
  "disallow",
  "crawl-delay",
  "clean-param",
  "request-rate",
  "noindex",
]);

function validateDirectiveLine(
  directive: string,
  value: string,
): string | null {
  switch (directive) {
    case "user-agent":
      return CRAWLER_TOKEN.test(value)
        ? null
        : 'the user-agent must be a crawler name or "*".';

    case "allow":
    case "disallow":
      if (value === "") {
        return null;
      }
      return value.startsWith("/")
        ? null
        : 'the rule must be a path starting with "/".';

    case "sitemap":
      return ABSOLUTE_URL.test(value)
        ? null
        : "the sitemap must be an absolute http(s) URL.";

    case "crawl-delay":
      return CRAWL_DELAY.test(value)
        ? null
        : "the crawl delay must be a non-negative number.";

    case "host":
      return NON_EMPTY_TOKEN.test(value)
        ? null
        : "the host must be a single non-empty token.";

    // Non-standard directives some engines honour; Next's own robots object
    // exposes them through `other`.
    case "clean-param":
    case "request-rate":
    case "noindex":
      return value === "" ? "the value is missing." : null;

    default:
      return "unknown directive.";
  }
}

/**
 * Renders the file served at `/robots.txt` for one Installation. The shape
 * repeats today's file exactly when given the defaults and the recorded URL.
 */
export function renderRobotsFile(
  config: RobotsConfig,
  siteUrl: string | null,
): string {
  const rules: string[] = [];

  const pushRule = (userAgent: string, policy: "allow" | "block") => {
    const lines = [`User-Agent: ${userAgent}`];

    if (policy === "block") {
      lines.push("Disallow: /");
    } else {
      lines.push("Allow: /");
      for (const rule of config.disallowRules) {
        lines.push(`Disallow: ${rule}`);
      }
    }

    rules.push(lines.join("\n"));
  };

  pushRule("*", "allow");
  for (const crawler of config.aiCrawlers) {
    pushRule(crawler, config.aiCrawlerPolicy);
  }

  let content = rules.map((rule) => `${rule}\n\n`).join("");

  const extraBlock = normalizeNewlines(config.extraBlock).trim();
  if (extraBlock) {
    content += `${extraBlock}\n\n`;
  }

  if (config.sitemapEnabled && siteUrl) {
    content += `Sitemap: ${siteUrl.replace(/\/+$/, "")}/sitemap.xml\n`;
  }

  return content;
}
