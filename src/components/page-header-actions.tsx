"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

const PAGE_HEADER_ACTIONS_ID = "cms-page-header-workspace-actions";

export function PageHeaderActionsTarget() {
  return (
    <div
      className="cms-page-header-workspace-actions"
      id={PAGE_HEADER_ACTIONS_ID}
    />
  );
}

export function PageHeaderActionsPortal({ children }: { children: ReactNode }) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const target = mounted
    ? document.getElementById(PAGE_HEADER_ACTIONS_ID)
    : null;

  return target ? createPortal(children, target) : null;
}
