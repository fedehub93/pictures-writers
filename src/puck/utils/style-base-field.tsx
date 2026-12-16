import { Fragment, type ComponentType } from "react";
import {
  createUsePuck,
  type CustomField,
  type CustomFieldRender,
  type Field,
} from "@puckeditor/core";

import type { PuckStyles, StyleBase } from "./style-tree";

type StyleBaseGroupKey = keyof StyleBase;
type StyleBaseFieldRenderProps = Parameters<
  CustomFieldRender<PuckStyles | undefined>
>[0];
type GroupFieldRenderProps = Parameters<CustomFieldRender<unknown>>[0];

export type StyleBaseGroup = {
  key: StyleBaseGroupKey;
  /** The existing group field, owning its accordion and controls. */
  field: Field;
};

const usePuck = createUsePuck();

/**
 * Build the `styles` panel field for the authored base groups a block exposes.
 *
 * Puck stores every field under the prop equal to its field name, so the
 * style groups live behind one `styles` prop. This adapter reads each group
 * from `styles.base` and writes changes back there, preserving sibling base
 * groups and authored state overrides.
 *
 * TEMPORARY: while stored documents are being migrated, a group missing from
 * `styles.base` reads the legacy top-level prop so existing documents keep
 * showing their authored values in the panel. Remove that fallback together
 * with the render reader in ticket 05.
 */
export function createStyleBaseField(groups: readonly StyleBaseGroup[]): Field {
  function StyleBaseFieldRender({
    name,
    id,
    value,
    onChange,
    readOnly,
  }: StyleBaseFieldRenderProps) {
    const currentProps = usePuck((s) => {
      const selected = s.selectedItem?.props as
        | Record<string, unknown>
        | undefined;

      if (selected) return selected;

      return (s.appState?.data?.root?.props ?? {}) as Record<string, unknown>;
    });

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

    return (
      <>
        {groups.map((group) => {
          const groupField = group.field as CustomField<unknown>;
          const GroupComponent = groupField.render as unknown as ComponentType<
            GroupFieldRenderProps
          >;
          const groupValue = base[group.key] ?? currentProps[group.key];

          return (
            <Fragment key={group.key}>
              <GroupComponent
                field={groupField}
                name={`${name}.${group.key}`}
                id={`${id}_${group.key}`}
                value={groupValue}
                onChange={(nextValue) =>
                  updateGroup(group.key, nextValue as unknown)
                }
                readOnly={readOnly}
              />
            </Fragment>
          );
        })}
      </>
    );
  }

  const styleBaseField: CustomField<PuckStyles | undefined> = {
    type: "custom",
    render: StyleBaseFieldRender,
  };

  return styleBaseField;
}
