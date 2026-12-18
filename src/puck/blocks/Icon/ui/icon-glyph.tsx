"use client";

import { forwardRef, useEffect, useState } from "react";

import {
  Icon as LucideIconBase,
  type LucideIconData,
  type LucideProps,
} from "lucide-react";
import { dynamicIconImports, type IconName } from "lucide-react/dynamic";

interface IconGlyphProps extends Omit<LucideProps, "ref"> {
  name: IconName;
}

/**
 * Icon-block glyph with a synchronous `<svg>` root.
 *
 * Lucide's `DynamicIcon` renders `null` until its glyph chunk resolves, but
 * Puck captures the editor portal container from the block root once on mount.
 * Returning a real `<svg>` shell from the first render keeps that root present
 * for Puck, then the same element receives the glyph nodes when loaded.
 */
export const IconGlyph = forwardRef<SVGSVGElement, IconGlyphProps>(
  ({ name, ...props }, ref) => {
    const [loaded, setLoaded] = useState<{
      name: IconName;
      data: LucideIconData;
    }>();

    useEffect(() => {
      let ignore = false;
      const loader = dynamicIconImports[name];

      if (!loader) return;

      loader()
        .then((module) => {
          if (!ignore) {
            setLoaded({ name, data: module.__iconData });
          }
        })
        .catch((error) => {
          console.error(error);
        });

      return () => {
        ignore = true;
      };
    }, [name]);

    return (
      <LucideIconBase
        ref={ref}
        {...props}
        icon={loaded?.name === name ? loaded.data : { name, node: [] }}
      />
    );
  },
);

IconGlyph.displayName = "IconGlyph";
