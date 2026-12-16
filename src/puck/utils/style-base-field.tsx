import { Fragment, type ComponentType } from "react";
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

/**
 * Build the `styles` panel field for the authored base groups a block exposes.
 *
 * Puck stores every field under the prop equal to its field name, so the
 * style groups live behind one `styles` prop. This adapter reads each group
 * from `styles.base` and writes changes back there, preserving sibling base
 * groups and authored state overrides.
 */
export function createStyleBaseField(groups: readonly StyleBaseGroup[]): Field {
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

    return (
      <>
        {groups.map((group) => {
          const groupField = group.field as CustomField<unknown>;
          const GroupComponent = groupField.render as unknown as ComponentType<
            GroupFieldRenderProps & StyleGroupFieldContextProps
          >;
          const groupValue = base[group.key];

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
                groupKey={group.key}
                styles={styles}
                onStylesChange={(nextStyles) => onChange(nextStyles)}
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
