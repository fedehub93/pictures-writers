import * as z from "zod";

import {
  MAX_RECIPIENTS_PER_FIELD,
  MAX_RECIPIENTS_TOTAL,
  recipientAddressSchema,
} from "@/modules/mails/conversations/lib/recipient-address";

export const conversationViewSchema = z.enum([
  "inbox",
  "starred",
  "archived",
  "trash",
]);

export type ConversationView = z.infer<typeof conversationViewSchema>;

export const conversationListSchema = z.object({
  emailAccountId: z
    .string()
    .min(1, { error: "An email account is required" }),
  /** Which mailbox view to query. Defaults to the inbox. */
  view: conversationViewSchema.optional(),
});

export type ConversationListInput = z.infer<typeof conversationListSchema>;

export const sentMessagesSchema = z.object({
  emailAccountId: z
    .string()
    .min(1, { error: "An email account is required" }),
});

export type SentMessagesInput = z.infer<typeof sentMessagesSchema>;

export const conversationGetOneSchema = z.object({
  id: z.string().min(1, { error: "Id is required" }),
});

export type ConversationGetOneInput = z.infer<
  typeof conversationGetOneSchema
>;

export const conversationAttachmentSchema = z.object({
  /** The stored file the application transport wrote. */
  storedFileId: z.string().uuid({ error: "A stored file is required" }),
  /** The original filename shown to the recipient. */
  filename: z.string().trim().min(1, { error: "A filename is required" }),
});

export const conversationSendSchema = z.object({
  conversationId: z
    .string()
    .min(1, { error: "A conversation is required" }),
  subject: z.string().trim().min(1).max(998).optional(),
  bodyHtml: z
    .string()
    .trim()
    .min(1, { error: "A message body is required" }),
  attachments: z.array(conversationAttachmentSchema).max(10).optional(),
});

const perFieldLimitMessage = `At most ${MAX_RECIPIENTS_PER_FIELD} recipients are allowed per field`;

export const conversationNewMessageSchema = z
  .object({
    emailAccountId: z
      .string()
      .min(1, { error: "An email account is required" }),
    to: z
      .array(recipientAddressSchema)
      .min(1, { error: "At least one recipient is required" })
      .max(MAX_RECIPIENTS_PER_FIELD, {
        error: perFieldLimitMessage,
      }),
    cc: z
      .array(recipientAddressSchema)
      .max(MAX_RECIPIENTS_PER_FIELD, { error: perFieldLimitMessage })
      .optional(),
    bcc: z
      .array(recipientAddressSchema)
      .max(MAX_RECIPIENTS_PER_FIELD, { error: perFieldLimitMessage })
      .optional(),
    subject: z
      .string()
      .trim()
      .min(1, { error: "A subject is required" })
      .max(998),
    bodyHtml: z
      .string()
      .trim()
      .min(1, { error: "A message body is required" }),
    attachments: z.array(conversationAttachmentSchema).max(10).optional(),
  })
  .superRefine((value, ctx) => {
    const fields = [
      { path: "to", addresses: value.to },
      { path: "cc", addresses: value.cc ?? [] },
      { path: "bcc", addresses: value.bcc ?? [] },
    ] as const;
    const all = fields.flatMap((field) => field.addresses);

    if (all.length > MAX_RECIPIENTS_TOTAL) {
      ctx.addIssue({
        code: "custom",
        path: ["to"],
        message: `At most ${MAX_RECIPIENTS_TOTAL} recipients are allowed`,
      });
    }

    const seen = new Set<string>();
    for (const field of fields) {
      for (const address of field.addresses) {
        if (seen.has(address)) {
          ctx.addIssue({
            code: "custom",
            path: [field.path],
            message: "Duplicate recipient address",
          });
          return;
        }
        seen.add(address);
      }
    }
  });

export type ConversationNewMessageInput = z.infer<
  typeof conversationNewMessageSchema
>;

export const conversationArchiveSchema = z.object({
  id: z.string().min(1, { error: "Id is required" }),
  archived: z.boolean(),
});

export const conversationStarSchema = z.object({
  id: z.string().min(1, { error: "Id is required" }),
  starred: z.boolean(),
});

export const conversationIdSchema = z.object({
  id: z.string().min(1, { error: "Id is required" }),
});
