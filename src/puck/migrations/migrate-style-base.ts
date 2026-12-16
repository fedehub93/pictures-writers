/**
 * One-off migration for Puck documents saved before authored style groups
 * moved under `styles.base`.
 *
 * The transform is deliberately pure and shape-based: it walks the document
 * root and every block (a node with a string `type` beside its `props`),
 * wherever slots and zones nest them, and converts any node carrying a legacy
 * top-level style prop (`layout`, `size`, `spacing`, `typography` or
 * `decoration`). Known component types are never consulted, so an unknown block
 * with a stored style prop is migrated like any other.
 *
 * An existing `styles.base` group wins as a whole, matching the temporary
 * reader used before this migration: its legacy twin is removed because the
 * canonical value already supplied the visible style. Other keys under
 * `styles` — including state overrides — and every unrelated prop are
 * preserved.
 *
 * Running it twice is a no-op because a converted props object has no legacy
 * style key left; the second run reports no changes.
 */

import { BREAKPOINTS } from "@/puck/utils/breakpoints";
import type { Breakpoint } from "@/puck/utils/breakpoints";
import type {
  StyleBase,
  StyleState,
  StyleStateName,
} from "@/puck/utils/style-tree";

type PlainObject = Record<string, unknown>;

export type StyleGroupKey = keyof StyleBase;

/**
 * Every base style group in canonical order. The exhaustive `Record` keeps
 * this migration in lockstep with the style tree type.
 */
const STYLE_GROUP_FLAGS: Record<StyleGroupKey, true> = {
  layout: true,
  size: true,
  spacing: true,
  typography: true,
  decoration: true,
};

export const STYLE_GROUPS = Object.keys(
  STYLE_GROUP_FLAGS,
) as StyleGroupKey[];

type StateGroupKey = keyof StyleState;

const STATE_GROUP_FLAGS: Record<StateGroupKey, true> = {
  decoration: true,
  typography: true,
};

const KNOWN_STATES: readonly StyleStateName[] = ["hover"];

const isBreakpoint = (key: string): key is Breakpoint =>
  Object.prototype.hasOwnProperty.call(BREAKPOINTS, key);

const isStyleGroupKey = (key: string): key is StyleGroupKey =>
  Object.prototype.hasOwnProperty.call(STYLE_GROUP_FLAGS, key);

const isStateGroupKey = (key: string): key is StateGroupKey =>
  Object.prototype.hasOwnProperty.call(STATE_GROUP_FLAGS, key);

const isKnownState = (key: string): key is StyleStateName =>
  (KNOWN_STATES as readonly string[]).includes(key);

export interface StyleBaseMigrationChange {
  /** Block type whose props were migrated, or `root` for the document root. */
  componentType: string;
  /** Block id, when the stored props carry one. */
  componentId?: string;
  /** Legacy top-level groups written into `styles.base`. */
  moved: StyleGroupKey[];
  /** Legacy groups removed because `styles.base` already carried that group. */
  superseded: StyleGroupKey[];
}

export interface StyleBaseMigrationWarning {
  /** Block type that was left alone, or `root` for the document root. */
  componentType: string;
  /** Block id, when the stored props carry one. */
  componentId?: string;
  /** Human-readable reason the style data was left untouched. */
  reason: string;
}

export interface StyleBaseMigrationResult<T> {
  /** Migrated copy: the input document is never mutated. */
  data: T;
  /** One entry per props object whose legacy style groups were handled. */
  changes: StyleBaseMigrationChange[];
  /** Style data that could not be converted and was preserved as it is. */
  warnings: StyleBaseMigrationWarning[];
}

function isPlainObject(value: unknown): value is PlainObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readComponentId(props: PlainObject): string | undefined {
  return typeof props.id === "string" ? props.id : undefined;
}

/**
 * Validate one authored style group value and name the reason it cannot be
 * read, if any. The `path` names where the value sits in the migration report:
 * `size` for a legacy top-level prop or `styles.base.size` for a canonical
 * group.
 *
 * Layout keeps its `cssId` beside the responsive breakpoints; every other
 * group is a responsive map keyed only by the breakpoint ladder. The property
 * objects inside a rung stay opaque, matching the shape-based style getters.
 */
function describeInvalidStyleGroup(
  group: StyleGroupKey,
  value: unknown,
  path: string,
): string | null {
  if (!isPlainObject(value)) {
    return group === "layout"
      ? `${path} is not an object; left unchanged`
      : `${path} is not a responsive map; left unchanged`;
  }

  for (const [key, entry] of Object.entries(value)) {
    if (group === "layout" && key === "cssId") {
      if (typeof entry !== "string") {
        return `${path}.cssId is not a string; left unchanged`;
      }

      continue;
    }

    if (!isBreakpoint(key)) {
      return group === "layout"
        ? `${path}.${key} is not a recognized key; left unchanged`
        : `${path} is not a responsive map; left unchanged`;
    }

    if (!isPlainObject(entry)) {
      return `${path}.${key} is not an object; left unchanged`;
    }
  }

  return null;
}

interface ExistingStylesInspection {
  styles?: PlainObject;
  base?: PlainObject;
  /** Canonical base groups that were already reported as malformed. */
  invalidGroups: Set<StyleGroupKey>;
  /** True when the `styles` or `styles.base` container itself is malformed. */
  blocked: boolean;
}

/**
 * Inspect the canonical `styles` prop, reporting malformed containers, unknown
 * keys, malformed base groups and malformed state overrides without discarding
 * any of them.
 */
function inspectExistingStyles(
  componentType: string,
  componentId: string | undefined,
  props: PlainObject,
  warnings: StyleBaseMigrationWarning[],
): ExistingStylesInspection {
  if (!Object.prototype.hasOwnProperty.call(props, "styles")) {
    return { invalidGroups: new Set(), blocked: false };
  }

  const warn = (reason: string) => {
    warnings.push({ componentType, componentId, reason });
  };

  const rawStyles = props.styles;

  if (!isPlainObject(rawStyles)) {
    warn("styles is not an object; style props left unchanged");

    return { invalidGroups: new Set(), blocked: true };
  }

  for (const key of Object.keys(rawStyles)) {
    if (key !== "base" && key !== "states") {
      warn(`styles.${key} is not a recognized style key; left unchanged`);
    }
  }

  if (Object.prototype.hasOwnProperty.call(rawStyles, "states")) {
    const states = rawStyles.states;

    if (!isPlainObject(states)) {
      warn("styles.states is not an object; left unchanged");
    } else {
      for (const [stateName, state] of Object.entries(states)) {
        const statePath = `styles.states.${stateName}`;

        if (!isPlainObject(state)) {
          warn(`${statePath} is not an object; left unchanged`);

          continue;
        }

        if (!isKnownState(stateName)) {
          warn(`${statePath} is not a recognized style state; left unchanged`);

          continue;
        }

        for (const [groupKey, group] of Object.entries(state)) {
          const groupPath = `${statePath}.${groupKey}`;

          if (!isStateGroupKey(groupKey)) {
            warn(
              `${groupPath} is not an eligible style group; left unchanged`,
            );

            continue;
          }

          if (!isPlainObject(group)) {
            warn(`${groupPath} is not an object; left unchanged`);

            continue;
          }

          for (const [key, value] of Object.entries(group)) {
            if (key === "values") {
              const reason = describeInvalidStyleGroup(
                groupKey,
                value,
                `${groupPath}.values`,
              );

              if (reason) warn(reason);
            } else if (key === "transitionDuration") {
              if (typeof value !== "number" || !Number.isFinite(value)) {
                warn(
                  `${groupPath}.transitionDuration is not a number; left unchanged`,
                );
              }
            } else {
              warn(`${groupPath}.${key} is not a recognized key; left unchanged`);
            }
          }
        }
      }
    }
  }

  if (!Object.prototype.hasOwnProperty.call(rawStyles, "base")) {
    return {
      styles: rawStyles,
      invalidGroups: new Set(),
      blocked: false,
    };
  }

  const rawBase = rawStyles.base;

  if (!isPlainObject(rawBase)) {
    warn("styles.base is not an object; style props left unchanged");

    return { invalidGroups: new Set(), blocked: true };
  }

  const invalidGroups = new Set<StyleGroupKey>();

  for (const [key, value] of Object.entries(rawBase)) {
    if (!isStyleGroupKey(key)) {
      warn(`styles.base.${key} is not a recognized style group; left unchanged`);

      continue;
    }

    const reason = describeInvalidStyleGroup(key, value, `styles.base.${key}`);
    if (reason) {
      warn(reason);
      invalidGroups.add(key);
    }
  }

  return { styles: rawStyles, base: rawBase, invalidGroups, blocked: false };
}

/**
 * Move one `props` object's legacy style groups under `styles.base`.
 *
 * Each group is validated before it is touched: malformed legacy data and a
 * malformed canonical sibling are preserved and reported rather than dropped.
 * A valid canonical group already in `styles.base` wins, and the legacy twin
 * is removed because the canonical value already supplied the visible style.
 */
function migrateProps(
  componentType: string,
  props: PlainObject,
  changes: StyleBaseMigrationChange[],
  warnings: StyleBaseMigrationWarning[],
): void {
  const componentId = readComponentId(props);
  const legacyKeys = STYLE_GROUPS.filter((group) =>
    Object.prototype.hasOwnProperty.call(props, group),
  );
  const existing = inspectExistingStyles(
    componentType,
    componentId,
    props,
    warnings,
  );

  if (legacyKeys.length === 0 || existing.blocked) return;

  let styles = existing.styles;
  let base = existing.base;
  const moved: StyleGroupKey[] = [];
  const superseded: StyleGroupKey[] = [];

  for (const group of legacyKeys) {
    const legacyValue = props[group];
    const legacyProblem = describeInvalidStyleGroup(group, legacyValue, group);

    if (legacyProblem) {
      warnings.push({
        componentType,
        componentId,
        reason: legacyProblem,
      });

      continue;
    }

    if (base && Object.prototype.hasOwnProperty.call(base, group)) {
      // The malformed canonical group was already reported by
      // `inspectExistingStyles`; leave the legacy twin beside it.
      if (existing.invalidGroups.has(group)) continue;

      delete props[group];
      superseded.push(group);

      continue;
    }

    if (!styles) {
      styles = {};
      props.styles = styles;
    }

    if (!base) {
      base = {};
      styles.base = base;
    }

    base[group] = legacyValue;
    delete props[group];
    moved.push(group);
  }

  if (moved.length > 0 || superseded.length > 0) {
    changes.push({
      componentType,
      componentId,
      moved,
      superseded,
    });
  }
}

/**
 * Walk a cloned document and migrate every Puck node it finds.
 *
 * A node is recognised by its shape rather than by a registry of component
 * types: the document root under `root` has props but no `type`, and every
 * block carries a string `type` beside its props, wherever a slot or zone nests
 * it. Requiring that shape keeps an unrelated component prop that happens to
 * hold a `{ props: … }` payload untouched. Malformed component data is skipped
 * without throwing.
 */
function visitNode(
  node: unknown,
  changes: StyleBaseMigrationChange[],
  warnings: StyleBaseMigrationWarning[],
  isRoot = false,
): void {
  if (Array.isArray(node)) {
    for (const item of node) {
      visitNode(item, changes, warnings);
    }

    return;
  }

  if (!isPlainObject(node)) return;

  if (
    isPlainObject(node.props) &&
    (isRoot || typeof node.type === "string")
  ) {
    const componentType = typeof node.type === "string" ? node.type : "root";
    migrateProps(componentType, node.props, changes, warnings);
  }

  for (const value of Object.values(node)) {
    visitNode(value, changes, warnings);
  }
}

/**
 * Pure document migration used by the one-off style-base backfill.
 *
 * The returned copy keeps unknown fields and unknown block types intact. The
 * caller can use `changes.length` to decide whether the document needs to be
 * written back.
 */
export function migrateStyleBase<T>(
  puckData: T,
): StyleBaseMigrationResult<T> {
  const data = structuredClone(puckData);
  const changes: StyleBaseMigrationChange[] = [];
  const warnings: StyleBaseMigrationWarning[] = [];

  if (isPlainObject(data)) {
    for (const [key, value] of Object.entries(data)) {
      visitNode(value, changes, warnings, key === "root");
    }
  } else {
    visitNode(data, changes, warnings);
  }

  return { data, changes, warnings };
}
