import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { db } from "@/shared/lib/db";

import { getEmailsSentToday, getTodayEmailsAvailable } from "../mail";

async function resetTables() {
  await db.emailSendLog.deleteMany({});
  await db.emailSetting.deleteMany({});
  await db.emailAccount.deleteMany({});
}

async function seedConversationWithMessages(
  directions: ("INBOUND" | "OUTBOUND")[],
  overrides: {
    toAddresses?: string[];
    ccAddresses?: string[];
    bccAddresses?: string[];
  } = {},
) {
  const account = await db.emailAccount.create({
    data: {
      name: "Support",
      email: `support-${randomUUID()}@example.com`,
    },
  });
  const conversation = await db.conversation.create({
    data: {
      emailAccountId: account.id,
      contactEmail: `contact-${randomUUID()}@example.com`,
    },
  });

  for (const direction of directions) {
    await db.emailMessage.create({
      data: {
        conversationId: conversation.id,
        direction,
        status: direction === "OUTBOUND" ? "SENT" : "RECEIVED",
        fromAddress: "contact@example.com",
        toAddresses: overrides.toAddresses ?? [account.email],
        ccAddresses: overrides.ccAddresses ?? [],
        bccAddresses: overrides.bccAddresses ?? [],
        sentAt: new Date(),
      },
    });
  }

  return conversation;
}

describe("transactional email quota", () => {
  beforeEach(resetTables);
  afterEach(resetTables);

  it("counts transactional send logs recorded today", async () => {
    await db.emailSendLog.create({
      data: {
        to: "reader@example.com",
        from: "sender@example.com",
        subject: "Order confirmed",
        type: "order_confirmation",
      },
    });
    await db.emailSendLog.create({
      data: {
        to: "another@example.com",
        from: "sender@example.com",
        subject: "Order confirmed",
        type: "order_confirmation",
      },
    });

    expect(await getEmailsSentToday()).toBe(2);
  });

  it("counts outbound one-to-one messages but not inbound ones", async () => {
    await seedConversationWithMessages(["INBOUND", "OUTBOUND", "OUTBOUND"]);

    expect(await getEmailsSentToday()).toBe(2);
  });

  it("counts every To, Cc and Bcc recipient of an outbound message", async () => {
    await seedConversationWithMessages(["OUTBOUND"], {
      toAddresses: ["first@example.com", "second@example.com"],
      ccAddresses: ["copy@example.com"],
      bccAddresses: ["hidden@example.com", "archived@example.com"],
    });

    expect(await getEmailsSentToday()).toBe(5);
  });

  it("adds multi-recipient messages and send logs together", async () => {
    await seedConversationWithMessages(["INBOUND", "OUTBOUND"], {
      toAddresses: ["first@example.com", "second@example.com"],
      ccAddresses: ["copy@example.com"],
    });
    await db.emailSendLog.create({
      data: {
        to: "reader@example.com",
        from: "sender@example.com",
        subject: "Order confirmed",
        type: "order_confirmation",
      },
    });

    expect(await getEmailsSentToday()).toBe(4);
  });

  it("does not count marketing broadcasts (SingleSends)", async () => {
    await db.emailSingleSend.create({
      data: { name: "Monthly newsletter", subject: "News", bodyHtml: "<p>Hi</p>" },
    });

    expect(await getEmailsSentToday()).toBe(0);
  });

  it("reports the remaining quota as the limit minus today's sends", async () => {
    await db.emailSetting.create({ data: { maxEmailsPerDay: 5 } });
    await seedConversationWithMessages(["OUTBOUND", "OUTBOUND"]);

    expect(await getTodayEmailsAvailable()).toBe(3);
  });

  it("subtracts every recipient of multi-recipient outbound messages", async () => {
    await db.emailSetting.create({ data: { maxEmailsPerDay: 10 } });
    await seedConversationWithMessages(["OUTBOUND"], {
      toAddresses: ["first@example.com", "second@example.com"],
      ccAddresses: ["copy@example.com"],
      bccAddresses: ["hidden@example.com"],
    });

    expect(await getEmailsSentToday()).toBe(4);
    expect(await getTodayEmailsAvailable()).toBe(6);
  });

  it("treats an unset limit as unlimited", async () => {
    await db.emailSetting.create({ data: {} });
    await seedConversationWithMessages(["OUTBOUND"]);

    expect(await getTodayEmailsAvailable()).toBe(Number.POSITIVE_INFINITY);
  });
});
