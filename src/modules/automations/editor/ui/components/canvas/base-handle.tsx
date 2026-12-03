import type { ComponentProps } from "react";
import { Handle, type HandleProps } from "@xyflow/react";

import { cn } from "@/shared/lib/utils";

export type BaseHandleProps = HandleProps;

export function BaseHandle({
  className,
  children,
  ...props
}: ComponentProps<typeof Handle>) {
  return (
    <Handle
      {...props}
      className={cn(
        // React Flow 13 moved its stylesheet into `@layer xyflow` (see
        // `src/app/(admin)/admin.css`), so these utilities now beat the
        // library's `.react-flow__handle` defaults. Before 13 that rule was
        // unlayered and won instead: 6px, #1a192b background, white border.
        // Keep that look explicit so a library default change cannot restyle
        // the canvas. The size stays an arbitrary value because `--spacing` is
        // 0.23rem here, which makes `size-1.5` 5.5px rather than 6px.
        "size-[6px] rounded-full border border-white bg-[#1a192b] transition",
        className,
      )}
    >
      {children}
    </Handle>
  );
}
