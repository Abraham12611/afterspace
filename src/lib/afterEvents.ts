import { useSyncExternalStore } from "react";

/**
 * How a card or the buddy list asks the page to open a sheet, without knowing
 * about the page: they fire a window event and `LettersLayer` (mounted once in
 * the live space) opens the composer or the receipt sheet. `useLayerActive`
 * lets a button hide itself where no layer is mounted (the mock labs).
 */

export const OPEN_LETTER = "afterspace:letter";
export const OPEN_RECEIPT = "afterspace:receipt";

/** Write a letter; `userId` pre-picks one member (the buddy list row). */
export function openLetterComposer(userId?: string) {
  window.dispatchEvent(new CustomEvent(OPEN_LETTER, { detail: { userId } }));
}

/** Scan a receipt; `widgetId` is the split card the line should land on. */
export function openReceiptCapture(widgetId?: string) {
  window.dispatchEvent(new CustomEvent(OPEN_RECEIPT, { detail: { widgetId } }));
}

let active = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** The layer calls this on mount; returns the unmount. */
export function markLayerActive(): () => void {
  active += 1;
  emit();
  return () => {
    active -= 1;
    emit();
  };
}

export function useLayerActive(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => active > 0,
    () => false,
  );
}
