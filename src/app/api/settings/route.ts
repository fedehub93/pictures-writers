import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import { authAdmin } from "@/lib/auth-service";
import { SettingsScripts } from "@/types";
import { revalidateContent } from "@/shared/lib/revalidate-content";
import {
  MEDIA_QUOTA_DEFAULT_MB,
  PUBLIC_ORIGIN_RESERVE_DEFAULT_MB,
  parseMediaQuotaMb,
  parsePublicOriginReserveMb,
} from "@/modules/media/lib/quota";
import { parseStorageDriver } from "@/modules/media/lib/storage-driver";
import { parseHistoryRetentionDays, MAX_HISTORY_RETENTION_DAYS } from "@/modules/scheduler/lib/retention-policy";
import { normalizeOrigin } from "@/shared/lib/origin";
import { validateRobotsConfigInput } from "@/shared/lib/robots";
import {
  ORGANIZATION_ADDRESS_MAX_LENGTH,
  ORGANIZATION_FOUNDER_MAX_LENGTH,
  ORGANIZATION_FOUNDING_DATE_MAX_LENGTH,
  ORGANIZATION_NAME_MAX_LENGTH,
  parseContactEmailInput,
  parseCountryInput,
  parseLocaleInput,
  parseLogoUrlInput,
  parseOptionalTextInput,
} from "@/shared/lib/site-identity";

export async function PATCH(req: Request) {
  try {
    const user = await authAdmin();
    const values = await req.json();

    if (!user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const data: Record<string, unknown> = { ...values };

    if (values.siteUrl !== undefined) {
      const current = await db.settings.findFirst({
        select: { siteUrl: true },
      });

      // Once recorded, the canonical URL is read-only: the domain is managed
      // by the Host. An Installation that still has none (created before the
      // first run existed, or with an administrator but no URL) gets the one
      // completion path: record the origin BETTER_AUTH_URL already names.
      if (current?.siteUrl) {
        return NextResponse.json(
          {
            error:
              "The canonical URL is recorded once by the first run and cannot be changed here: the domain is managed by the Host.",
          },
          { status: 400 },
        );
      }

      const recordedOrigin = normalizeOrigin(values.siteUrl);
      const expectedOrigin = normalizeOrigin(process.env.BETTER_AUTH_URL);

      if (!recordedOrigin || recordedOrigin !== expectedOrigin) {
        return NextResponse.json(
          {
            error:
              "The canonical URL must be the origin in BETTER_AUTH_URL, with no path.",
          },
          { status: 400 },
        );
      }

      data.siteUrl = recordedOrigin;
    }

    if (values.mediaQuotaMb !== undefined) {
      const quotaMb = parseMediaQuotaMb(values.mediaQuotaMb);

      if (quotaMb === null) {
        return NextResponse.json(
          {
            error:
              "The media quota must be a whole number of megabytes, at least 1.",
          },
          { status: 400 },
        );
      }

      data.mediaQuotaMb = quotaMb;
    }

    if (values.publicOriginReserveMb !== undefined) {
      const reserveMb = parsePublicOriginReserveMb(
        values.publicOriginReserveMb,
      );

      if (reserveMb === null) {
        return NextResponse.json(
          {
            error:
              "The public-origin reserve must be a whole number of megabytes, zero or more.",
          },
          { status: 400 },
        );
      }

      data.publicOriginReserveMb = reserveMb;
    }

    if (values.storageDriver !== undefined) {
      const storageDriver = parseStorageDriver(values.storageDriver);

      if (storageDriver === null) {
        return NextResponse.json(
          { error: 'The storage driver must be "local".' },
          { status: 400 },
        );
      }

      data.storageDriver = storageDriver;
    }

    if (values.historyRetentionDays !== undefined) {
      const retentionDays = parseHistoryRetentionDays(
        values.historyRetentionDays,
      );

      if (retentionDays === null) {
        return NextResponse.json(
          {
            error: `History retention must be a whole number of days between 1 and ${MAX_HISTORY_RETENTION_DAYS}.`,
          },
          { status: 400 },
        );
      }

      data.historyRetentionDays = retentionDays;
    }

    const identityFields = [
      ["contactEmail", parseContactEmailInput],
      ["locale", parseLocaleInput],
      ["defaultCountry", parseCountryInput],
    ] as const;

    for (const [field, parse] of identityFields) {
      if (values[field] === undefined) continue;

      const parsed = parse(values[field]);

      if (!parsed.ok) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }

      data[field] = parsed.value;
    }

    const textIdentityFields = [
      [
        "organizationName",
        "The organisation name",
        ORGANIZATION_NAME_MAX_LENGTH,
      ],
      ["organizationFounder", "The founder", ORGANIZATION_FOUNDER_MAX_LENGTH],
      [
        "organizationFoundingDate",
        "The founding date",
        ORGANIZATION_FOUNDING_DATE_MAX_LENGTH,
      ],
      ["organizationAddress", "The address", ORGANIZATION_ADDRESS_MAX_LENGTH],
    ] as const;

    for (const [field, label, maxLength] of textIdentityFields) {
      if (values[field] === undefined) continue;

      const parsed = parseOptionalTextInput(values[field], label, maxLength);

      if (!parsed.ok) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }

      data[field] = parsed.value;
    }

    if (values.logoUrl !== undefined) {
      const logoUrl = parseLogoUrlInput(values.logoUrl);

      if (!logoUrl.ok) {
        return NextResponse.json({ error: logoUrl.error }, { status: 400 });
      }

      data.logoUrl = logoUrl.value;
    }

    if (Array.isArray(values.scripts)) {
      data.scripts = values.scripts.map((v: SettingsScripts) => ({
        ...v,
        content: v.content?.trim(),
      }));
    }

    if (values.robots !== undefined) {
      const robots = validateRobotsConfigInput(values.robots);

      if (!robots.ok) {
        return NextResponse.json({ error: robots.error }, { status: 400 });
      }

      data.robots = robots.config;
    }

    const current = await db.settings.findFirst({
      select: { mediaQuotaMb: true, publicOriginReserveMb: true },
    });
    const quotaMb =
      typeof data.mediaQuotaMb === "number"
        ? data.mediaQuotaMb
        : (current?.mediaQuotaMb ?? MEDIA_QUOTA_DEFAULT_MB);
    const reserveMb =
      typeof data.publicOriginReserveMb === "number"
        ? data.publicOriginReserveMb
        : (current?.publicOriginReserveMb ?? PUBLIC_ORIGIN_RESERVE_DEFAULT_MB);

    if (reserveMb > quotaMb) {
      return NextResponse.json(
        {
          error:
            "The public-origin reserve must not exceed the storage quota: it is a share held inside the quota.",
        },
        { status: 400 },
      );
    }

    const updatedSettings = await db.settings.updateMany({
      data,
    });

    revalidateContent("settings");

    return NextResponse.json(updatedSettings);
  } catch (error) {
    console.log("[SETTINGS_PATCH]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
