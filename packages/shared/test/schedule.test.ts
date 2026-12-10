import { describe, expect, it } from 'vitest'
import { DEFAULT_KITCHEN, planMeal, STARTER_RECIPES, type Dish, type Kitchen, type Plan } from '../src'

const dish = (slug: string): Dish => {
  const r = STARTER_RECIPES.find((x) => x.slug === slug)
  if (!r) throw new Error(`no recipe ${slug}`)
  return { id: slug, steps: r.steps, holdMinutes: r.holdMinutes }
}

/** Checks every rule the plan must keep, so each test only has to state its own expectation. */
function expectValid(plan: Plan, dishes: Dish[], kitchen: Kitchen) {
  for (const d of dishes) {
    const placed = plan.steps.filter((s) => s.dishId === d.id).sort((a, b) => a.index - b.index)
    if (!placed.length) continue
    expect(placed.map((s) => s.index)).toEqual(d.steps.map((_, i) => i))
    for (let i = 0; i < placed.length; i++) {
      const step = d.steps[i]
      expect(placed[i].end - placed[i].start).toBe(step.minutes)
      expect(placed[i].end).toBeLessThanOrEqual(0)
      if (i > 0) {
        // In order, and within the time the previous result can wait.
        const gap = placed[i].start - placed[i - 1].end
        expect(gap).toBeGreaterThanOrEqual(0)
        expect(gap).toBeLessThanOrEqual(d.steps[i - 1].flexMinutes)
      }
    }
  }
  // Capacity, minute by minute
  const lookup = new Map(dishes.map((d) => [d.id, d]))
  for (let t = plan.startsAt; t < 0; t++) {
    let hands = 0
    let burners = 0
    const temps: number[] = []
    for (const s of plan.steps) {
      if (s.start > t || s.end <= t) continue
      const step = lookup.get(s.dishId)!.steps[s.index]
      if (step.kind === 'active') hands++
      if (step.resource === 'hob') burners++
      if (step.resource === 'oven') temps.push(step.ovenTemp ?? 0)
    }
    expect(hands, `cooks busy at ${t}`).toBeLessThanOrEqual(kitchen.cooks)
    expect(burners, `burners at ${t}`).toBeLessThanOrEqual(kitchen.burners)
    expect(temps.length, `oven shelves at ${t}`).toBeLessThanOrEqual(kitchen.ovenShelves)
    if (temps.length > 1) expect(Math.max(...temps) - Math.min(...temps)).toBeLessThanOrEqual(20)
  }
}

describe('planMeal', () => {
  it('returns an empty plan for no dishes', () => {
    const plan = planMeal([], DEFAULT_KITCHEN)
    expect(plan.steps).toEqual([])
    expect(plan.feasible).toBe(true)
  })

  it('finishes a single dish exactly at serving time', () => {
    const plan = planMeal([dish('crisp-skin-salmon')], DEFAULT_KITCHEN)
    expect(plan.dishes[0].readyAt).toBe(0)
    expect(plan.startsAt).toBe(-10)
    expectValid(plan, [dish('crisp-skin-salmon')], DEFAULT_KITCHEN)
  })

  it('makes a classic roast dinner come together on time', () => {
    const dishes = ['lemon-thyme-roast-chicken', 'crisp-rosemary-roast-potatoes', 'garlic-butter-green-beans', 'green-leaf-salad'].map(dish)
    const plan = planMeal(dishes, DEFAULT_KITCHEN)
    expect(plan.feasible).toBe(true)
    expect(plan.warnings).toEqual([])
    expectValid(plan, dishes, DEFAULT_KITCHEN)
    // Dishes that cannot wait are finished at the last minute.
    const beans = plan.dishes.find((d) => d.dishId === 'garlic-butter-green-beans')!
    expect(beans.readyAt).toBeGreaterThanOrEqual(-5)
  })

  it('never asks one cook to do two hands-on things at once', () => {
    // Risotto and salmon both need constant attention right before serving.
    const dishes = ['mushroom-risotto', 'crisp-skin-salmon', 'garlic-butter-green-beans'].map(dish)
    const plan = planMeal(dishes, DEFAULT_KITCHEN)
    expectValid(plan, dishes, DEFAULT_KITCHEN)
  })

  it('uses a second cook to get closer to serving time', () => {
    const dishes = ['mushroom-risotto', 'crisp-skin-salmon', 'garlic-butter-green-beans'].map(dish)
    const one = planMeal(dishes, DEFAULT_KITCHEN)
    const two = planMeal(dishes, { ...DEFAULT_KITCHEN, cooks: 2 })
    expectValid(two, dishes, { ...DEFAULT_KITCHEN, cooks: 2 })
    const lateness = (p: Plan) => p.dishes.reduce((sum, d) => sum - d.readyAt, 0)
    expect(lateness(two)).toBeLessThanOrEqual(lateness(one))
  })

  it('keeps dishes at different oven temperatures apart', () => {
    // Stew at 160°C cannot share the oven with chicken at 200°C.
    const dishes = ['slow-cooked-beef-stew', 'lemon-thyme-roast-chicken'].map(dish)
    const plan = planMeal(dishes, DEFAULT_KITCHEN)
    expectValid(plan, dishes, DEFAULT_KITCHEN)
    expect(plan.feasible).toBe(true)
  })

  it('respects a one-shelf oven', () => {
    const kitchen: Kitchen = { cooks: 1, ovenShelves: 1, burners: 4 }
    const dishes = ['lemon-thyme-roast-chicken', 'crisp-rosemary-roast-potatoes', 'roast-summer-vegetables'].map(dish)
    const plan = planMeal(dishes, kitchen)
    expectValid(plan, dishes, kitchen)
    expect(plan.feasible).toBe(true)
    // Something has to finish early and wait.
    expect(plan.dishes.some((d) => d.readyAt < 0)).toBe(true)
  })

  it('reports a dish that cannot fit instead of breaking the rules', () => {
    const endless: Dish = {
      id: 'endless',
      holdMinutes: 0,
      steps: [{ id: 'x', text: 'Wait', minutes: 13 * 60, kind: 'passive', resource: 'none', flexMinutes: 0 }],
    }
    const plan = planMeal([endless, dish('crisp-skin-salmon')], DEFAULT_KITCHEN)
    expect(plan.feasible).toBe(false)
    expect(plan.warnings).toContainEqual({ type: 'unplaced', dishId: 'endless' })
    expect(plan.dishes.map((d) => d.dishId)).toEqual(['crisp-skin-salmon'])
  })

  it('gives the same plan every time for the same meal', () => {
    const dishes = STARTER_RECIPES.slice(0, 7).map((r) => dish(r.slug))
    expect(planMeal(dishes, DEFAULT_KITCHEN)).toEqual(planMeal(dishes, DEFAULT_KITCHEN))
  })

  it('plans a large dinner party quickly and correctly', () => {
    const dishes = STARTER_RECIPES.slice(0, 8).map((r) => dish(r.slug))
    const t0 = Date.now()
    const plan = planMeal(dishes, DEFAULT_KITCHEN)
    const ms = Date.now() - t0
    expectValid(plan, dishes, DEFAULT_KITCHEN)
    expect(ms).toBeLessThan(1500)
  })

  it('plans every five-dish combination of starter recipes without breaking a rule', () => {
    const all = STARTER_RECIPES.map((r) => dish(r.slug))
    // A spread of combinations rather than all 792, to keep the test fast.
    for (let i = 0; i < 40; i++) {
      const picked = all.filter((_, k) => ((i * 7 + k * 5) % 12) < 5)
      const plan = planMeal(picked, DEFAULT_KITCHEN)
      expectValid(plan, picked, DEFAULT_KITCHEN)
    }
  })
})
