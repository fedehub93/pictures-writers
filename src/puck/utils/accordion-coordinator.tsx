"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type AccordionCoordinatorValue = {
  isOpen: (fieldId: string, defaultOpen: boolean) => boolean;
  setOpen: (fieldId: string, open: boolean) => void;
};

/**
 * The right-hand properties panel keeps one accordion open at a time across
 * every field, not only the style groups. Each accordion field asks this
 * coordinator whether it is open; before the first interaction each field
 * keeps its own `defaultOpen` value, then the first toggle activates the single
 * open slot. Changing the selected block/root remounts or resets the
 * coordinator (`panelKey`) so defaults apply again.
 */
const AccordionCoordinatorContext =
  createContext<AccordionCoordinatorValue | null>(null);

type CoordinatorState = {
  panelKey?: string;
  active: boolean;
  openId: string | null;
};

export function AccordionCoordinator({
  panelKey,
  children,
}: {
  panelKey?: string;
  children: ReactNode;
}) {
  const [state, setState] = useState<CoordinatorState>({
    panelKey,
    active: false,
    openId: null,
  });

  const current: CoordinatorState =
    state.panelKey === panelKey
      ? state
      : { panelKey, active: false, openId: null };

  if (state.panelKey !== panelKey) {
    setState(current);
  }

  const value = useMemo<AccordionCoordinatorValue>(
    () => ({
      isOpen: (fieldId, defaultOpen) =>
        current.active ? current.openId === fieldId : defaultOpen,
      setOpen: (fieldId, open) =>
        setState(
          open
            ? { panelKey, active: true, openId: fieldId }
            : { panelKey, active: true, openId: null },
        ),
    }),
    [current.active, current.openId, panelKey],
  );

  return (
    <AccordionCoordinatorContext.Provider value={value}>
      {children}
    </AccordionCoordinatorContext.Provider>
  );
}

export function useAccordionCoordinator() {
  return useContext(AccordionCoordinatorContext);
}
