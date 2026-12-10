// Renders the link-sharing card (apps/web/public/og-image.png, 1200 × 630) from HTML, using the
// app's own fonts and a real plan from the scheduler. Run it again after changing the design:
//   npm run og-image
// It drives the Chrome (or Edge) already installed on the computer, so nothing else is downloaded.
import { mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { DEFAULT_KITCHEN, planMeal, STARTER_RECIPES } from '@mise/shared'
import { chromium } from 'playwright-core'

const root = new URL('..', import.meta.url)
const out = fileURLToPath(new URL('apps/web/public/og-image.png', root))
// Fonts are embedded in the page: a page set from memory may not load local files.
const font = (path) => `data:font/woff2;base64,${readFileSync(new URL(`node_modules/${path}`, root)).toString('base64')}`

// The same roast dinner the home page shows.
const slugs = ['lemon-thyme-roast-chicken', 'crisp-rosemary-roast-potatoes', 'garlic-butter-green-beans', 'green-leaf-salad']
const names = ['Roast chicken', 'Roast potatoes', 'Green beans', 'Leaf salad']
const colors = ['#c2562f', '#5f7d5a', '#c98a2b', '#4f6d8a']
const dishes = slugs.map((slug) => ({ ...STARTER_RECIPES.find((r) => r.slug === slug), id: slug }))
const plan = planMeal(dishes, DEFAULT_KITCHEN)
const span = -plan.startsAt
const serve = 19 * 60 // 7:00 pm
const clock = (offset) => {
  const m = serve + offset
  const h = Math.floor(m / 60)
  return `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

const lanes = dishes
  .map((dish, i) => {
    const bars = plan.steps
      .filter((s) => s.dishId === dish.id)
      .map((s) => {
        const step = dish.steps[s.index]
        const left = ((s.start - plan.startsAt) / span) * 100
        const width = ((s.end - s.start) / span) * 100
        const passive = step.kind === 'passive'
        return `<span class="bar ${passive ? 'hatch' : ''}" style="left:${left}%;width:calc(${width}% - 2px);background:${passive ? `color-mix(in srgb, ${colors[i]} 42%, white)` : colors[i]}"></span>`
      })
      .join('')
    return `<div class="lane"><span class="name"><i style="background:${colors[i]}"></i>${names[i]}</span><div class="track">${bars}</div></div>`
  })
  .join('')

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: Display; src: url(${font('@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2')}); }
@font-face { font-family: Display; font-style: italic; src: url(${font('@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2')}); }
@font-face { font-family: Sans; font-weight: 100 900; src: url(${font('@fontsource-variable/geist/files/geist-latin-wght-normal.woff2')}); }
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; background: #faf8f4; color: #1c1b19; font-family: Sans; overflow: hidden; position: relative; }
.glow { position: absolute; right: -180px; top: -220px; width: 720px; height: 720px; border-radius: 50%; background: radial-gradient(circle, #f6e4da 0%, rgba(246,228,218,0) 70%); }
.brand { position: absolute; left: 72px; top: 64px; display: flex; align-items: center; gap: 14px; }
.mark { width: 44px; height: 44px; border-radius: 13px; background: #c2562f; display: grid; place-items: center; }
.word { font-family: Display; font-size: 40px; line-height: 1; }
h1 { position: absolute; left: 72px; top: 176px; width: 560px; font-family: Display; font-weight: 400; font-size: 76px; line-height: 1.02; letter-spacing: -0.01em; }
h1 em { color: #c2562f; }
p.sub { position: absolute; left: 72px; top: 362px; width: 500px; font-size: 23px; line-height: 1.45; color: #4b4740; }
.url { position: absolute; left: 72px; bottom: 58px; font-size: 18px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; color: #c2562f; }
.card { position: absolute; right: 64px; top: 168px; width: 470px; background: #fff; border: 1px solid #e9e4db; border-radius: 26px; padding: 30px 30px 26px; box-shadow: 0 2px 4px rgba(40,30,20,.06), 0 24px 60px rgba(40,30,20,.12); }
.head { display: flex; justify-content: space-between; align-items: baseline; }
.head b { font-size: 19px; font-weight: 600; }
.head span { font-size: 15px; color: #7a746b; }
.lanes { margin-top: 22px; display: flex; flex-direction: column; gap: 15px; }
.lane { display: flex; align-items: center; gap: 14px; }
.name { width: 138px; font-size: 15px; color: #4b4740; display: flex; align-items: center; gap: 9px; white-space: nowrap; }
.name i { width: 9px; height: 9px; border-radius: 50%; flex: none; }
.track { position: relative; height: 22px; flex: 1; }
.bar { position: absolute; top: 0; bottom: 0; border-radius: 6px; min-width: 5px; }
.hatch { background-image: repeating-linear-gradient(-45deg, rgba(255,255,255,.55) 0 4px, transparent 4px 9px) !important; }
.foot { margin-top: 22px; padding-top: 16px; border-top: 1px solid #e9e4db; display: flex; justify-content: space-between; font-size: 15px; }
.foot span:first-child { color: #7a746b; }
.foot span:last-child { color: #c2562f; font-weight: 600; }
</style></head><body>
<div class="glow"></div>
<div class="brand">
  <span class="mark"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#faf8f4" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.4 1.8M10 2.5h4"/></svg></span>
  <span class="word">Mise</span>
</div>
<h1>Every dish ready at <em>the same moment.</em></h1>
<p class="sub">Pick your dishes and a serving time. Mise turns the recipes into one schedule for your kitchen.</p>
<div class="url">Dinner, on time</div>
<div class="card">
  <div class="head"><b>Roast dinner for four</b><span>Start ${clock(plan.startsAt)}</span></div>
  <div class="lanes">${lanes}</div>
  <div class="foot"><span>One oven · one cook</span><span>All ready at ${clock(0)}</span></div>
</div>
</body></html>`

mkdirSync(fileURLToPath(new URL('apps/web/public/', root)), { recursive: true })
let browser
for (const channel of ['chrome', 'msedge']) {
  try {
    browser = await chromium.launch({ channel, headless: true })
    break
  } catch {
    // try the next installed browser
  }
}
if (!browser) throw new Error('Chrome or Edge is needed to render the image.')
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
await page.setContent(html, { waitUntil: 'load' })
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: out, type: 'png' })
await browser.close()
console.log(`Saved ${out}`)
