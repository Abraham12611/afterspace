/**
 * F9 space skins: four presets, no free-form CSS. A skin is a background, an accent and
 * optional glitter (src/styles/skins.css). Pure data: no React, no Convex, no clock.
 */

export type Skin = { id: string; name: string; background: string; accent: string; glitter: boolean };

export const SKINS: readonly Skin[] = [
  { id: "coven", name: "coven", background: "var(--color-paper)", accent: "var(--color-pumpkin)", glitter: false },
  { id: "crypt", name: "crypt", background: "color-mix(in srgb, var(--color-slime) 9%, var(--color-paper-deep))", accent: "var(--color-slime)", glitter: false },
  { id: "seance", name: "séance", background: "color-mix(in srgb, var(--color-candle) 10%, var(--color-paper-deep))", accent: "var(--color-candle)", glitter: true },
  { id: "moth", name: "hollow moth", background: "color-mix(in srgb, #9c7bff 14%, var(--color-paper-deep))", accent: "#9c7bff", glitter: true },
];

export const SKIN_IDS: readonly string[] = SKINS.map((s) => s.id);

export function isSkinId(id: unknown): id is string {
  return typeof id === "string" && SKIN_IDS.includes(id);
}

/** The skin for an id, or null (unset or unknown ids show the room's own wallpaper). */
export function skinOf(id: string | undefined | null): Skin | null {
  return SKINS.find((s) => s.id === id) ?? null;
}
