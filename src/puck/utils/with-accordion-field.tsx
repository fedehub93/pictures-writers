import {
  createElement,
  type ComponentType,
  type ReactNode,
  useState,
} from "react";

import { CustomField, Field } from "@puckeditor/core";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/shared/ui/accordion";

import { useAccordionCoordinator } from "./accordion-coordinator";

type CustomFieldRenderProps = Parameters<
  NonNullable<CustomField<any>["render"]>
>[0];

function AccordionFieldContent({
  fieldProps,
  label,
  labelIcon,
  accordionValue,
  defaultOpen,
  renderContent,
  renderSummary,
}: {
  fieldProps: CustomFieldRenderProps;
  label: string;
  labelIcon: ReactNode | undefined;
  accordionValue: string;
  defaultOpen: boolean;
  renderContent: (props: CustomFieldRenderProps) => ReactNode;
  renderSummary?: (props: CustomFieldRenderProps) => ReactNode;
}) {
  const coordinator = useAccordionCoordinator();
  const [localOpen, setLocalOpen] = useState(defaultOpen);
  const fieldId =
    typeof fieldProps.id === "string" && fieldProps.id
      ? fieldProps.id
      : typeof fieldProps.name === "string" && fieldProps.name
        ? fieldProps.name
        : accordionValue;
  const open = coordinator
    ? coordinator.isOpen(fieldId, defaultOpen)
    : localOpen;

  const setOpen = (nextOpen: boolean) => {
    if (coordinator) {
      coordinator.setOpen(fieldId, nextOpen);
    } else {
      setLocalOpen(nextOpen);
    }
  };

  // Render the callbacks as components rather than calling them during this
  // render. Several groups call hooks (for example `usePuck`) in their content
  // renderer; under React Compiler a cached callback call skips those hooks
  // when the accordion toggles and throws "Rendered fewer hooks than expected".
  const Content = renderContent as ComponentType<CustomFieldRenderProps>;
  const Summary = renderSummary as
    | ComponentType<CustomFieldRenderProps>
    | undefined;

  return (
    <Accordion
      type="single"
      collapsible
      value={open ? accordionValue : ""}
      onValueChange={(value: string) => setOpen(value === accordionValue)}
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
            {Summary ? createElement(Summary, fieldProps) : null}
          </div>
        </AccordionTrigger>
        <AccordionContent className="pt-4 pb-2">
          {createElement(Content, fieldProps)}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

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
    render: (props) => (
      <AccordionFieldContent
        fieldProps={props}
        label={label}
        labelIcon={labelIcon}
        accordionValue={accordionValue}
        defaultOpen={defaultOpen}
        renderContent={renderContent}
        renderSummary={renderSummary}
      />
    ),
  };
}
