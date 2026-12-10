// Makes a compressed WebP copy of every photo in /images (at most 1600 px on the long side).
// The originals are left untouched; the app serves the WebP copy when one exists.
//   npm run images
// It drives the Chrome (or Edge) already installed on the computer, so nothing else is downloaded.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const dir = fileURLToPath(new URL('../images/', import.meta.url))
const MAX_SIDE = 1600
const QUALITY = 0.82
const TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' }

const sources = readdirSync(dir).filter((f) => TYPES[extname(f).toLowerCase()])
const todo = sources.filter((f) => {
  const out = join(dir, f.replace(/\.[^.]+$/, '.webp'))
  try {
    return statSync(out).mtimeMs < statSync(join(dir, f)).mtimeMs
  } catch {
    return true
  }
})
if (!todo.length) {
  console.log('All photos already have up-to-date WebP copies.')
  process.exit(0)
}

let browser
for (const channel of ['chrome', 'msedge']) {
  try {
    browser = await chromium.launch({ channel, headless: true })
    break
  } catch {
    // try the next installed browser
  }
}
if (!browser) throw new Error('Chrome or Edge is needed to convert the photos.')
const page = await browser.newPage()

let before = 0
let after = 0
for (const file of todo) {
  const source = readFileSync(join(dir, file))
  const dataUrl = `data:${TYPES[extname(file).toLowerCase()]};base64,${source.toString('base64')}`
  const result = await page.evaluate(
    async ({ dataUrl, maxSide, quality }) => {
      const img = new Image()
      img.src = dataUrl
      await img.decode()
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.naturalWidth * scale)
      canvas.height = Math.round(img.naturalHeight * scale)
      const ctx = canvas.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      return { data: canvas.toDataURL('image/webp', quality), width: canvas.width, height: canvas.height }
    },
    { dataUrl, maxSide: MAX_SIDE, quality: QUALITY },
  )
  const webp = Buffer.from(result.data.split(',')[1], 'base64')
  writeFileSync(join(dir, file.replace(/\.[^.]+$/, '.webp')), webp)
  before += source.length
  after += webp.length
  console.log(`${file.padEnd(30)} ${(source.length / 1024).toFixed(0).padStart(6)} KB → ${(webp.length / 1024).toFixed(0).padStart(5)} KB  (${result.width}×${result.height})`)
}
await browser.close()
console.log(`\nTotal ${(before / 1048576).toFixed(1)} MB → ${(after / 1048576).toFixed(1)} MB`)
