import { ReactNode } from "react";

import { CustomField, Field } from "@puckeditor/core";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/shared/ui/accordion";

type CustomFieldRenderProps = Parameters<
  NonNullable<CustomField<any>["render"]>
>[0];

/**
 * Optional controlled mode for an accordion field. The shared `styles` adapter
 * owns which style group is open and passes these props to each group field;
 * omitted, the field stays uncontrolled with its own `defaultOpen` value.
 */
export type AccordionFieldControlProps = {
  accordionOpen?: boolean;
  onAccordionOpenChange?: (open: boolean) => void;
};

export function withAccordionField(
  label: string,
  labelIcon: ReactNode | undefined,
  renderContent: (props: CustomFieldRenderProps) => ReactNode,
  defaultOpen: boolean = false,
  renderSummary?: (props: CustomFieldRenderProps) => ReactNode,
): Field {
  const accordionValue = label.toLowerCase().replace(/\s+/g, "-");

  return {
    type: "custom",
    render: (props) => {
      const { accordionOpen, onAccordionOpenChange } =
        props as CustomFieldRenderProps & AccordionFieldControlProps;
      const controlled = accordionOpen !== undefined;

      return (
        <Accordion
          type="single"
          collapsible
          {...(controlled
            ? {
                value: accordionOpen ? accordionValue : "",
                onValueChange: (value: string) =>
                  onAccordionOpenChange?.(value === accordionValue),
              }
            : { defaultValue: defaultOpen ? accordionValue : undefined })}
          className="w-full border-0"
        >
          <AccordionItem value={accordionValue} className="border-0">
            <AccordionTrigger
              data-accordion-field={accordionValue}
              className="py-0 text-sm font-semibold hover:no-underline"
            >
              <div className="flex flex-1 items-center justify-between gap-x-2">
                <div className="flex items-center gap-x-2">
                  {labelIcon && labelIcon}
                  {label}
                </div>
                {renderSummary ? renderSummary(props) : null}
              </div>
            </AccordionTrigger>
            <AccordionContent className="pt-4 pb-2">
              {renderContent(props)}
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      );
    },
  };
}
