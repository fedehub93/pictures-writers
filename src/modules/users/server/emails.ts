import "server-only";

import { getCanonicalUrl } from "@/data/settings";
import { sendEmail } from "@/modules/mails/lib/mail";
import { db } from "@/shared/lib/db";

const escapeHtml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

/**
 * Better Auth builds the reset link from its module-load base URL. The
 * Installation's recorded canonical URL is the source of truth, so the link
 * takes that origin while keeping the path, query and fragment Better Auth
 * generated.
 */
const withCanonicalOrigin = (url: string, origin: string): string => {
  try {
    const parsed = new URL(url);
    return new URL(
      `${parsed.pathname}${parsed.search}${parsed.hash}`,
      origin,
    ).toString();
  } catch {
    return url;
  }
};

const getSender = async () => {
  const settings = await db.emailSetting.findFirst({
    select: { emailSender: true, emailResponse: true },
  });
  return settings;
};

export const sendInvitationEmail = async (email: string, token: string, roleName: string) => {
  const sender = await getSender();
  if (!sender?.emailSender) return false;
  const canonicalUrl = await getCanonicalUrl();
  if (!canonicalUrl) return false;
  const url = `${canonicalUrl}/invite/${encodeURIComponent(token)}/`;
  return sendEmail({
    to: email,
    from: sender.emailSender,
    replyTo: sender.emailResponse ?? undefined,
    subject: "You have been invited to the backoffice",
    type: "backoffice_invitation",
    html: `<p>You have been invited to join the backoffice as <strong>${escapeHtml(roleName)}</strong>.</p><p><a href="${url}">Activate your account</a>. This link expires in 72 hours.</p>`,
  });
};

export const sendPasswordResetEmail = async (email: string, url: string) => {
  const sender = await getSender();
  if (!sender?.emailSender) return false;
  const canonicalUrl = await getCanonicalUrl();
  const resetUrl = canonicalUrl ? withCanonicalOrigin(url, canonicalUrl) : url;
  return sendEmail({
    to: email,
    from: sender.emailSender,
    replyTo: sender.emailResponse ?? undefined,
    subject: "Reset your backoffice password",
    type: "backoffice_password_reset",
    html: `<p>A password reset was requested for this account.</p><p><a href="${resetUrl}">Choose a new password</a>.</p><p>If you did not request this, you can ignore this email.</p>`,
  });
};
