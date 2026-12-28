"use client";

import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import axios from "axios";
import { useState } from "react";
import Image from "next/image";
import toast from "react-hot-toast";
import { ImagePlus, Trash2 } from "lucide-react";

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
import { Separator } from "@/shared/ui/separator";
import { Textarea } from "@/shared/ui/textarea";

import { useModal } from "@/app/(admin)/_hooks/use-modal-store";
import { useSettings } from "@/app/(admin)/admin/(routes)/settings/_components/providers/settings-provider";
import type { MediaCover } from "@/modules/media/lib/media-library";
import { stripMediaManifest } from "@/modules/media/lib/manifest";
import {
  ORGANIZATION_ADDRESS_MAX_LENGTH,
  ORGANIZATION_FOUNDER_MAX_LENGTH,
  ORGANIZATION_FOUNDING_DATE_MAX_LENGTH,
  ORGANIZATION_NAME_MAX_LENGTH,
  parseContactEmailInput,
  parseCountryInput,
  parseLocaleInput,
} from "@/shared/lib/site-identity";

const formSchema = z.object({
  contactEmail: z
    .string()
    .optional()
    .refine((value) => !value || parseContactEmailInput(value).ok, {
      error: "Enter a valid email address.",
    }),
  locale: z
    .string()
    .optional()
    .refine((value) => !value || parseLocaleInput(value).ok, {
      error: 'Enter a BCP 47 language tag such as "it-IT".',
    }),
  defaultCountry: z
    .string()
    .optional()
    .refine((value) => !value || parseCountryInput(value).ok, {
      error: 'Enter a two-letter country code such as "IT".',
    }),
  organizationName: z.string().max(ORGANIZATION_NAME_MAX_LENGTH, {
    error: `The organisation name must be ${ORGANIZATION_NAME_MAX_LENGTH} characters or fewer.`,
  }).optional(),
  organizationFounder: z.string().max(ORGANIZATION_FOUNDER_MAX_LENGTH, {
    error: `The founder must be ${ORGANIZATION_FOUNDER_MAX_LENGTH} characters or fewer.`,
  }).optional(),
  organizationFoundingDate: z.string().max(ORGANIZATION_FOUNDING_DATE_MAX_LENGTH, {
    error: `The founding date must be ${ORGANIZATION_FOUNDING_DATE_MAX_LENGTH} characters or fewer.`,
  }).optional(),
  organizationAddress: z.string().max(ORGANIZATION_ADDRESS_MAX_LENGTH, {
    error: `The address must be ${ORGANIZATION_ADDRESS_MAX_LENGTH} characters or fewer.`,
  }).optional(),
  logoUrl: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

const LogoField = ({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) => {
  const { onOpen } = useModal();

  const onSelect = (media: MediaCover) =>
    // The canonical address, without the rendition-manifest token: the logo is
    // consumed by plain <img> and by absolute OG/JSON-LD URLs, never by
    // next/image, and the token would bloat every stored and emitted address.
    onChange(stripMediaManifest(media.url));

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex h-24 w-48 items-center justify-center rounded-md border border-dashed bg-muted/30">
          {value ? (
            <Image
              src={value}
              alt="Installation logo"
              fill
              sizes="12rem"
              className="object-contain p-3"
            />
          ) : (
            <span className="text-sm text-muted-foreground">No logo</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() => onOpen("selectMedia", onSelect)}
          >
            <ImagePlus className="size-4" />
            {value ? "Change logo" : "Select logo"}
          </Button>
          {value ? (
            <Button
              type="button"
              variant="ghost"
              disabled={disabled}
              onClick={() => onChange("")}
            >
              <Trash2 className="size-4" />
              Remove
            </Button>
          ) : null}
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        Chosen from the media library and shown in the header, the social
        metadata and the organisation&apos;s structured data.
      </p>
    </div>
  );
};

const IdentityForm = () => {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const { settings } = useSettings();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      contactEmail: settings?.contactEmail || "",
      locale: settings?.locale || "",
      defaultCountry: settings?.defaultCountry || "",
      organizationName: settings?.organizationName || "",
      organizationFounder: settings?.organizationFounder || "",
      organizationFoundingDate: settings?.organizationFoundingDate || "",
      organizationAddress: settings?.organizationAddress || "",
      logoUrl: settings?.logoUrl || "",
    },
  });

  const { isValid, isSubmitting } = form.formState;

  const onSubmit = async (values: FormValues) => {
    try {
      setIsLoading(true);

      await axios.patch(`/api/settings`, {
        contactEmail: values.contactEmail ?? "",
        locale: values.locale ?? "",
        defaultCountry: values.defaultCountry ?? "",
        organizationName: values.organizationName ?? "",
        organizationFounder: values.organizationFounder ?? "",
        organizationFoundingDate: values.organizationFoundingDate ?? "",
        organizationAddress: values.organizationAddress ?? "",
        logoUrl: values.logoUrl ?? "",
      });

      toast.success("Identity updated successfully");
    } catch (error) {
      const serverError =
        axios.isAxiosError(error) &&
        typeof error.response?.data?.error === "string"
          ? error.response.data.error
          : null;

      toast.error(serverError ?? "Something went wrong");
    } finally {
      router.refresh();
      setIsLoading(false);
    }
  };

  return (
    <div className="p-4 w-full rounded-md flex flex-col gap-y-8">
      <div className="flex flex-col flex-1">
        <h3 className="text-lg font-bold space-y-0.5">Identity</h3>
        <p className="text-muted-foreground text-sm">
          The contact address, language, country and organisation data this
          Installation publishes.
        </p>
      </div>
      <Separator />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          <FormField
            control={form.control}
            name="contactEmail"
            render={({ field }) => (
              <FormItem className="min-w-40 flex-auto">
                <FormLabel>Contact email</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    disabled={isLoading || isSubmitting}
                    placeholder="support@example.com"
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  Shown on the public site, in the llms files and in the
                  organisation&apos;s structured data.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="grid gap-6 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="locale"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Locale</FormLabel>
                  <FormControl>
                    <Input
                      disabled={isLoading || isSubmitting}
                      placeholder="it-IT"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    A BCP 47 tag. It becomes the document language, the Open
                    Graph locale and the schema.org language.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="defaultCountry"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Default country</FormLabel>
                  <FormControl>
                    <Input
                      disabled={isLoading || isSubmitting}
                      placeholder="IT"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    A two-letter ISO 3166-1 code used in structured data.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <Separator />
          <div className="flex flex-col gap-y-1">
            <h3 className="text-lg font-bold">Organisation</h3>
            <p className="text-muted-foreground text-sm">
              The data search engines and AI assistants read about this
              Installation. Leave a field empty to omit it.
            </p>
          </div>
          <FormField
            control={form.control}
            name="organizationName"
            render={({ field }) => (
              <FormItem className="min-w-40 flex-auto">
                <FormLabel>Organisation name</FormLabel>
                <FormControl>
                  <Input
                    disabled={isLoading || isSubmitting}
                    placeholder={settings?.siteName || "Organisation name"}
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  Falls back to the site name when empty.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="organizationFounder"
            render={({ field }) => (
              <FormItem className="min-w-40 flex-auto">
                <FormLabel>Founder</FormLabel>
                <FormControl>
                  <Input
                    disabled={isLoading || isSubmitting}
                    placeholder="Full name"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="organizationFoundingDate"
            render={({ field }) => (
              <FormItem className="min-w-40 flex-auto">
                <FormLabel>Founding date</FormLabel>
                <FormControl>
                  <Input
                    disabled={isLoading || isSubmitting}
                    placeholder="2023"
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  A year or an ISO date, as schema.org accepts it.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="organizationAddress"
            render={({ field }) => (
              <FormItem className="min-w-40 flex-auto">
                <FormLabel>Address</FormLabel>
                <FormControl>
                  <Textarea
                    rows={2}
                    disabled={isLoading || isSubmitting}
                    placeholder="Via Roma 1, 00100 Roma"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Separator />
          <FormField
            control={form.control}
            name="logoUrl"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Logo</FormLabel>
                <FormControl>
                  <LogoField
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    disabled={isLoading || isSubmitting}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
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

export default IdentityForm;
