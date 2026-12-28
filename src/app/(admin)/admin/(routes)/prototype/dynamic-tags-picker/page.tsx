import { requireAdminAuth } from "@/shared/lib/auth-utils";

import { DynamicTagsPickerPrototype } from "@/puck/prototype/dynamic-tags-picker/shell";

/**
 * PROTOTYPE — throwaway, branch `prototype/dynamic-tags-picker`, never merged.
 * Three variants of the typed dynamic-values picker, switched via `?variant=`.
 */
export default async function DynamicTagsPickerPrototypePage({
  searchParams,
}: {
  searchParams: Promise<{ variant?: string }>;
}) {
  await requireAdminAuth();
  const { variant } = await searchParams;

  return <DynamicTagsPickerPrototype initialVariant={variant} />;
}
