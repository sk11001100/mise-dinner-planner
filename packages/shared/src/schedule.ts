// Works out when every step of every dish must happen so that all dishes are ready at serving time.
//
// The method has two passes. First, the last-minute part of each dish (the steps that cannot wait,
// such as searing, draining or dressing) is placed as close to serving as the kitchen allows.
// Then the prep that comes before it (chopping, marinating, making a dressing) is fitted into the
// gaps that are left. A step only goes where the kitchen has room for it: a free cook for hands-on
// work, a free burner, or space in the oven at a compatible temperature. Because the order in which
// dishes are placed changes the result, several orders are tried and the best plan wins.
import type { Dish, DishTiming, Kitchen, Plan, PlanWarning, RecipeStep, ScheduledStep } from './types'

/** How far before serving the planner will look, in minutes. */
const HORIZON = 12 * 60
/** Two oven dishes can share the oven when their temperatures are this close (°C). */
const OVEN_TOLERANCE = 20
/** A step whose result can wait at least this long counts as prep, placed in the second pass. */
const PREP_FLEX = 15
/** Limit on the work spent placing one part of a dish, so an impossible meal fails quickly. */
const SEARCH_BUDGET = 40_000

class KitchenClock {
  // One slot per minute. Index 0 is HORIZON minutes before serving.
  private hands = new Uint8Array(HORIZON)
  private hob = new Uint8Array(HORIZON)
  private oven = new Uint8Array(HORIZON)
  private ovenTemp = new Int16Array(HORIZON)

  constructor(private kitchen: Kitchen) {}

  fits(step: RecipeStep, start: number, end: number): boolean {
    const a = start + HORIZON
    const b = end + HORIZON
    if (a < 0 || b > HORIZON) return false
    if (step.kind === 'active') {
      for (let i = a; i < b; i++) if (this.hands[i] >= this.kitchen.cooks) return false
    }
    if (step.resource === 'hob') {
      for (let i = a; i < b; i++) if (this.hob[i] >= this.kitchen.burners) return false
    } else if (step.resource === 'oven') {
      const temp = step.ovenTemp ?? 0
      for (let i = a; i < b; i++) {
        if (this.oven[i] >= this.kitchen.ovenShelves) return false
        if (this.oven[i] > 0 && temp && this.ovenTemp[i] && Math.abs(this.ovenTemp[i] - temp) > OVEN_TOLERANCE) return false
      }
    }
    return true
  }

  mark(step: RecipeStep, start: number, end: number, by: 1 | -1) {
    const a = start + HORIZON
    const b = end + HORIZON
    for (let i = a; i < b; i++) {
      if (step.kind === 'active') this.hands[i] += by
      if (step.resource === 'hob') this.hob[i] += by
      if (step.resource === 'oven') {
        this.oven[i] += by
        if (this.oven[i] === 0) this.ovenTemp[i] = 0
        else if (by === 1 && step.ovenTemp && !this.ovenTemp[i]) this.ovenTemp[i] = step.ovenTemp
      }
    }
  }
}

const minutesOf = (step: RecipeStep) => Math.max(1, Math.round(step.minutes))

/**
 * Places steps `from`..`to` of a dish as late as possible, with step `to` ending between
 * `earliestEnd` and `latestEnd`. Steps are placed last to first; when an earlier step cannot be
 * fitted close enough to the one after it, the later step moves earlier and the search continues.
 */
function placeRange(
  dish: Dish,
  from: number,
  to: number,
  latestEnd: number,
  earliestEnd: number,
  clock: KitchenClock,
  placed: ScheduledStep[],
): boolean {
  const steps = dish.steps
  let budget = SEARCH_BUDGET

  const place = (k: number, latest: number, earliest: number): boolean => {
    const step = steps[k]
    const length = minutesOf(step)
    for (let end = latest; end >= earliest; end--) {
      if (--budget < 0) return false
      const start = end - length
      if (start < -HORIZON) return false
      if (!clock.fits(step, start, end)) continue
      clock.mark(step, start, end, 1)
      placed[k] = { dishId: dish.id, stepId: step.id, index: k, start, end }
      if (k === from) return true
      if (place(k - 1, start, start - Math.max(0, steps[k - 1].flexMinutes))) return true
      clock.mark(step, start, end, -1)
    }
    return false
  }

  return place(to, latestEnd, earliestEnd)
}

function unplace(dish: Dish, placed: ScheduledStep[], from: number, to: number, clock: KitchenClock) {
  for (let k = from; k <= to; k++) {
    const p = placed[k]
    if (p) clock.mark(dish.steps[k], p.start, p.end, -1)
    delete placed[k]
  }
}

/** Index of the first step of the last-minute part: everything after the last step that can wait. */
function tailStart(dish: Dish): number {
  let k = dish.steps.length - 1
  while (k > 0 && dish.steps[k - 1].flexMinutes < PREP_FLEX) k--
  return k
}

function planInOrder(order: Dish[], kitchen: Kitchen): Plan {
  const clock = new KitchenClock(kitchen)
  const placedByDish = new Map<string, ScheduledStep[]>()
  const failed = new Set<string>()

  // Pass 1: the last-minute part of every dish, as close to serving as possible.
  for (const dish of order) {
    const placed: ScheduledStep[] = []
    const n = dish.steps.length
    if (placeRange(dish, tailStart(dish), n - 1, 0, -HORIZON, clock, placed)) placedByDish.set(dish.id, placed)
    else failed.add(dish.id)
  }

  // Pass 2: the prep before it, fitted into the time that is left.
  for (const dish of order) {
    const placed = placedByDish.get(dish.id)
    if (!placed) continue
    const t = tailStart(dish)
    if (t === 0) continue
    const anchor = placed[t].start
    const flex = Math.max(0, dish.steps[t - 1].flexMinutes)
    if (placeRange(dish, 0, t - 1, anchor, anchor - flex, clock, placed)) continue
    // No room for the prep: place the whole dish again in one go, earlier if need be.
    unplace(dish, placed, t, dish.steps.length - 1, clock)
    const again: ScheduledStep[] = []
    if (placeRange(dish, 0, dish.steps.length - 1, 0, -HORIZON, clock, again)) placedByDish.set(dish.id, again)
    else {
      placedByDish.delete(dish.id)
      failed.add(dish.id)
    }
  }

  const steps: ScheduledStep[] = []
  const dishes: DishTiming[] = []
  const warnings: PlanWarning[] = []
  let activeMinutes = 0

  for (const dish of order) {
    if (failed.has(dish.id)) {
      warnings.push({ type: 'unplaced', dishId: dish.id })
      continue
    }
    const placed = placedByDish.get(dish.id)
    if (!placed?.length) continue
    steps.push(...placed)
    const readyAt = placed[placed.length - 1].end
    dishes.push({ dishId: dish.id, readyAt, startsAt: placed[0].start })
    const wait = -readyAt
    if (wait > dish.holdMinutes) warnings.push({ type: 'hold', dishId: dish.id, minutes: wait })
    for (const s of dish.steps) if (s.kind === 'active') activeMinutes += minutesOf(s)
  }

  steps.sort((a, b) => a.start - b.start || a.end - b.end)
  return {
    steps,
    startsAt: steps.length ? Math.min(...steps.map((s) => s.start)) : 0,
    dishes,
    warnings,
    activeMinutes,
    feasible: !warnings.some((w) => w.type === 'unplaced'),
  }
}

/** Lower is better: every dish placed, nothing waiting past its hold time, and a short cooking session. */
function cost(plan: Plan, dishes: Dish[]): number {
  let total = 0
  for (const w of plan.warnings) if (w.type === 'unplaced') total += 1_000_000
  for (const timing of plan.dishes) {
    const hold = dishes.find((d) => d.id === timing.dishId)?.holdMinutes ?? 0
    const wait = -timing.readyAt
    total += wait + Math.max(0, wait - hold) * 12
  }
  return total - plan.startsAt * 0.05
}

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items]
  const out: T[][] = []
  items.forEach((item, i) => {
    for (const rest of permutations([...items.slice(0, i), ...items.slice(i + 1)])) out.push([item, ...rest])
  })
  return out
}

/** A repeatable shuffle, so the same meal always gets the same plan. */
function shuffled<T>(items: T[], seed: number): T[] {
  const out = [...items]
  let state = seed
  for (let i = out.length - 1; i > 0; i--) {
    state = (state * 1664525 + 1013904223) >>> 0
    const j = state % (i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

const total = (dish: Dish, kind?: 'active' | 'passive') =>
  dish.steps.reduce((sum, s) => sum + (!kind || s.kind === kind ? minutesOf(s) : 0), 0)

/**
 * The plan for a whole meal. All times in the result are minutes relative to serving time.
 */
export function planMeal(dishes: Dish[], kitchen: Kitchen): Plan {
  const usable = dishes.filter((d) => d.steps.length)
  if (!usable.length) return { steps: [], startsAt: 0, dishes: [], warnings: [], activeMinutes: 0, feasible: true }

  const safeKitchen: Kitchen = {
    cooks: Math.max(1, kitchen.cooks),
    ovenShelves: Math.max(1, kitchen.ovenShelves),
    burners: Math.max(1, kitchen.burners),
  }

  let orders: Dish[][]
  if (usable.length <= 5) {
    orders = permutations(usable)
  } else {
    // Too many dishes to try every order: use sensible orders plus a spread of shuffles.
    orders = [
      [...usable].sort((a, b) => a.holdMinutes - b.holdMinutes),
      [...usable].sort((a, b) => total(b) - total(a)),
      [...usable].sort((a, b) => total(b, 'active') - total(a, 'active')),
      [...usable].sort((a, b) => total(a) - total(b)),
      ...Array.from({ length: 80 }, (_, i) => shuffled(usable, i + 1)),
    ]
  }

  let best: Plan | null = null
  let bestCost = Infinity
  for (const order of orders) {
    const plan = planInOrder(order, safeKitchen)
    const c = cost(plan, usable)
    if (c < bestCost) {
      best = plan
      bestCost = c
    }
  }
  return best!
}

/** Totals for a single recipe, used on recipe cards. */
export function recipeTimes(steps: RecipeStep[]): { total: number; active: number; passive: number } {
  let active = 0
  let passive = 0
  for (const s of steps) {
    if (s.kind === 'active') active += minutesOf(s)
    else passive += minutesOf(s)
  }
  return { total: active + passive, active, passive }
}
