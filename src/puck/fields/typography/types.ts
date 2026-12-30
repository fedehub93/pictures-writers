export type AlignType = "left" | "center" | "right" | "justify";

export type TextTransform = "uppercase" | "lowercase" | "capitalize";

export function isTextTransform(value: unknown): value is TextTransform {
  return (
    value === "uppercase" || value === "lowercase" || value === "capitalize"
  );
}
