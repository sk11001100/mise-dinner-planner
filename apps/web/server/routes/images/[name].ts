// Serves the photos in /images at the project root. ChatGPT saves PNG files, so any of the
// usual extensions is accepted whatever extension the page asks for. HEAD requests are answered
// too, so pages can check that a photo exists before using it in a link preview.
import { createReadStream, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

const TYPES: Record<string, string> = { webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' }

export default defineEventHandler((event) => {
  if (event.method !== 'GET' && event.method !== 'HEAD') throw createError({ statusCode: 405 })
  const name = getRouterParam(event, 'name') ?? ''
  const base = name.replace(/\.(jpe?g|png|webp)$/i, '')
  if (!/^[a-z0-9-]{1,80}$/i.test(base)) throw createError({ statusCode: 404 })

  const dir = useRuntimeConfig(event).imagesDir as string
  for (const ext of Object.keys(TYPES)) {
    const file = join(dir, `${base}.${ext}`)
    if (!existsSync(file)) continue
    setResponseHeaders(event, {
      'content-type': TYPES[ext],
      'content-length': statSync(file).size,
      'cache-control': 'public, max-age=3600',
      'x-content-type-options': 'nosniff',
    })
    if (event.method === 'HEAD') return null
    return sendStream(event, createReadStream(file))
  }
  throw createError({ statusCode: 404, statusMessage: 'Image not found' })
})
