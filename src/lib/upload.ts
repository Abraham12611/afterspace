/** Image upload rules shared by the letter photo and the receipt (F6, F7): pure. */

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_MAX_EDGE = 1600;

export type UploadCheck = { ok: true } | { ok: false; why: "type" | "size" | "empty" };

export function checkImage(file: { type: string; size: number }): UploadCheck {
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) return { ok: false, why: "type" };
  if (!(file.size > 0)) return { ok: false, why: "empty" };
  if (file.size > IMAGE_MAX_BYTES) return { ok: false, why: "size" };
  return { ok: true };
}

export const UPLOAD_WHY: Record<"type" | "size" | "empty", string> = {
  type: "that isn't a jpg, png or webp",
  size: "that photo is over 5 mb",
  empty: "that file is empty",
};

/** The size that fits within `max` on its longest edge, never upscaled, aspect kept, whole pixels >= 1. */
export function fitWithin(width: number, height: number, max = IMAGE_MAX_EDGE): { w: number; h: number } {
  if (!(width > 0) || !(height > 0)) return { w: 1, h: 1 };
  const k = Math.min(1, max / Math.max(width, height));
  return { w: Math.max(1, Math.round(width * k)), h: Math.max(1, Math.round(height * k)) };
}
