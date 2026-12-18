"use client";
import "client-only";

import type { Field } from "@puckeditor/core";

import { createLinkField } from "@/puck/fields/link";

/**
 * The Container's whole-block link.
 *
 * It reuses the shared Smart link control without its label field: the
 * accessible name comes from the blocks inside the Container, so the author
 * only chooses the destination and whether it opens in a new tab. The Link
 * accordion is offered only while the HTML tag is `a` (`resolveFields` in the
 * block config).
 */
export const ContainerLinkField: Field = createLinkField({ showLabel: false });
