import { PHOTO_MAX_SIDE, PHOTO_TYPES } from '@mise/shared'

/**
 * Where a recipe or page image is served from. Built-in photos are a name ("dish-rice") looked up
 * in /images; uploaded photos are already a path ("/api/uploads/….webp").
 */
export function imageUrl(name: string): string {
  return name.startsWith('/') ? name : `/images/${name}.jpg`
}

/**
 * Shrinks a chosen photo in the browser before upload: at most PHOTO_MAX_SIDE pixels on the long
 * side, re-encoded as WebP (or JPEG where WebP encoding is not available). A 6 MB phone photo
 * becomes a few hundred kilobytes, and camera metadata such as GPS location is dropped.
 */
export async function preparePhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file: JPEG, PNG or WebP.')
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('This image could not be read. Try a JPEG or PNG.')
  }
  const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  const encode = (type: string, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
  // Browsers that cannot encode WebP fall back to PNG silently, so check what came out.
  let blob = await encode('image/webp', 0.85)
  if (!blob || blob.type !== 'image/webp') blob = await encode('image/jpeg', 0.86)
  if (!blob || !(PHOTO_TYPES as readonly string[]).includes(blob.type)) throw new Error('This image could not be prepared for upload.')
  return blob
}

/** What to do with a recipe's photo when the form is saved. */
export type PhotoChange = { kind: 'keep' } | { kind: 'remove' } | { kind: 'set'; blob: Blob }

/** Applies a photo change to a saved recipe and returns the recipe as the API now has it. */
export async function applyPhotoChange<T>(recipeId: string, change: PhotoChange): Promise<T | null> {
  const api = useApi()
  if (change.kind === 'set') {
    return api<T>(`/api/recipes/${recipeId}/photo`, { method: 'PUT', body: change.blob, headers: { 'content-type': change.blob.type } })
  }
  if (change.kind === 'remove') return api<T>(`/api/recipes/${recipeId}/photo`, { method: 'DELETE' })
  return null
}
