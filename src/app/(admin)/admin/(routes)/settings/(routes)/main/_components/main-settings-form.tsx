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
import { Input } from "@/shared/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select";
import { useSettings } from "@/app/(admin)/admin/(routes)/settings/_components/providers/settings-provider";
import { Separator } from "@/shared/ui/separator";
import {
  MEDIA_QUOTA_DEFAULT_MB,
  PUBLIC_ORIGIN_RESERVE_DEFAULT_MB,
  parseMediaQuotaMb,
  parsePublicOriginReserveMb,
} from "@/modules/media/lib/quota";
import {
  STORAGE_DRIVER_LABELS,
  storageDriverNameFromSetting,
} from "@/modules/media/lib/storage-driver";
import {
  DEFAULT_HISTORY_RETENTION_DAYS,
  MAX_HISTORY_RETENTION_DAYS,
  parseHistoryRetentionDays,
} from "@/modules/scheduler/lib/retention-policy";

/// A curated set of common IANA zones; add more as needed.
const SITE_TIME_ZONES = [
  "UTC",
  "Europe/Rome",
  "Europe/London",
  "Europe/Paris",
  "Europe/Madrid",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "America/Sao_Paulo",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Australia/Sydney",
];

const formSchema = z.object({
  siteName: z.string().min(1, {
    error: "Sitename is required",
  }),
  siteUrl: z
    .string()
    .min(1, {
      error: "Sitename is required",
    })
    .optional(),
  logoUrl: z.string().optional(),
  deployWebhookUrl: z.string().optional(),
  timezone: z.string().optional(),
  mediaQuotaMb: z
    .string()
    .min(1, { error: "Media quota is required" })
    .refine((value) => parseMediaQuotaMb(value) !== null, {
      error: "Media quota must be a whole number of megabytes, at least 1",
    }),
  publicOriginReserveMb: z
    .string()
    .min(1, { error: "Public-origin reserve is required" })
    .refine((value) => parsePublicOriginReserveMb(value) !== null, {
      error: "Public-origin reserve must be a whole number of megabytes, zero or more",
    }),
  historyRetentionDays: z
    .string()
    .min(1, { error: "History retention is required" })
    .refine((value) => parseHistoryRetentionDays(value) !== null, {
      error: `History retention must be a whole number of days between 1 and ${MAX_HISTORY_RETENTION_DAYS}`,
    }),
}).superRefine((values, context) => {
  const quotaMb = parseMediaQuotaMb(values.mediaQuotaMb);
  const reserveMb = parsePublicOriginReserveMb(values.publicOriginReserveMb);

  if (quotaMb !== null && reserveMb !== null && reserveMb > quotaMb) {
    context.addIssue({
      code: "custom",
      path: ["publicOriginReserveMb"],
      message: "The reserve is held inside the quota, so it cannot exceed it",
    });
  }
});

/** A fact the page only reports: no input, no selector, nothing to save. */
const StorageFact = ({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) => (
  <div className="space-y-1">
    <p className="text-sm font-medium">{label}</p>
    <p
      className={
        mono
          ? "break-all font-mono text-sm text-muted-foreground"
          : "text-sm text-muted-foreground"
      }
    >
      {value}
    </p>
  </div>
);

const MainSettingsForm = ({ localRoot }: { localRoot: string }) => {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const { settings } = useSettings();
  const driver = storageDriverNameFromSetting(settings?.storageDriver);
  const canonicalUrlLocked = Boolean(settings?.siteUrl);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      siteName: settings?.siteName || "",
      siteUrl: settings?.siteUrl || "",
      logoUrl: settings?.logoUrl || "",
      deployWebhookUrl: settings?.deployWebhookUrl || "",
      timezone: settings?.timezone || "Europe/Rome",
      mediaQuotaMb: String(settings?.mediaQuotaMb ?? MEDIA_QUOTA_DEFAULT_MB),
      publicOriginReserveMb: String(
        settings?.publicOriginReserveMb ?? PUBLIC_ORIGIN_RESERVE_DEFAULT_MB,
      ),
      historyRetentionDays: String(
        settings?.historyRetentionDays ?? DEFAULT_HISTORY_RETENTION_DAYS,
      ),
    },
  });

  const { isValid, isSubmitting } = form.formState;

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    try {
      setIsLoading(true);

      // `siteUrl` is the canonical URL the first run recorded. The domain is
      // managed by the Host, so the backoffice only reports it. An
      // Installation that still has none gets one write to record it.
      const { siteUrl, ...editableValues } = values;

      await axios.patch(`/api/settings`, {
        ...editableValues,
        ...(canonicalUrlLocked ? {} : { siteUrl }),
        mediaQuotaMb:
          parseMediaQuotaMb(values.mediaQuotaMb) ?? MEDIA_QUOTA_DEFAULT_MB,
        publicOriginReserveMb:
          parsePublicOriginReserveMb(values.publicOriginReserveMb) ??
          PUBLIC_ORIGIN_RESERVE_DEFAULT_MB,
        historyRetentionDays:
          parseHistoryRetentionDays(values.historyRetentionDays) ??
          DEFAULT_HISTORY_RETENTION_DAYS,
      });

      toast.success("Settings updated successfully");
    } catch {
      toast.error("Something went wrong");
    } finally {
      router.refresh();
      setIsLoading(false);
    }
  };
  return (
    <div className="p-4 w-full rounded-md flex flex-col gap-y-8">
      <div className="flex flex-col flex-1">
        <h3 className="text-lg font-bold space-y-0.5">General</h3>
        <p className="text-muted-foreground text-sm">
          Update your general settings. Set the site name; the canonical URL
          comes from the first run.
        </p>
      </div>
      <Separator />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          <FormField
            control={form.control}
            name="siteName"
            render={({ field }) => (
              <FormItem className="min-w-40 flex-auto">
                <FormLabel>Site Name</FormLabel>
                <FormControl>
                  <Input
                    disabled={isLoading || isSubmitting}
                    placeholder="Pictures Writers"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="siteUrl"
            render={({ field }) => (
              <FormItem className="min-w-40 flex-auto">
                <FormLabel>Canonical URL</FormLabel>
                <FormControl>
                  <Input
                    readOnly={canonicalUrlLocked}
                    aria-readonly={canonicalUrlLocked}
                    placeholder="https://example.com"
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  {canonicalUrlLocked
                    ? "Recorded once by the first run and read-only afterwards. The domain is managed by the Host."
                    : "Not recorded yet: enter the origin BETTER_AUTH_URL names. It is recorded once and becomes read-only."}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="logoUrl"
            render={({ field }) => (
              <FormItem className="min-w-40 flex-auto">
                <FormLabel>Logo Url</FormLabel>
                <FormControl>
                  <Input
                    disabled={isLoading || isSubmitting}
                    placeholder="https://dominio.com/logo.png"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="deployWebhookUrl"
            render={({ field }) => (
              <FormItem className="min-w-40 flex-auto">
                <FormLabel>Deploy Webhook Url</FormLabel>
                <FormControl>
                  <Input
                    disabled={isLoading || isSubmitting}
                    placeholder="https://api.webhook..."
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="timezone"
            render={({ field }) => (
              <FormItem className="min-w-40 flex-auto">
                <FormLabel>Time zone</FormLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={isLoading || isSubmitting}
                >
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="UTC" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {SITE_TIME_ZONES.map((zone) => (
                      <SelectItem key={zone} value={zone}>
                        {zone}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormDescription>
                  Automations schedule in this time zone (cron triggers and Wait
                  time-of-day).
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <Separator />
          <div className="flex flex-col gap-y-1">
            <h3 className="text-lg font-bold">History</h3>
            <p className="text-muted-foreground text-sm">
              Terminal scheduler and automation history is pruned by the
              in-process pump after the window below.
            </p>
          </div>
          <FormField
            control={form.control}
            name="historyRetentionDays"
            render={({ field }) => (
              <FormItem className="min-w-40 flex-auto">
                <FormLabel>Retention (days)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={1}
                    step={1}
                    disabled={isLoading || isSubmitting}
                    placeholder={String(DEFAULT_HISTORY_RETENTION_DAYS)}
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  Completed, failed and canceled runs and scheduled actions
                  older than this many days are deleted in bounded batches.
                  Default: {DEFAULT_HISTORY_RETENTION_DAYS} days.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <Separator />
          <div className="flex flex-col gap-y-1">
            <h3 className="text-lg font-bold">Storage</h3>
            <p className="text-muted-foreground text-sm">
              Where new files are written and how much space they may use. The
              driver is a fact of this Installation, not a setting: it is shown
              here and cannot be changed.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <StorageFact
              label="Active driver"
              value={STORAGE_DRIVER_LABELS[driver]}
            />
            <StorageFact label="Local root" value={localRoot} mono />
          </div>
          <FormField
            control={form.control}
            name="mediaQuotaMb"
            render={({ field }) => (
              <FormItem className="min-w-40 flex-auto">
                <FormLabel>Media quota (MB)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={1}
                    step={1}
                    disabled={isLoading || isSubmitting}
                    placeholder={String(MEDIA_QUOTA_DEFAULT_MB)}
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  Maximum total size of every stored file: originals plus
                  generated renditions, attachments, avatars and archived
                  media included. Uploads that would go past it are refused.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="publicOriginReserveMb"
            render={({ field }) => (
              <FormItem className="min-w-40 flex-auto">
                <FormLabel>Public upload reserve (MB)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    disabled={isLoading || isSubmitting}
                    placeholder={String(PUBLIC_ORIGIN_RESERVE_DEFAULT_MB)}
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  How much of the quota files uploaded by visitors may occupy.
                  Public uploads are refused past this reserve while your own
                  uploads keep working; zero refuses every public upload.
                  Default: {PUBLIC_ORIGIN_RESERVE_DEFAULT_MB} MB.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="rounded-md border p-4 text-sm">
            <p className="font-medium">Library check</p>
            <p className="mt-1 text-muted-foreground">
              Run <code className="font-mono">npm run media:audit</code> after
              any storage change: a restore, a re-home or a move of the local
              root. It is read-only and exits non-zero when a stored file no
              longer resolves.
            </p>
          </div>
          <div className="flex items-center gap-x-2 justify-start">
            <Button
              type="submit"
              disabled={!isValid || isSubmitting || isLoading}
            >
              Save
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
};

export default MainSettingsForm;
