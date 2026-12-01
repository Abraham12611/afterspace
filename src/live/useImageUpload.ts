import { useCallback } from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { IMAGE_MAX_EDGE, checkImage, fitWithin, UPLOAD_WHY } from "../lib/upload";

/**
 * Prepare and upload one image (letter photo, receipt): the type and size are
 * checked first, the picture is redrawn at most 1600 px on its long edge as a
 * jpeg, then it goes straight to Convex storage. The server checks the stored
 * file again before anything uses it (convex/letters.ts checkStoredImage).
 */
export async function prepareImage(file: File | Blob): Promise<Blob> {
  const check = checkImage(file);
  if (!check.ok) throw new Error(UPLOAD_WHY[check.why]);
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("couldn't read that picture");
  const { w, h } = fitWithin(bitmap.width, bitmap.height, IMAGE_MAX_EDGE);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("couldn't read that picture");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("couldn't read that picture");
  const again = checkImage(blob);
  if (!again.ok) throw new Error(UPLOAD_WHY[again.why]);
  return blob;
}

export function useImageUpload() {
  const generateUploadUrl = useMutation(api.photos.generateUploadUrl);
  return useCallback(
    async (file: File | Blob): Promise<Id<"_storage">> => {
      const blob = await prepareImage(file);
      const url = await generateUploadUrl({});
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
      if (!res.ok) throw new Error("the upload didn't go through");
      const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };
      return storageId;
    },
    [generateUploadUrl],
  );
}
