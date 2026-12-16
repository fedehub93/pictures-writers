import "server-only";

import { db } from "@/shared/lib/db";
import { normalizeEmail } from "@/shared/lib/email";
import { htmlToPlainText } from "@/modules/mails/lib/html-to-text";
import type { EmailProviderAdapter } from "@/modules/mails/lib/types";

import {
  AttachmentResolutionError,
  resolveOutboundAttachments,
  type AttachmentInput,
} from "./attachments";
import { stampConversationActivity } from "./conversation-activity";
import {
  assertTransactionalQuota,
  outboundMessageCreateData,
  resolveProviderAdapter,
} from "./outbound";
import { resolveFrom } from "./sender";

export type NewMessageErrorCode =
  | "ACCOUNT_NOT_FOUND"
  | "QUOTA_EXCEEDED"
  | "PROVIDER_ERROR"
  | "ATTACHMENT_NOT_FOUND";

export class NewMessageError extends Error {
  constructor(
    message: string,
    public readonly code: NewMessageErrorCode,
  ) {
    super(message);
  }
}

export interface SendNewMessageInput {
  emailAccountId: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  bodyHtml: string;
  attachments?: AttachmentInput[];
  /** Injected adapter for testing; resolved from settings otherwise. */
  adapter?: EmailProviderAdapter;
}

export interface SendNewMessageResult {
  conversationId: string;
  messageId: string;
  providerId?: string;
}

function canonicalAddresses(addresses: string[]): string[] {
  return addresses.map(
    (address) => normalizeEmail(address) ?? address.trim().toLowerCase(),
  );
}

/**
 * Send a brand-new one-to-one message to one or more addresses: enforce the
 * transactional quota for every recipient, hand the message to the provider,
 * then record (or reuse) the `Conversation` for that account + Primary
 * recipient (the first To address) and persist the OUTBOUND `EmailMessage`.
 * A matching `EmailContact` is linked for the Primary recipient when it
 * exists, but one is never auto-created.
 */
export async function sendNewMessage(
  input: SendNewMessageInput,
): Promise<SendNewMessageResult> {
  const account = await db.emailAccount.findUnique({
    where: { id: input.emailAccountId },
  });

  if (!account) {
    throw new NewMessageError("Email account not found", "ACCOUNT_NOT_FOUND");
  }

  const to = canonicalAddresses(input.to);
  const cc = canonicalAddresses(input.cc ?? []);
  const bcc = canonicalAddresses(input.bcc ?? []);
  const totalRecipients = to.length + cc.length + bcc.length;

  await assertTransactionalQuota(
    (message) => new NewMessageError(message, "QUOTA_EXCEEDED"),
    totalRecipients,
  );

  const adapter =
    input.adapter ??
    (await resolveProviderAdapter(
      (message) => new NewMessageError(message, "PROVIDER_ERROR"),
    ));

  const from = resolveFrom(account);
  const recipient = to[0]!;
  const bodyText = htmlToPlainText(input.bodyHtml);

  let resolvedAttachments;
  try {
    resolvedAttachments = await resolveOutboundAttachments(input.attachments);
  } catch (error) {
    if (error instanceof AttachmentResolutionError) {
      throw new NewMessageError(error.message, "ATTACHMENT_NOT_FOUND");
    }
    throw error;
  }

  const result = await adapter.sendOneToOne({
    to,
    cc,
    bcc,
    from,
    subject: input.subject,
    html: input.bodyHtml,
    text: bodyText,
    replyTo: account.email,
    attachments: resolvedAttachments.provider,
  });

  if (!result.success) {
    throw new NewMessageError(result.error, "PROVIDER_ERROR");
  }

  const { conversationId, messageId } = await db.$transaction(
    async (transaction) => {
      // Transaction-bound copy of the shared Contact lookup: it must stay on
      // `transaction` so the Contact and Conversation see the same snapshot.
      // Keep the insensitive match and `createdAt` order in sync with
      // `getContactByEmail`.
      const contact = await transaction.emailContact.findFirst({
        where: { email: { equals: recipient, mode: "insensitive" } },
        orderBy: { createdAt: "asc" },
        select: { id: true, firstName: true, lastName: true },
      });

      // Grouping is by address, so an existing (non-deleted) conversation for
      // this account + recipient is reused rather than fragmented. New activity
      // unarchives it so the sent message lands in the inbox.
      const existing = await transaction.conversation.findFirst({
        where: {
          emailAccountId: account.id,
          contactEmail: { equals: recipient, mode: "insensitive" },
          deletedAt: null,
        },
        orderBy: { updatedAt: "desc" },
      });

      const contactName =
        existing?.contactName ??
        ([contact?.firstName, contact?.lastName].filter(Boolean).join(" ") ||
          null);

      const conversation =
        existing ??
        (await transaction.conversation.create({
          data: {
            emailAccountId: account.id,
            contactEmail: recipient,
            contactName,
            contactId: contact?.id ?? null,
          },
        }));

      const message = await transaction.emailMessage.create({
        data: outboundMessageCreateData({
          conversationId: conversation.id,
          subject: input.subject,
          bodyHtml: input.bodyHtml,
          bodyText,
          fromAddress: from,
          toAddresses: to,
          ccAddresses: cc,
          bccAddresses: bcc,
          externalId: result.externalId,
          attachments: resolvedAttachments.create,
          sentAt: new Date(),
        }),
      });

      await stampConversationActivity(transaction, {
        conversationId: conversation.id,
        at: message.sentAt ?? message.createdAt,
      });

      await transaction.conversation.update({
        where: { id: conversation.id },
        data: { archivedAt: null },
      });

      return { conversationId: conversation.id, messageId: message.id };
    },
  );

  return {
    conversationId,
    messageId,
    providerId: result.externalId,
  };
}
