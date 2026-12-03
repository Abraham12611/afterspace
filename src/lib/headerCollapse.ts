/**
 * When the space header folds away. Pure: no DOM, no clock.
 *
 * - Scrolling down past COLLAPSE_AFTER folds it ("auto").
 * - Back near the top, an auto-folded header opens again.
 * - A tap on the chevron always wins, and a header the person folded by hand stays folded at the top.
 */
export type HeaderFold = { collapsed: boolean; auto: boolean };

export const COLLAPSE_AFTER = 80; // px scrolled before the header may fold
export const EXPAND_NEAR_TOP = 12; // px from the top where an auto-folded header opens again
export const MIN_STEP = 6; // ignore jitter smaller than this

export function onScroll(state: HeaderFold, prevTop: number, top: number): HeaderFold {
  const down = top - prevTop;
  if (!state.collapsed && top > COLLAPSE_AFTER && down > MIN_STEP) return { collapsed: true, auto: true };
  if (state.collapsed && state.auto && top < EXPAND_NEAR_TOP) return { collapsed: false, auto: false };
  return state;
}

export function onToggle(state: HeaderFold): HeaderFold {
  return { collapsed: !state.collapsed, auto: false };
}
