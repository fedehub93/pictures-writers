"use client";

import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { Braces, X } from "lucide-react";
import { useTRPC } from "@/trpc/client";
import { useDebounceValue } from "usehooks-ts";

import { CommandSelect } from "@/shared/components/command-select";
import {
  isDynamicLinkRef,
  type DynamicLinkRef,
} from "@/shared/lib/dynamic-sources";
import { sourcesForCategory } from "@/shared/lib/dynamic-picker";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/shared/ui/select";

import { PANEL_CONTROL, PanelSelectTrigger } from "@/puck/components/panel-control";
import { toLinkProps } from "@/puck/fields/link/lib/links";
import { PropHeader } from "@/puck/components/prop-header";
import { SwitchInput } from "@/puck/components/switch-input";
import { TextInput } from "@/puck/components/text-input";
import { DynamicSourcePopover } from "@/puck/fields/dynamic-values/source-popover";
import { findPickerSource } from "@/puck/fields/dynamic-values/metadata";
import { useDynamicPickerSources } from "@/puck/fields/dynamic-values/use-dynamic-picker-sources";

import {
  SMART_LINK_TYPES,
  SMART_LINK_TYPE_LABELS,
  type LinkProps,
  type LinkValue,
  type SmartLinkType,
  getSmartLinkEntityId,
  getSmartLinkType,
  dynamicLinkToStaticLink,
  withDynamicLink,
  withLinkLabel,
  withSmartLinkTarget,
  withSmartLinkType,
} from "../../types";

const LINK_TYPE_OPTIONS: { value: SmartLinkType; label: string }[] =
  SMART_LINK_TYPES.map((value) => ({
    value,
    label: SMART_LINK_TYPE_LABELS[value],
  }));

interface PickerOption {
  id: string;
  value: string;
  title: string;
}

interface LinkViewProps {
  state: LinkValue | null | undefined;
  onUpdate: (values: LinkValue) => void;
  /**
   * Show the visible label control. Blocks that render their own copy set this
   * to false so the editor does not offer a label that never reaches the page.
   */
  showLabel?: boolean;
  /**
   * A label equal to this value is treated as unauthored, so selecting an
   * entity still auto-fills the label from its title. Blocks whose default
   * props carry a placeholder label set it here.
   */
  defaultLabel?: string;
  /**
   * Prefix for the control ids. A list renders one editor per row, so the ids
   * must stay unique inside the properties panel.
   */
  idPrefix?: string;
  /** Optional spacing overrides when the link editor is embedded in a group. */
  className?: string;
}

export const LinkView = ({
  state,
  onUpdate,
  showLabel = true,
  defaultLabel,
  idPrefix = "",
  className,
}: LinkViewProps) => {
  const trpc = useTRPC();
  const [search, setSearch] = useDebounceValue("", 300);
  const allSources = useDynamicPickerSources();
  const urlSources = sourcesForCategory(allSources, "url");
  const isDynamic = isDynamicLinkRef(state);
  const dynamicState = isDynamic ? state : undefined;
  const linkState: LinkProps = isDynamic
    ? { type: "external", url: "" }
    : toLinkProps(state);

  const fieldId = (name: string) => `${idPrefix}${name}`;

  const linkType = getSmartLinkType(linkState);

  const pages = useQuery({
    ...trpc.pages.getMany.queryOptions({ pageSize: 100, search }),
    enabled: linkType === "page",
    placeholderData: keepPreviousData,
  });
  const posts = useQuery({
    ...trpc.posts.getMany.queryOptions({ pageSize: 100, search }),
    enabled: linkType === "post",
    placeholderData: keepPreviousData,
  });
  const products = useQuery({
    ...trpc.products.getMany.queryOptions({
      pageSize: 100,
      search,
      // Entity links only resolve against the live version, so the picker
      // should not offer drafts that would render as plain text.
      publishedOnly: true,
    }),
    enabled: linkType === "product",
    placeholderData: keepPreviousData,
  });
  const categories = useQuery({
    ...trpc.categories.getMany.queryOptions({ pageSize: 100, search }),
    enabled: linkType === "category",
    placeholderData: keepPreviousData,
  });
  const productCategories = useQuery({
    ...trpc.productCategories.getMany.queryOptions({ pageSize: 100, search }),
    enabled: linkType === "productCategory",
    placeholderData: keepPreviousData,
  });

  const { options, isLoading } = getEntityOptions({
    linkType,
    pages: pages.data,
    posts: posts.data,
    products: products.data,
    categories: categories.data,
    productCategories: productCategories.data,
    pagesLoading: pages.isLoading,
    postsLoading: posts.isLoading,
    productsLoading: products.isLoading,
    categoriesLoading: categories.isLoading,
    productCategoriesLoading: productCategories.isLoading,
  });

  const selectedId = getSmartLinkEntityId(linkState);
  const pickerOptions = withSelectedOption(
    options,
    selectedId,
    linkState.label,
  );

  const label = isDynamic ? dynamicState?.label : linkState.label;
  const updateLabel = (next: string | undefined) => {
    if (isDynamic && dynamicState) {
      onUpdate(withLinkLabel(dynamicState, next));
    } else {
      onUpdate(withLinkLabel(linkState, next));
    }
  };

  const toDynamic = (sourceKey: string) => {
    if (isDynamic && dynamicState) {
      onUpdate(withDynamicLink(dynamicState, sourceKey));
    } else {
      onUpdate(withDynamicLink(linkState, sourceKey));
    }
  };

  const toStatic = () => {
    if (!isDynamic || !dynamicState) return;
    onUpdate(dynamicLinkToStaticLink(dynamicState));
  };

  const handleTypeChange = (value: string) => {
    setSearch("");
    onUpdate(withSmartLinkType(linkState, value as SmartLinkType));
  };

  const handleTargetChange = (value: string | null) => {
    if (!value) return;

    const option = pickerOptions.find((candidate) => candidate.value === value);
    const previousOption = pickerOptions.find(
      (candidate) => candidate.value === selectedId,
    );

    // The label is auto-filled from the entity title, but a label the editor
    // typed must survive a target change. "Unchanged since it was auto-filled"
    // is detected by comparing it with the previous entity title; a block
    // default label is not text the author typed either.
    const hasCustomLabel =
      Boolean(linkState.label?.trim()) &&
      linkState.label !== defaultLabel &&
      linkState.label !== previousOption?.title;
    const next = withSmartLinkTarget(linkState, value);

    onUpdate(
      withLinkLabel(next, hasCustomLabel ? linkState.label : option?.title),
    );
  };

  const dynamicSource = dynamicState
    ? findPickerSource(allSources, dynamicState.sourceKey)
    : undefined;

  return (
    <div className={cn("grid grid-cols-1 gap-y-4 p-1", className)}>
      {isDynamic ? (
        <>
          {showLabel ? (
            <LinkLabelControl
              fieldId={fieldId("label")}
              label={label}
              onUpdate={updateLabel}
            />
          ) : null}

          <div className="flex flex-col gap-y-1">
            <PropHeader
              name={fieldId("target")}
              label="Destination"
              isModified
              onReset={toStatic}
            />
            <div className="flex items-start gap-1">
              <Badge
                variant="outline"
                data-dynamic-link={dynamicState?.sourceKey}
                className="flex h-8 min-w-0 flex-1 items-center gap-1.5 rounded-md px-2"
              >
                <Braces
                  data-icon="inline-start"
                  className="shrink-0 text-primary"
                />
                <span className="truncate font-medium">
                  {dynamicSource?.label ?? dynamicState?.sourceKey}
                </span>
                <span className="truncate text-[11px] text-muted-foreground">
                  {dynamicSource?.preview ?? ""}
                </span>
              </Badge>
              {urlSources.length > 0 ? (
                <DynamicSourcePopover
                  kind="url"
                  sources={allSources}
                  onPick={toDynamic}
                  align="end"
                  trigger={
                    <Button
                      type="button"
                      variant="outline"
                      className={cn(PANEL_CONTROL.picker, "px-2")}
                      aria-label="Change source"
                      title="Change source"
                    >
                      <Braces data-icon="inline-start" />
                    </Button>
                  }
                />
              ) : null}
              <Button
                type="button"
                variant="ghost"
                className={cn(PANEL_CONTROL.picker, "px-2")}
                aria-label="Use static link"
                title="Use static link"
                onClick={toStatic}
              >
                <X data-icon="inline-start" />
              </Button>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-col gap-y-1">
            <PropHeader
              name={fieldId("type")}
              label="Link type"
              isModified={linkType !== "external"}
              onReset={() => onUpdate(withSmartLinkType(linkState, "external"))}
            />
            <Select value={linkType} onValueChange={handleTypeChange}>
              <PanelSelectTrigger id={fieldId("type")} className="w-full">
                <SelectValue placeholder="Link type" />
              </PanelSelectTrigger>
              <SelectContent>
                {LINK_TYPE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {showLabel ? (
            <LinkLabelControl
              fieldId={fieldId("label")}
              label={label}
              onUpdate={updateLabel}
            />
          ) : null}

          {linkType === "external" ? (
            <>
              <div className="flex flex-col gap-y-1">
                <PropHeader
                  name={fieldId("url")}
                  label="URL"
                  isModified={linkState.type === "external" && linkState.url !== ""}
                  onReset={() => onUpdate(withSmartLinkTarget(linkState, ""))}
                />
                <TextInput
                  name={fieldId("url")}
                  value={linkState.type === "external" ? linkState.url : ""}
                  dynamic="url"
                  showResolvedLine={false}
                  onDynamicSource={toDynamic}
                  onChange={(newVal) => {
                    // A static target is a plain URL: tokens belong only to the
                    // whole-value dynamic union picked through the button.
                    if (/[{}]/.test(newVal)) return;
                    onUpdate(withSmartLinkTarget(linkState, newVal));
                  }}
                  placeholder="https://google.com/"
                />
              </div>

              <div className="flex flex-col gap-y-1">
                <PropHeader
                  name={fieldId("openInNewTab")}
                  label="Opening"
                  isModified={
                    linkState.type === "external" &&
                    linkState.openInNewTab === true
                  }
                  onReset={() =>
                    linkState.type === "external" &&
                    onUpdate({ ...linkState, openInNewTab: undefined })
                  }
                />
                <SwitchInput
                  name={fieldId("openInNewTab")}
                  label="Open in new tab"
                  checked={
                    linkState.type === "external" &&
                    linkState.openInNewTab === true
                  }
                  onChange={(checked) => {
                    if (linkState.type !== "external") return;
                    onUpdate({ ...linkState, openInNewTab: checked });
                  }}
                />
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-y-1">
              <PropHeader
                name={fieldId("target")}
                label="Destination"
                isModified={Boolean(selectedId)}
                onReset={() => onUpdate(withSmartLinkTarget(linkState, ""))}
              />
              <div className="flex items-center gap-1">
                {isLoading && options.length === 0 ? (
                  <Skeleton
                    className={cn("w-full flex-1", PANEL_CONTROL.height)}
                  />
                ) : (
                  <CommandSelect
                    options={pickerOptions.map((option) => ({
                      id: option.id,
                      value: option.value,
                      children: <span>{option.title}</span>,
                    }))}
                    onSelect={handleTargetChange}
                    onSearch={setSearch}
                    value={selectedId ?? ""}
                    placeholder="Select content"
                    className={cn(PANEL_CONTROL.picker, "w-full min-w-0 flex-1")}
                  />
                )}
                {urlSources.length > 0 ? (
                  <DynamicSourcePopover
                    kind="url"
                    sources={allSources}
                    onPick={toDynamic}
                    align="end"
                    trigger={
                      <Button
                        type="button"
                        variant="outline"
                        className={cn(PANEL_CONTROL.picker, "px-2")}
                        aria-label="Use dynamic link target"
                        title="Dynamic value"
                      >
                        <Braces data-icon="inline-start" />
                      </Button>
                    }
                  />
                ) : null}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

function LinkLabelControl({
  fieldId,
  label,
  onUpdate,
}: {
  fieldId: string;
  label: string | undefined;
  onUpdate: (label: string | undefined) => void;
}) {
  return (
    <div className="flex flex-col gap-y-1">
      <PropHeader
        name={fieldId}
        label="Label"
        isModified={label !== undefined}
        onReset={() => onUpdate(undefined)}
      />
      <TextInput
        name={fieldId}
        value={label}
        onChange={(newVal) => onUpdate(newVal || undefined)}
        placeholder="Leave empty to use the content title"
      />
    </div>
  );
}

export type { DynamicLinkRef };

interface EntityOptionsInput {
  linkType: SmartLinkType;
  pages: { items: { rootId: string; title: string }[] } | undefined;
  posts: { items: { rootId: string; title: string }[] } | undefined;
  products: { items: { rootId: string; title: string }[] } | undefined;
  categories: { items: { id: string; title: string }[] } | undefined;
  productCategories: { items: { id: string; title: string }[] } | undefined;
  pagesLoading: boolean;
  postsLoading: boolean;
  productsLoading: boolean;
  categoriesLoading: boolean;
  productCategoriesLoading: boolean;
}

function getEntityOptions({
  linkType,
  pages,
  posts,
  products,
  categories,
  productCategories,
  pagesLoading,
  postsLoading,
  productsLoading,
  categoriesLoading,
  productCategoriesLoading,
}: EntityOptionsInput): { options: PickerOption[]; isLoading: boolean } {
  switch (linkType) {
    case "page":
      return { options: toRootOptions(pages), isLoading: pagesLoading };
    case "post":
      return { options: toRootOptions(posts), isLoading: postsLoading };
    case "product":
      return { options: toRootOptions(products), isLoading: productsLoading };
    case "category":
      return { options: toIdOptions(categories), isLoading: categoriesLoading };
    case "productCategory":
      return {
        options: toIdOptions(productCategories),
        isLoading: productCategoriesLoading,
      };
    case "external":
      return { options: [], isLoading: false };
  }
}

function toRootOptions(
  data: { items: { rootId: string; title: string }[] } | undefined,
): PickerOption[] {
  return (data?.items ?? []).map((item) => ({
    id: item.rootId,
    value: item.rootId,
    title: item.title,
  }));
}

function toIdOptions(
  data: { items: { id: string; title: string }[] } | undefined,
): PickerOption[] {
  return (data?.items ?? []).map((item) => ({
    id: item.id,
    value: item.id,
    title: item.title,
  }));
}

/**
 * Keep the current target visible when it is not in the first page of results
 * (for example after opening an older document).
 */
function withSelectedOption(
  options: PickerOption[],
  selectedId: string | undefined,
  label: string | undefined,
): PickerOption[] {
  if (!selectedId || options.some((option) => option.value === selectedId)) {
    return options;
  }

  return [
    {
      id: selectedId,
      value: selectedId,
      title: label?.trim() || selectedId,
    },
    ...options,
  ];
}
