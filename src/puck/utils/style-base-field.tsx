import type { ComponentType } from "react";
import type {
  CustomField,
  CustomFieldRender,
  Field,
} from "@puckeditor/core";

import type { PuckStyles, StyleBase } from "./style-tree";

type StyleBaseGroupKey = keyof StyleBase;
type StyleBaseFieldRenderProps = Parameters<
  CustomFieldRender<PuckStyles | undefined>
>[0];
type GroupFieldRenderProps = Parameters<CustomFieldRender<unknown>>[0];

/**
 * Extra props the adapter hands each group render so a state-capable group can
 * see the full style tree (base + sparse state overrides) and write it back in
 * one change. Plain base-only groups simply ignore them.
 */
export type StyleGroupFieldContextProps = {
  groupKey?: StyleBaseGroupKey;
  styles?: PuckStyles;
  onStylesChange?: (styles: PuckStyles) => void;
};

export type StyleBaseGroup = {
  key: StyleBaseGroupKey;
  /** The existing group field, owning its accordion and controls. */
  field: Field;
};

export type StyleBaseFieldOptions = {
  /**
   * Block-specific quick-controls accordion placed before the shared groups.
   * It receives the whole style tree and writes it back whole, because its
   * controls alias values across groups instead of owning one base key.
   */
  quick?: Field;
};

type StyleFieldRow = {
  key: StyleBaseGroupKey | "quick";
  field: Field;
  value: unknown;
  onChange: (nextValue: unknown) => void;
};

/**
 * Build the `styles` panel field for the authored base groups a block exposes.
 *
 * Puck stores every field under the prop equal to its field name, so the
 * style groups live behind one `styles` prop. This adapter reads each group
 * from `styles.base` and writes changes back there, preserving sibling base
 * groups and authored state overrides. A leading quick-controls field, when
 * provided, is rendered in the same padded rows before the shared groups.
 */
export function createStyleBaseField(
  groups: readonly StyleBaseGroup[],
  options: StyleBaseFieldOptions = {},
): Field {
  function StyleBaseFieldRender({
    name,
    id,
    value,
    onChange,
    readOnly,
  }: StyleBaseFieldRenderProps) {
    const styles = (value ?? {}) as PuckStyles;
    const base = (styles.base ?? {}) as Record<string, unknown>;

    const updateGroup = (key: StyleBaseGroupKey, nextValue: unknown) => {
      onChange({
        ...styles,
        base: {
          ...(styles.base ?? {}),
          [key]: nextValue,
        },
      });
    };

    const rows: StyleFieldRow[] = [
      ...(options.quick
        ? [
            {
              key: "quick" as const,
              field: options.quick,
              value: styles,
              onChange: (nextValue: unknown) =>
                onChange(nextValue as PuckStyles),
            },
          ]
        : []),
      ...groups.map((group) => ({
        key: group.key,
        field: group.field,
        value: base[group.key],
        onChange: (nextValue: unknown) => updateGroup(group.key, nextValue),
      })),
    ];

    // Every style group shares this one custom `styles` field, so Puck's
    // `.PuckFields-rows > *` rule pads and separates the whole field instead of
    // each group. Cancel that wrapper's padding and restore Puck's per-field
    // row padding and border-top on each group so the panel matches one row per
    // group; the first group has no top separator.
    return (
      <div style={{ margin: "calc(var(--puck-space-4) * -1)" }}>
        {rows.map((row, index) => {
          const groupField = row.field as CustomField<unknown>;
          const GroupComponent = groupField.render as unknown as ComponentType<
            GroupFieldRenderProps & StyleGroupFieldContextProps
          >;

          return (
            <div
              key={row.key}
              data-style-group={row.key}
              style={{
                padding: "var(--puck-space-4)",
                ...(index > 0
                  ? {
                      borderTopWidth: "var(--puck-border-width-regular)",
                      borderTopStyle: "solid",
                      borderTopColor: "var(--puck-color-border)",
                    }
                  : {}),
              }}
            >
              <GroupComponent
                field={groupField}
                name={`${name}.${row.key}`}
                id={`${id}_${row.key}`}
                value={row.value}
                onChange={row.onChange}
                readOnly={readOnly}
                {...(row.key === "quick" ? {} : { groupKey: row.key })}
                styles={styles}
                onStylesChange={(nextStyles) => onChange(nextStyles)}
              />
            </div>
          );
        })}
      </div>
    );
  }

  const styleBaseField: CustomField<PuckStyles | undefined> = {
    type: "custom",
    render: StyleBaseFieldRender,
  };

  return styleBaseField;
}
