"use client";

import "client-only";

import type { TemplatePageTypeSection } from "../../lib/template-presentation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";

import { TemplatePageTypePanel } from "../components/template-page-type-panel";

/**
 * The Page templates section: one tab per page type, each carrying its
 * assignment surface and its templates. The tab set mirrors the registry, so
 * a new page type appears here with no extra wiring.
 */
export const PageTemplatesView = ({
  sections,
}: {
  sections: readonly TemplatePageTypeSection[];
}) => {
  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Page templates</h1>
        <p className="text-sm text-muted-foreground">
          Design how post, product and category pages look. A template only
          applies where you assign it; unassigned pages keep the built-in view.
        </p>
      </div>

      <Tabs defaultValue={sections[0]?.pageType}>
        <TabsList>
          {sections.map((section) => (
            <TabsTrigger key={section.pageType} value={section.pageType}>
              {section.title}
            </TabsTrigger>
          ))}
        </TabsList>
        {sections.map((section) => (
          <TabsContent key={section.pageType} value={section.pageType}>
            <TemplatePageTypePanel section={section} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
};
