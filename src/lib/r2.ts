import { env } from "cloudflare:workers";

export type CardPhotoSide = "front" | "back";

export function buildCardPhotoKey(
  userId: string,
  cardId: string,
  side: CardPhotoSide,
  ext: string
): string {
  const cleanExt = ext.replace(/^\./, "").toLowerCase();
  return `users/${userId}/cards/${cardId}/${side}.${cleanExt}`;
}

export async function putCardPhoto(
  key: string,
  body: ReadableStream | ArrayBuffer | ArrayBufferView | string | Blob,
  contentType: string
): Promise<R2Object> {
  return env.CARD_PHOTOS.put(key, body, {
    httpMetadata: { contentType },
  });
}

export async function getCardPhoto(key: string): Promise<R2ObjectBody | null> {
  return env.CARD_PHOTOS.get(key);
}

export async function deleteCardPhoto(key: string): Promise<void> {
  await env.CARD_PHOTOS.delete(key);
}
