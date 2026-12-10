import { describe, expect, it } from 'vitest'
import { analyzeStep, classifyStep, findMinutes, findOvenTemp, parseRecipeText } from '../src'

describe('findMinutes', () => {
  it.each([
    ['Bake for 25 minutes', 25],
    ['Simmer for 40–45 mins', 45],
    ['Cook for 1 hour', 60],
    ['Roast for 1½ hours', 90],
    ['Leave for 1 hour and 15 minutes', 75],
    ['Rest for 10 to 15 min', 15],
    ['Chill for an hour', 60],
    ['Stir well', null],
  ])('%s → %s', (text, minutes) => {
    expect(findMinutes(text)).toBe(minutes)
  })
})

describe('findOvenTemp', () => {
  it.each([
    ['Heat the oven to 200°C', 200],
    ['Bake at 180 C', 180],
    ['Roast at 400°F', 205],
    ['Gas mark 6', 204],
    ['Bake until golden', null],
  ])('%s → %s', (text, temp) => {
    expect(findOvenTemp(text)).toBe(temp)
  })
})

describe('classifyStep', () => {
  it('treats baking as hands-off oven time', () => {
    expect(classifyStep('Bake at 180°C for 40 minutes')).toEqual({ kind: 'passive', resource: 'oven' })
  })
  it('treats chopping as hands-on work', () => {
    expect(classifyStep('Finely chop the onion')).toEqual({ kind: 'active', resource: 'none' })
  })
  it('treats frying as hands-on hob work', () => {
    expect(classifyStep('Fry the onions in a pan until soft')).toEqual({ kind: 'active', resource: 'hob' })
  })
  it('does not book the oven for preheating', () => {
    expect(classifyStep('Heat the oven to 180°C and line a loaf tin.')).toEqual({ kind: 'active', resource: 'none' })
  })
  it('treats simmering as hands-off hob time', () => {
    expect(classifyStep('Cover and simmer for 20 minutes')).toEqual({ kind: 'passive', resource: 'hob' })
  })
})

describe('analyzeStep', () => {
  it('reads time, oven and temperature from a typed step', () => {
    expect(analyzeStep('Bake the tart at 180°C for 35 minutes.')).toMatchObject({
      minutes: 35,
      kind: 'passive',
      resource: 'oven',
      ovenTemp: 180,
      timeFound: true,
    })
  })
  it('says when it had to assume a time', () => {
    expect(analyzeStep('Chop the parsley')).toMatchObject({ kind: 'active', resource: 'none', timeFound: false })
  })
})

describe('parseRecipeText', () => {
  it('reads a recipe with headings', () => {
    const parsed = parseRecipeText(`Lemon Drizzle Cake
Serves 8

Ingredients
- 225 g butter
- 225 g caster sugar
- 4 eggs
- 1 lemon, zested

Method
1. Heat the oven to 180°C.
2. Beat the butter and sugar together until pale, about 5 minutes.
3. Bake for 45–50 minutes.
4. Leave to cool for 10 minutes.`)

    expect(parsed.title).toBe('Lemon Drizzle Cake')
    expect(parsed.servings).toBe(8)
    expect(parsed.ingredients).toHaveLength(4)
    expect(parsed.ingredients[0]).toEqual({ quantity: '225 g', name: 'butter' })
    expect(parsed.steps).toHaveLength(4)
    expect(parsed.steps[2]).toMatchObject({ minutes: 50, kind: 'passive', resource: 'oven' })
    expect(parsed.steps[0]).toMatchObject({ resource: 'none' })
    expect(parsed.steps[3]).toMatchObject({ minutes: 10, kind: 'passive' })
    expect(parsed.guessed).toEqual([parsed.steps[0].id])
  })

  it('treats a long wait at the end of a hands-on step as hands-off', () => {
    const parsed = parseRecipeText('Cake\nMethod\n1. Pour over the lemon syrup and leave to cool for 20 minutes.')
    expect(parsed.steps[0]).toMatchObject({ minutes: 20, kind: 'passive' })
  })

  it('reads a recipe without headings', () => {
    const parsed = parseRecipeText(`Quick Omelette
2 eggs
a knob of butter
Whisk the eggs with a pinch of salt.
Cook in a hot buttered pan for 2 minutes, then fold and serve.`)

    expect(parsed.title).toBe('Quick Omelette')
    expect(parsed.ingredients).toEqual([
      { quantity: '2', name: 'eggs' },
      { quantity: 'a knob', name: 'butter' },
    ])
    expect(parsed.steps).toHaveLength(2)
    expect(parsed.steps[1]).toMatchObject({ minutes: 2, resource: 'hob', flexMinutes: 0 })
  })
})
