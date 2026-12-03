import { useSyncExternalStore } from "react";

/**
 * Whether the welcome pop-up is up (or about to be). DemoBanner owns it; the
 * orb hint waits on it so the two never stack. Also mirrored as the
 * `welcome-open` class on <body> for CSS.
 */
let open = false;
const listeners = new Set<() => void>();

export function setWelcomeOpen(next: boolean) {
  if (open === next) return;
  open = next;
  if (typeof document !== "undefined") document.body.classList.toggle("welcome-open", next);
  listeners.forEach((fn) => fn());
}

export function isWelcomeOpen() {
  return open;
}

export function useWelcomeOpen() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => open,
    () => false,
  );
}