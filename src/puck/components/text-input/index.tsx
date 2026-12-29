import "client-only";

/**
 * The panel text field is the dynamic-aware input; this alias keeps the
 * existing panel import path while the implementation lives beside its picker.
 */
export {
  DynamicTextInput as TextInput,
  type DynamicTextInputProps as TextInputProps,
} from "@/puck/fields/dynamic-values/dynamic-text-input";
