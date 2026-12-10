// Turns a recipe pasted as plain text into structured, timed steps.
// It reads the way recipes are usually written ("Bake at 200°C for 40–45 minutes"),
// and every guess it makes can be corrected in the editor afterwards.
import type { Ingredient, RecipeStep, Resource, StepKind } from './types'

export interface ParsedRecipe {
  title: string
  servings: number | null
  ingredients: Ingredient[]
  steps: RecipeStep[]
  /** Steps where no time was written, so a default was used. The editor highlights these. */
  guessed: string[]
}

const FRACTIONS: Record<string, number> = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 }

function toNumber(text: string): number {
  const t = text.trim().toLowerCase()
  if (t === 'a' || t === 'an' || t === 'one') return 1
  if (t === 'two') return 2
  if (t === 'three') return 3
  if (t === 'half an' || t === 'half a') return 0.5
  let value = 0
  const match = /^(\d+(?:[.,]\d+)?)?\s*([¼½¾⅓⅔])?$/.exec(t)
  if (!match) return Number.NaN
  if (match[1]) value += Number(match[1].replace(',', '.'))
  if (match[2]) value += FRACTIONS[match[2]]
  return value
}

const NUMBER = String.raw`(?:\d+(?:[.,]\d+)?\s*[¼½¾⅓⅔]?|[¼½¾⅓⅔]|an?|one|two|three|half an?)`
const RANGE = String.raw`(${NUMBER})(?:\s*(?:-|–|—|to|or)\s*(${NUMBER}))?`
const HOURS = new RegExp(String.raw`${RANGE}\s*(?:hours?|hrs?|h)\b`, 'gi')
const MINUTES = new RegExp(String.raw`${RANGE}\s*(?:minutes?|mins?|m)\b`, 'gi')
const HOURS_AND_MINUTES = new RegExp(String.raw`(${NUMBER})\s*(?:hours?|hrs?|h)\s*(?:and\s*)?(${NUMBER})\s*(?:minutes?|mins?|m)\b`, 'i')

/** Minutes written in a step, using the upper end of a range ("40–45 minutes" → 45). */
export function findMinutes(text: string): number | null {
  const combined = HOURS_AND_MINUTES.exec(text)
  if (combined) {
    const total = toNumber(combined[1]) * 60 + toNumber(combined[2])
    if (Number.isFinite(total) && total > 0) return Math.round(total)
  }
  let best: number | null = null
  for (const [pattern, factor] of [[HOURS, 60], [MINUTES, 1]] as const) {
    pattern.lastIndex = 0
    for (const m of text.matchAll(pattern)) {
      const low = toNumber(m[1])
      const high = m[2] ? toNumber(m[2]) : low
      const value = Math.max(low, high) * factor
      if (Number.isFinite(value) && value > 0) best = Math.max(best ?? 0, value)
    }
  }
  return best === null ? null : Math.round(best)
}

/** Oven temperature in °C, converting from °F or gas mark when needed. */
export function findOvenTemp(text: string): number | null {
  const c = /(\d{2,3})\s*°?\s*c\b(?!\w)/i.exec(text) ?? /(\d{2,3})\s*(?:degrees?\s*)?celsius/i.exec(text)
  if (c) return Number(c[1])
  const f = /(\d{3})\s*°?\s*f\b/i.exec(text) ?? /(\d{3})\s*(?:degrees?\s*)?fahrenheit/i.exec(text)
  if (f) return Math.round(((Number(f[1]) - 32) * 5) / 9 / 5) * 5
  const gas = /gas\s*(?:mark\s*)?(\d)/i.exec(text)
  if (gas) return 120 + Number(gas[1]) * 14
  return null
}

const OVEN_WORDS = /\b(bake|baked|baking|roast|roasted|roasting|oven|grill under|broil)\b/i
const HOB_WORDS = /\b(simmer|boil|fry|fried|frying|saut[eé]|sear|seared|pan|pot|saucepan|wok|stir-?fry|poach|steam|reduce|toast the|brown the|melt)\b/i
/** Words for waiting while something cooks or sets by itself. */
const PASSIVE_WORDS = /\b(bake|roast|simmer|rest|leave|let (?:it )?(?:stand|sit|cool|rise)|cool|chill|marinate|rise|prove|proof|soak|steep|set aside|refrigerate|freeze|cook (?:covered|gently)|until (?:tender|soft|set|golden))\b/i
const ACTIVE_WORDS = /\b(chop|dice|slice|mince|peel|grate|whisk|stir|knead|fold|mix|toss|season|sear|fry|saut[eé]|flip|turn|baste|plate|serve|shape|roll|spread|drain|blend|mash|carve|beat|pour|layer|arrange)\b/i
/** Things that must be eaten straight away once done. */
const NO_WAIT_WORDS = /\b(drain|serve|plate|sear|fry|flip|toss|dress)\b/i

/** "Heat the oven to 180°C" only switches the oven on; it does not take up a shelf. */
const PREHEAT = /\b(pre-?heat|heat|turn on|switch on|set)\s+(the\s+)?oven\b/i
const OVEN_COOKING = /\b(bake|baked|baking|roast|roasted|roasting|grill under|broil)\b/i

export function classifyStep(text: string): { kind: StepKind; resource: Resource } {
  let resource: Resource = 'none'
  if (PREHEAT.test(text) && !OVEN_COOKING.test(text)) resource = 'none'
  else if (OVEN_WORDS.test(text)) resource = 'oven'
  else if (HOB_WORDS.test(text)) resource = 'hob'

  const passive = PASSIVE_WORDS.test(text)
  const active = ACTIVE_WORDS.test(text)
  // "Bake for 40 minutes" is hands-off; "Stir in the onions" is hands-on.
  // When a step has both, the oven or a long simmer wins.
  let kind: StepKind = 'active'
  if (passive && (!active || resource === 'oven')) kind = 'passive'
  return { kind, resource }
}

/** How long a step's result can wait before the next step, when the recipe does not say. */
export function defaultFlex(text: string, kind: StepKind, resource: Resource): number {
  if (NO_WAIT_WORDS.test(text)) return 0
  if (resource === 'none' && kind === 'active') return 45 // prepared ingredients keep well
  if (resource === 'oven') return 10
  return 5
}

function defaultMinutes(kind: StepKind, resource: Resource): number {
  if (kind === 'passive') return resource === 'oven' ? 30 : 15
  return resource === 'hob' ? 8 : 5
}

const SECTION = {
  ingredients: /^(ingredients?|you(?:'ll)? need|shopping list)\s*:?$/i,
  steps: /^(method|instructions?|directions?|steps?|preparation|how to make it)\s*:?$/i,
  other: /^(notes?|tips?|nutrition|equipment|to serve)\s*:?$/i,
}

const BULLET = /^\s*(?:[-*•·–]\s+|\d+[.)]\s+|step\s*\d+\s*[:.)-]?\s*)/i
const QUANTITY_START = new RegExp(String.raw`^(?:${NUMBER}|\d+\s*(?:g|kg|ml|l|oz|lb|tbsp|tsp|cups?)\b|a (?:pinch|handful|bunch|knob|splash|few))`, 'i')

function splitIngredient(line: string): Ingredient {
  const m = /^((?:[\d¼½¾⅓⅔.,/\s-]+|an?|one|two|three)\s*(?:g|kg|ml|l|oz|lb|tbsp|tsp|cups?|cloves?|tins?|cans?|pinch(?:es)?|handfuls?|bunch(?:es)?|sprigs?|slices?|knobs?)?\.?)\s+(.+)$/i.exec(line)
  // "a knob of butter" → quantity "a knob", name "butter"
  if (m && /\d|¼|½|¾|⅓|⅔|^an?\s|^one|^two|^three/i.test(m[1])) return { quantity: m[1].trim(), name: m[2].replace(/^of\s+/i, '').trim() }
  return { quantity: '', name: line.trim() }
}

let counter = 0
const stepId = () => `s${Date.now().toString(36)}${(counter++).toString(36)}`

export function parseRecipeText(input: string): ParsedRecipe {
  const lines = input
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.trim())
  const ingredients: Ingredient[] = []
  const stepTexts: string[] = []
  const guessed: string[] = []
  let title = ''
  let servings: number | null = null
  let section: 'unknown' | 'ingredients' | 'steps' | 'other' = 'unknown'

  for (const raw of lines) {
    if (!raw) continue
    const plain = raw.replace(/^#+\s*/, '').replace(/[*_]{2}/g, '')
    if (SECTION.ingredients.test(plain)) { section = 'ingredients'; continue }
    if (SECTION.steps.test(plain)) { section = 'steps'; continue }
    if (SECTION.other.test(plain)) { section = 'other'; continue }

    // "Serves 4", "Servings: 6", "Makes 12" — only a line of its own, so "cool for 10 minutes" is not read as servings.
    const serves = /^(?:serves|servings|makes|yield|portions)\s*:?\s*(\d{1,2})\b[^\d]*$/i.exec(plain)
    if (serves && servings === null && !findMinutes(plain)) { servings = Number(serves[1]); continue }

    if (!title && section === 'unknown' && !BULLET.test(raw) && plain.length < 90) {
      title = plain.replace(/[.:]$/, '')
      continue
    }

    const text = plain.replace(BULLET, '').trim()
    if (!text) continue

    if (section === 'ingredients') ingredients.push(splitIngredient(text))
    else if (section === 'steps') stepTexts.push(text)
    else if (section === 'unknown') {
      // No headings: short lines that start with an amount are ingredients, the rest are steps.
      if (text.length < 70 && QUANTITY_START.test(text) && !findMinutes(text)) ingredients.push(splitIngredient(text))
      else stepTexts.push(text)
    }
  }

  const steps: RecipeStep[] = stepTexts.map((text) => {
    const { timeFound, ...fields } = analyzeStep(text)
    const id = stepId()
    if (!timeFound) guessed.push(id)
    return { id, text, ...fields }
  })

  return { title: title || 'Untitled recipe', servings, ingredients, steps, guessed }
}

/**
 * Everything that can be read from one step's text: how long, hands-on or not, which equipment,
 * the oven temperature and how long the result can wait. Used by the importer and by the editor
 * while a cook types a step.
 */
export function analyzeStep(text: string): Omit<RecipeStep, 'id' | 'text'> & { timeFound: boolean } {
  const classified = classifyStep(text)
  const found = findMinutes(text)
  // "Pour over the syrup and leave to cool for 20 minutes": the long wait is what takes the time.
  const kind = classified.kind === 'active' && found !== null && found >= 15 && PASSIVE_WORDS.test(text) ? 'passive' : classified.kind
  const resource = classified.resource
  return {
    minutes: found ?? defaultMinutes(kind, resource),
    kind,
    resource,
    ovenTemp: resource === 'oven' ? findOvenTemp(text) : null,
    flexMinutes: defaultFlex(text, kind, resource),
    timeFound: found !== null,
  }
}
