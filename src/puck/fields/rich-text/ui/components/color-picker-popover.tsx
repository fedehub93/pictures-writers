"use client";

import "client-only";

import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/core";
import { HighlighterIcon, PaletteIcon } from "lucide-react";

import { cn } from "@/shared/lib/utils";

import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";
import { Button } from "@/shared/ui/button";

import { PALETTE_COLORS, THEME_COLORS } from "@/puck/constants";

type ColorPickerProperty = "textColor" | "highlight";

type ColorPickerPopoverProps = {
  editor: Editor;
  /**
   * Portal host for the panel. The menu passes the body of the document that
   * owns it, so the panel opens inside Puck's canvas iframe instead of the
   * editor window.
   */
  container: HTMLElement | null;
  /**
   * Which inline colour property the panel reads, writes and clears.
   * Defaults to the text colour so existing callers keep working.
   */
  property?: ColorPickerProperty;
};

const PROPERTY_CONFIG = {
  textColor: {
    label: "Text color",
    Icon: PaletteIcon,
    read: (editor: Editor) => editor.getAttributes("textStyle").color,
    apply: (editor: Editor, color: string) =>
      editor.chain().focus().setColor(color).run(),
    reset: (editor: Editor) => editor.chain().focus().unsetColor().run(),
  },
  highlight: {
    label: "Highlight color",
    Icon: HighlighterIcon,
    read: (editor: Editor) => editor.getAttributes("highlight").color,
    apply: (editor: Editor, color: string) =>
      editor.chain().focus().setHighlight({ color }).run(),
    reset: (editor: Editor) => editor.chain().focus().unsetHighlight().run(),
  },
} as const;

export const ColorPickerPopover = ({
  editor,
  container,
  property = "textColor",
}: ColorPickerPopoverProps) => {
  const config = PROPERTY_CONFIG[property];

  // Tiptap attributes are not React state: mirror the active colour so the
  // panel can highlight the selected swatch.
  const [currentColor, setCurrentColor] = useState(() => config.read(editor));

  useEffect(() => {
    const handleUpdate = () => {
      setCurrentColor(config.read(editor));
    };

    // Tiptap emits 'transaction' for every change and 'selectionUpdate' when
    // the cursor moves.
    editor.on("transaction", handleUpdate);
    editor.on("selectionUpdate", handleUpdate);

    handleUpdate();

    return () => {
      editor.off("transaction", handleUpdate);
      editor.off("selectionUpdate", handleUpdate);
    };
  }, [config, editor]);

  const handleSetColor = (color: string) => {
    config.apply(editor, color);
  };
  const handleResetColor = () => {
    config.reset(editor);
  };

  const Icon = config.Icon;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          aria-label={config.label}
          title={config.label}
          className="flex items-center justify-center h-7 hover:bg-(--puck-color-grey-10) p-0 rounded transition-colors hover:text-(--puck-color-azure-04)"
          variant="ghost"
        >
          <Icon className="size-4" />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="w-56 p-3 space-y-4"
        container={container}
        // See LinkPickerPopover: the panel is portaled outside the toolbar, so
        // it carries the marker Puck reads to keep it mounted on blur.
        data-puck-rte-menu
      >
        {/* RIGA 1: Colori del Tema */}
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Tema</p>
          <div className="flex flex-wrap gap-2">
            {THEME_COLORS.map((color) => (
              <Button
                key={color.value}
                type="button"
                aria-label={color.label}
                title={color.label}
                aria-pressed={currentColor === color.value}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => handleSetColor(color.value)}
                className={cn(
                  `size-6 p-0  rounded-full cursor-pointer transition-transform hover:scale-110 border border-secondary`,
                  currentColor === color.value &&
                    `ring-2 ring-primary ring-offset-1`,
                )}
                style={{ backgroundColor: color.bgPreview }}
              />
            ))}
          </div>
        </div>

        {/* RIGA 2: Palette Colori e Custom */}
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Palette</p>
          <div className="flex flex-wrap gap-2">
            {PALETTE_COLORS.map((color) => (
              <Button
                key={color}
                type="button"
                aria-label={color}
                title={color}
                aria-pressed={currentColor === color}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => handleSetColor(color)}
                className={cn(
                  `size-6 p-0  rounded-full cursor-pointer transition-transform hover:scale-110 border border-secondary`,
                  currentColor === color && `ring-2 ring-primary ring-offset-1`,
                )}
                style={{ backgroundColor: color }}
              />
            ))}

            {/* Color picker nativo per colori personalizzati */}
            <div
              className="relative size-6 rounded-full overflow-hidden border border-secondary cursor-pointer"
              title="Custom color"
            >
              <input
                type="color"
                aria-label="Custom color"
                value={currentColor?.startsWith("#") ? currentColor : "#000000"}
                onChange={(e) => handleSetColor(e.target.value)}
                className="absolute -top-2 -left-2 size-10 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* RIGA 3: Reset */}
        <div className="pt-2 border-t border-secondary">
          <Button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleResetColor}
            className="w-full py-1 text-xs text-center text-muted-foreground rounded transition-colors"
            variant="ghost"
          >
            Rimuovi colore
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
};
