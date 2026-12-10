// Recipe photos are stored as files next to the database and served under /api/uploads.
import { randomBytes } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { unlink, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { config } from '../config.js'

export const UPLOADS_URL = '/api/uploads/'

/** The real file type, read from the first bytes. The name and the declared type are not trusted. */
export function detectImageType(data: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (data.length < 12) return null
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'jpg'
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP') return 'webp'
  return null
}

/** Saves a photo under a random name and returns the URL the app stores for the recipe. */
export async function savePhoto(data: Buffer, ext: string): Promise<string> {
  mkdirSync(config.uploadsDir, { recursive: true })
  const name = `${randomBytes(12).toString('hex')}.${ext}`
  await writeFile(join(config.uploadsDir, name), data)
  return UPLOADS_URL + name
}

/** Removes a previously uploaded photo. Built-in photos (which live elsewhere) are left alone. */
export async function deletePhoto(image: string | null) {
  if (!image?.startsWith(UPLOADS_URL)) return
  // basename() keeps the path inside the uploads folder whatever the stored value is.
  await unlink(join(config.uploadsDir, basename(image))).catch(() => undefined)
}
