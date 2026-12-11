"use client";

import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import axios from "axios";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button } from "@/shared/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/form";
import { Separator } from "@/shared/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select";
import { Switch } from "@/shared/ui/switch";
import { Textarea } from "@/shared/ui/textarea";
import { readRobotsConfig, validateRobotsConfigInput } from "@/shared/lib/robots";
import { useSettings } from "../../_components/providers/settings-provider";

const formSchema = z.object({
  disallowRules: z.string(),
  aiCrawlerPolicy: z.enum(["allow", "block"]),
  aiCrawlers: z.string(),
  sitemapEnabled: z.boolean(),
  extraBlock: z.string(),
});

const linesToList = (value: string) => value.split("\n");

const RobotsSettingsPage = () => {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const { settings } = useSettings();
  const robots = readRobotsConfig(settings?.robots);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      disallowRules: robots.disallowRules.join("\n"),
      aiCrawlerPolicy: robots.aiCrawlerPolicy,
      aiCrawlers: robots.aiCrawlers.join("\n"),
      sitemapEnabled: robots.sitemapEnabled,
      extraBlock: robots.extraBlock,
    },
  });

  const { isSubmitting } = form.formState;

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    const validation = validateRobotsConfigInput({
      disallowRules: linesToList(values.disallowRules),
      aiCrawlerPolicy: values.aiCrawlerPolicy,
      aiCrawlers: linesToList(values.aiCrawlers),
      sitemapEnabled: values.sitemapEnabled,
      extraBlock: values.extraBlock,
    });

    if (!validation.ok) {
      toast.error(validation.error);
      return;
    }

    try {
      setIsLoading(true);

      await axios.patch(`/api/settings`, { robots: validation.config });

      toast.success("Settings updated successfully");
    } catch (error) {
      const message = axios.isAxiosError(error)
        ? error.response?.data?.error
        : null;

      toast.error(
        typeof message === "string" ? message : "Something went wrong",
      );
    } finally {
      router.refresh();
      setIsLoading(false);
    }
  };

  return (
    <div className="p-4 w-full rounded-md flex flex-col gap-y-8">
      <div className="flex flex-col flex-1">
        <h3 className="text-lg font-bold space-y-0.5">Robots</h3>
        <p className="text-muted-foreground text-sm">
          Edit the crawl rules served as this Installation&apos;s{" "}
          <code className="font-mono">robots.txt</code>. The file is generated
          from this form on every request: a saved change needs no deploy.
        </p>
      </div>
      <Separator />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          <FormField
            control={form.control}
            name="disallowRules"
            render={({ field }) => (
              <FormItem className="min-w-40 flex-auto">
                <FormLabel>Disallow rules</FormLabel>
                <FormControl>
                  <Textarea
                    rows={10}
                    disabled={isLoading || isSubmitting}
                    placeholder="/admin/"
                    className="font-mono text-sm"
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  One path per line, each starting with a slash. These rules
                  apply to the default <code className="font-mono">*</code>{" "}
                  group and to every AI crawler allowed below.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <Separator />
          <div className="flex flex-col gap-y-1">
            <h3 className="text-lg font-bold">AI crawlers</h3>
            <p className="text-muted-foreground text-sm">
              Being cited by an AI answer requires that engine&apos;s crawler
              to have access. Blocking the list below removes the explicit
              permission and disallows the whole site to those crawlers.
            </p>
          </div>
          <FormField
            control={form.control}
            name="aiCrawlerPolicy"
            render={({ field }) => (
              <FormItem className="min-w-40 flex-auto">
                <FormLabel>Policy</FormLabel>
                <Select
                  value={field.value}
                  onValueChange={(value) =>
                    field.onChange(value as "allow" | "block")
                  }
                  disabled={isLoading || isSubmitting}
                >
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Allow" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="allow">Allow the crawlers</SelectItem>
                    <SelectItem value="block">Block the crawlers</SelectItem>
                  </SelectContent>
                </Select>
                <FormDescription>
                  &quot;Allow&quot; repeats today&apos;s explicit{" "}
                  <code className="font-mono">Allow: /</code> line for each
                  crawler. &quot;Block&quot; serves them{" "}
                  <code className="font-mono">Disallow: /</code> instead.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="aiCrawlers"
            render={({ field }) => (
              <FormItem className="min-w-40 flex-auto">
                <FormLabel>Crawlers</FormLabel>
                <FormControl>
                  <Textarea
                    rows={10}
                    disabled={isLoading || isSubmitting}
                    placeholder="GPTBot"
                    className="font-mono text-sm"
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  One user-agent name per line. Clearing the list leaves only
                  the default <code className="font-mono">*</code> group.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <Separator />
          <FormField
            control={form.control}
            name="sitemapEnabled"
            render={({ field }) => (
              <FormItem className="flex flex-row bg-white dark:bg-slate-900 items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <FormLabel className="text-base">Sitemap</FormLabel>
                  <FormDescription>
                    Advertise this Installation&apos;s{" "}
                    <code className="font-mono">sitemap.xml</code> at the end of
                    the file.
                  </FormDescription>
                </div>
                <FormControl>
                  <Switch
                    disabled={isSubmitting || isLoading}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Separator />
          <FormField
            control={form.control}
            name="extraBlock"
            render={({ field }) => (
              <FormItem className="min-w-40 flex-auto">
                <FormLabel>Extra block</FormLabel>
                <FormControl>
                  <Textarea
                    rows={6}
                    disabled={isLoading || isSubmitting}
                    placeholder={"User-agent: MJ12bot\nDisallow: /"}
                    className="font-mono text-sm"
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  Optional raw lines appended after the generated rules. Only
                  valid robots directives are accepted, and a rejected line is
                  named in the error.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="flex items-center gap-x-2 justify-start">
            <Button type="submit" disabled={isSubmitting || isLoading}>
              Save
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
};

export default RobotsSettingsPage;
