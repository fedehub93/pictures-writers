import { describe, expect, it } from "vitest";

import type { FormRootInstance } from "@/modules/forms/builder/types/core";
import { TextInputEnum } from "@/modules/forms/builder/types/properties";

import {
  defaultFreeDigitalDownloadFormContent,
  extractFreeDigitalDownloadFields,
  removeFreeDigitalDownloadSubmitButtons,
  resolveFreeDigitalDownloadFormContent,
} from "../free-download-form";

const SITE_NAME = "Acme";

describe("free download form content", () => {
  it("provides the minimum lead-magnet fields (email, privacy)", () => {
    const types = defaultFreeDigitalDownloadFormContent(
      SITE_NAME,
    ).children.map((node) => node.type);

    expect(types).toEqual(["TextField", "CheckboxField"]);

    const [email, privacy] = defaultFreeDigitalDownloadFormContent(SITE_NAME)
      .children;

    expect(email).toMatchObject({
      type: "TextField",
      properties: {
        name: "email",
        inputType: TextInputEnum.Email,
        validation: { required: true },
      },
    });
    expect(privacy).toMatchObject({
      type: "CheckboxField",
      properties: {
        name: "privacyConsent",
        validation: { required: true },
      },
    });
  });

  it("falls back to the default content when a legacy form has none", () => {
    expect(resolveFreeDigitalDownloadFormContent(null, SITE_NAME)).toEqual(
      defaultFreeDigitalDownloadFormContent(SITE_NAME),
    );
    expect(
      resolveFreeDigitalDownloadFormContent(
        { ...defaultFreeDigitalDownloadFormContent(SITE_NAME), children: [] },
        SITE_NAME,
      ),
    ).toEqual(defaultFreeDigitalDownloadFormContent(SITE_NAME));
  });

  it("names the Installation in the fallback consent line", () => {
    const withName = resolveFreeDigitalDownloadFormContent(null, SITE_NAME);
    const withoutName = resolveFreeDigitalDownloadFormContent(null, null);

    expect(JSON.stringify(withName)).toContain(` di ${SITE_NAME}.`);
    expect(JSON.stringify(withName)).not.toContain(" del sito.");
    expect(JSON.stringify(withoutName)).toContain(" del sito.");
    expect(JSON.stringify(withoutName)).not.toContain(` di ${SITE_NAME}.`);
  });

  it("keeps richer form content untouched when it already has the minimum fields", () => {
    const richContent: FormRootInstance = {
      ...defaultFreeDigitalDownloadFormContent(SITE_NAME),
      children: [
        {
          id: "custom-name",
          isContainer: false,
          type: "TextField",
          properties: {
            name: "nome",
            label: "Nome",
            helperText: "",
            placeholder: "",
            inputType: TextInputEnum.Text,
            validation: { required: false },
          },
        },
        ...defaultFreeDigitalDownloadFormContent(SITE_NAME).children,
      ],
    };

    expect(
      resolveFreeDigitalDownloadFormContent(richContent, SITE_NAME),
    ).toBe(richContent);
  });

  it("adds the minimum fields to richer content that omits one", () => {
    const content: FormRootInstance = {
      ...defaultFreeDigitalDownloadFormContent(SITE_NAME),
      children: [
        {
          id: "nome",
          isContainer: false,
          type: "TextField",
          properties: {
            name: "nome",
            label: "Nome",
            helperText: "",
            placeholder: "",
            inputType: TextInputEnum.Text,
            validation: { required: false },
          },
        },
        {
          id: "freelance",
          isContainer: false,
          type: "CheckboxField",
          properties: {
            name: "freelance",
            label: "Sono un freelance",
            helperText: "",
            validation: { required: false },
          },
        },
        {
          id: "submit",
          isContainer: false,
          type: "Button",
          properties: { label: "Invia" },
        },
      ],
    };

    const resolved = resolveFreeDigitalDownloadFormContent(content, SITE_NAME);

    expect(resolved.children.map((node) => node.id)).toEqual([
      "nome",
      "freelance",
      "submit",
      "free-download-email",
      "free-download-privacy",
    ]);
    expect(JSON.stringify(resolved)).toContain(` di ${SITE_NAME}.`);
  });
});

describe("removeFreeDigitalDownloadSubmitButtons", () => {
  it("removes submit buttons so the modal can render its own footer", () => {
    const content = {
      ...defaultFreeDigitalDownloadFormContent(SITE_NAME),
      children: [
        ...defaultFreeDigitalDownloadFormContent(SITE_NAME).children,
        {
          id: "nested",
          isContainer: true as const,
          type: "Grid" as const,
          properties: { label: "Grid", columns: 2 },
          children: [
            {
              id: "nested-button",
              isContainer: false as const,
              type: "Button" as const,
              properties: { label: "Invia" },
            },
          ],
        },
      ],
    } satisfies FormRootInstance;

    const stripped = removeFreeDigitalDownloadSubmitButtons(content);

    expect(
      JSON.stringify(stripped).includes('"type":"Button"'),
    ).toBe(false);
    expect(stripped.children.some((node) => node.type === "Grid")).toBe(true);
  });

  it("keeps content without buttons untouched", () => {
    const content = defaultFreeDigitalDownloadFormContent(SITE_NAME);

    expect(removeFreeDigitalDownloadSubmitButtons(content)).toBe(content);
  });
});

describe("extractFreeDigitalDownloadFields", () => {
  const content = defaultFreeDigitalDownloadFormContent(SITE_NAME);

  it("reads the values produced by the standard fields", () => {
    expect(
      extractFreeDigitalDownloadFields(
        { email: " reader@example.com ", privacyConsent: true },
        content,
      ),
    ).toEqual({ email: "reader@example.com", privacyConsent: true });
  });

  it("detects fields whose names were generated from custom labels", () => {
    const renamed: FormRootInstance = {
      ...content,
      children: [
        {
          id: "renamed-email",
          isContainer: false,
          type: "TextField",
          properties: {
            name: "la_tua_email",
            label: "La tua email",
            helperText: "",
            placeholder: "",
            inputType: TextInputEnum.Text,
            validation: { required: true },
          },
        },
        {
          id: "renamed-consent",
          isContainer: false,
          type: "CheckboxField",
          properties: {
            name: "accetto_i_termini",
            label: "Accetto i termini",
            helperText: "",
            validation: { required: true },
          },
        },
      ],
    };

    expect(
      extractFreeDigitalDownloadFields(
        { la_tua_email: "reader@example.com", accetto_i_termini: true },
        renamed,
      ),
    ).toEqual({ email: "reader@example.com", privacyConsent: true });
  });

  it("reports missing consent and email instead of throwing", () => {
    expect(extractFreeDigitalDownloadFields({}, content)).toEqual({
      email: "",
      privacyConsent: false,
    });
  });
});
