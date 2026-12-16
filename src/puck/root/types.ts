import type { ReactNode } from "react";

import type { PuckStyles } from "@/puck/utils/style-tree";

export type RootProps = {
  children: ReactNode;
  styles?: PuckStyles;
};
