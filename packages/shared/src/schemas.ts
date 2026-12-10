// Validation rules shared by the browser forms and the API, so both reject the same bad input.
import { z } from 'zod'

export const stepSchema = z.object({
  id: z.string().min(1).max(40),
  text: z.string().trim().min(1, 'Describe the step').max(600),
  minutes: z.number().int().min(1).max(720),
  kind: z.enum(['active', 'passive']),
  resource: z.enum(['none', 'oven', 'hob']),
  ovenTemp: z.number().int().min(50).max(300).nullable().optional(),
  flexMinutes: z.number().int().min(0).max(720),
})

export const ingredientSchema = z.object({
  quantity: z.string().trim().max(40),
  name: z.string().trim().min(1).max(120),
})

export const recipeInputSchema = z.object({
  title: z.string().trim().min(2, 'Give the recipe a name').max(90),
  description: z.string().trim().max(400).default(''),
  servings: z.number().int().min(1).max(40),
  holdMinutes: z.number().int().min(0).max(240),
  tags: z.array(z.string().trim().min(1).max(30)).max(8).default([]),
  ingredients: z.array(ingredientSchema).max(60),
  steps: z.array(stepSchema).min(1, 'Add at least one step').max(40),
})
export type RecipeInput = z.infer<typeof recipeInputSchema>

export const kitchenSchema = z.object({
  cooks: z.number().int().min(1).max(4),
  ovenShelves: z.number().int().min(1).max(4),
  burners: z.number().int().min(1).max(8),
})

export const mealInputSchema = z.object({
  title: z.string().trim().min(1).max(90),
  /** ISO date-time of serving */
  serveAt: z.iso.datetime({ offset: true }),
  kitchen: kitchenSchema,
  recipeIds: z.array(z.string().min(1)).min(1, 'Choose at least one dish').max(8),
})
export type MealInput = z.infer<typeof mealInputSchema>

export const signUpSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(60),
  email: z.email('Enter a valid email address').trim().toLowerCase().max(120),
  password: z.string().min(8, 'Use at least 8 characters').max(200),
})

export const signInSchema = z.object({
  email: z.email('Enter a valid email address').trim().toLowerCase(),
  password: z.string().min(1, 'Enter your password').max(200),
})

export const cookEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('toggle'), stepKey: z.string().max(100), done: z.boolean() }),
  z.object({ type: z.literal('shift'), serveAt: z.iso.datetime({ offset: true }) }),
  z.object({ type: z.literal('reset') }),
])
export type CookEvent = z.infer<typeof cookEventSchema>
