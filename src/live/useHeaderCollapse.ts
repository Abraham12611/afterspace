import { useCallback, useEffect, useRef, useState } from "react";
import { onScroll, onToggle, type HeaderFold } from "../lib/headerCollapse";

const KEY = "afterspace:header-folded";

function readSaved(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * The space header's fold state. It folds as the board scrolls down and opens again at the top; the chevron
 * flips it by hand (and a hand-folded header is remembered on this device).
 * Listens to every scroll in the page (capture), since the board's scroller differs on phone and desktop.
 */
export function useHeaderCollapse(): [boolean, (collapsed: boolean) => void] {
  const [state, setState] = useState<HeaderFold>(() => ({ collapsed: readSaved(), auto: false }));
  const tops = useRef(new WeakMap<EventTarget, number>());

  useEffect(() => {
    const handle = (event: Event) => {
      const target = event.target;
      if (!target) return;
      const el = target === document ? document.scrollingElement : (target as Element);
      if (!(el instanceof Element)) return;
      // only the board scrolls the header away, not a card's list or a sheet
      if (el !== document.scrollingElement && !el.matches(".space-scroll, .phone-board, main, .paper-bg")) return;
      const top = el.scrollTop;
      // a scroller we haven't seen yet started at the top, so one big jump still folds the header
      const prev = tops.current.get(el) ?? 0;
      tops.current.set(el, top);
      setState((s) => onScroll(s, prev, top));
    };
    document.addEventListener("scroll", handle, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", handle, { capture: true });
  }, []);

  const set = useCallback((collapsed: boolean) => {
    setState((s) => {
      const next = s.collapsed === collapsed ? s : onToggle(s);
      try {
        window.localStorage.setItem(KEY, next.collapsed ? "1" : "0");
      } catch {
        /* private mode: just don't remember */
      }
      return next;
    });
  }, []);

  return [state.collapsed, set];
}
