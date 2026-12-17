import { cn } from "@/shared/lib/utils";

import type { AnimationPresetDefinition } from "@/puck/utils/animation";

/**
 * The small live preview dot shared by the field summary and the selector
 * tiles. It carries the same closed-registry class as the real block, so the
 * preview can never drift from the published loop.
 */
export function AnimationPreviewDot({
  preset,
  className,
}: {
  preset?: AnimationPresetDefinition;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block shrink-0 rounded-full",
        preset ? "bg-primary" : "bg-muted-foreground",
        preset?.className,
        className ?? "size-2",
      )}
    />
  );
}
