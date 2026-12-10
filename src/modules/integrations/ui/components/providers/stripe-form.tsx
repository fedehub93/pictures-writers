"use client";

import "client-only";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";

import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { ResponsiveDialog } from "@/shared/components/responsive-dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/shared/ui/field";
import {
  isStripePublishableKey,
  stripeConfigSchema,
} from "@/modules/integrations/lib/providers/stripe-config";
import {
  isStripeSecretKey,
  isStripeWebhookSecret,
  STRIPE_SECRET_KEY_MESSAGE,
  STRIPE_WEBHOOK_SECRET_MESSAGE,
  stripeKeyModesMatch,
} from "@/modules/integrations/lib/providers/stripe-secrets";
import type { IntegrationProviderFormProps } from "@/modules/integrations/lib/providers/types";

const optionalSecret = (isValid: (value: string) => boolean, message: string) =>
  z
    .string()
    .trim()
    .refine((value) => value === "" || isValid(value), message);

const formSchema = z
  .object({
    publishableKey: z
      .string()
      .trim()
      .min(1, "Publishable key is required")
      .refine(
        isStripePublishableKey,
        "Publishable key must look like pk_test_… or pk_live_…",
      ),
    secretKey: optionalSecret(isStripeSecretKey, STRIPE_SECRET_KEY_MESSAGE),
    webhookSecret: optionalSecret(
      isStripeWebhookSecret,
      STRIPE_WEBHOOK_SECRET_MESSAGE,
    ),
  })
  .superRefine((values, context) => {
    if (!values.secretKey) return;

    if (
      stripeKeyModesMatch(values.publishableKey, values.secretKey) !== false
    ) {
      return;
    }

    context.addIssue({
      code: "custom",
      path: ["secretKey"],
      message:
        "The secret key must be in the same test or live mode as the publishable key.",
    });
  });

type StripeFormValues = z.input<typeof formSchema>;

const toFormValues = (config: Record<string, unknown>): StripeFormValues => ({
  publishableKey:
    typeof config.publishableKey === "string" ? config.publishableKey : "",
  secretKey: "",
  webhookSecret: "",
});

export const StripeIntegrationForm = ({
  open,
  onOpenChange,
  providerName,
  config,
  onSubmit,
  isPending,
}: IntegrationProviderFormProps) => {
  const form = useForm<StripeFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: toFormValues(config),
  });

  useEffect(() => {
    if (open) {
      form.reset(toFormValues(config));
    }
  }, [open, config, form]);

  return (
    <ResponsiveDialog
      title={`Configure ${providerName}`}
      description="Enter the publishable key and the two write-only secrets. Leave a secret empty to keep the stored value."
      open={open}
      onOpenChange={onOpenChange}
    >
      <form
        onSubmit={form.handleSubmit((values) =>
          onSubmit({
            config: {
              ...stripeConfigSchema.parse({
                publishableKey: values.publishableKey,
              }),
            },
            secrets: {
              secretKey: values.secretKey || undefined,
              webhookSecret: values.webhookSecret || undefined,
            },
          }),
        )}
        className="flex flex-col gap-6"
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="stripe-publishable-key">
              Publishable key
            </FieldLabel>
            <Input
              id="stripe-publishable-key"
              placeholder="pk_test_…"
              autoComplete="off"
              spellCheck={false}
              disabled={isPending}
              {...form.register("publishableKey")}
            />
            <FieldDescription>
              Found in Stripe under Developers → API keys. The live and test
              keys must belong to the same mode.
            </FieldDescription>
            <FieldError
              errors={
                form.formState.errors.publishableKey
                  ? [{ message: form.formState.errors.publishableKey.message }]
                  : undefined
              }
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="stripe-secret-key">Secret key</FieldLabel>
            <Input
              id="stripe-secret-key"
              type="password"
              placeholder="Leave empty to keep current"
              autoComplete="off"
              spellCheck={false}
              disabled={isPending}
              {...form.register("secretKey")}
            />
            <FieldDescription>
              Stored encrypted and never shown again. Rotating it is one save.
            </FieldDescription>
            <FieldError
              errors={
                form.formState.errors.secretKey
                  ? [{ message: form.formState.errors.secretKey.message }]
                  : undefined
              }
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="stripe-webhook-secret">
              Webhook secret
            </FieldLabel>
            <Input
              id="stripe-webhook-secret"
              type="password"
              placeholder="Leave empty to keep current"
              autoComplete="off"
              spellCheck={false}
              disabled={isPending}
              {...form.register("webhookSecret")}
            />
            <FieldDescription>
              The signing secret of the endpoint that receives
              checkout.session.completed events.
            </FieldDescription>
            <FieldError
              errors={
                form.formState.errors.webhookSecret
                  ? [{ message: form.formState.errors.webhookSecret.message }]
                  : undefined
              }
            />
          </Field>
        </FieldGroup>

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? "Saving..." : "Save"}
          </Button>
        </div>
      </form>
    </ResponsiveDialog>
  );
};
