import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/shared/lib/db";
import { getSettings } from "@/data/settings";

const mail = vi.hoisted(() => ({
  sendEmail: vi.fn(async (_email: { html?: string }) => true),
}));

vi.mock("@/modules/mails/lib/mail", () => ({
  sendEmail: mail.sendEmail,
}));

import { sendInvitationEmail, sendPasswordResetEmail } from "../emails";

let settingsId: string;
let originalSiteUrl: string | null;

function lastEmailHtml(): string {
  const call = mail.sendEmail.mock.calls.at(-1);
  const email = call?.[0] as { html?: string } | undefined;
  return email?.html ?? "";
}

describe("backoffice email links", () => {
  beforeAll(async () => {
    const settings = await getSettings();
    settingsId = settings.id;
    originalSiteUrl = settings.siteUrl;
  });

  beforeEach(async () => {
    mail.sendEmail.mockClear();
    await db.emailSetting.deleteMany({});
    await db.emailSetting.create({
      data: { emailSender: "sender@example.com" },
    });
    await db.settings.update({
      where: { id: settingsId },
      data: { siteUrl: "https://canonical.test/" },
    });
  });

  afterAll(async () => {
    await db.emailSetting.deleteMany({});
    await db.settings.update({
      where: { id: settingsId },
      data: { siteUrl: originalSiteUrl },
    });
  });

  it("builds the invitation link from the recorded canonical URL", async () => {
    await sendInvitationEmail("new@example.com", "token-123", "Admin");

    expect(lastEmailHtml()).toContain(
      'href="https://canonical.test/invite/token-123/"',
    );
  });

  it("emits each domain's own absolute URL from the same build", async () => {
    await db.settings.update({
      where: { id: settingsId },
      data: { siteUrl: "https://first.test" },
    });
    await sendInvitationEmail("first@example.com", "first-token", "Admin");
    const first = lastEmailHtml();

    await db.settings.update({
      where: { id: settingsId },
      data: { siteUrl: "https://second.test" },
    });
    await sendInvitationEmail("second@example.com", "second-token", "Admin");
    const second = lastEmailHtml();

    expect(first).toContain('href="https://first.test/invite/first-token/"');
    expect(first).not.toContain("second.test");
    expect(second).toContain('href="https://second.test/invite/second-token/"');
    expect(second).not.toContain("first.test");
  });

  it("rewrites the password-reset origin to the recorded canonical URL", async () => {
    await sendPasswordResetEmail(
      "reader@example.com",
      "http://localhost:3000/reset-password?token=abc",
    );

    expect(lastEmailHtml()).toContain(
      'href="https://canonical.test/reset-password?token=abc"',
    );
  });
});
