/** The builder's URL query parameter carrying the picked sample entity id. */
export const TEMPLATE_SAMPLE_PARAM = "sample";

/**
 * Parse the sample id out of the builder page's `searchParams`. The pick is
 * builder UI state only: it never enters the template document.
 */
export function parseTemplateSampleId(
  value: string | string[] | undefined,
): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Build the builder URL for one picked sample entity. */
export function buildTemplateSampleHref(
  pathname: string,
  sampleId: string,
): string {
  const params = new URLSearchParams();
  params.set(TEMPLATE_SAMPLE_PARAM, sampleId);
  return `${pathname}?${params.toString()}`;
}
