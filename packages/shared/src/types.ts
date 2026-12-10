/** Hands-on work needs a cook. Hands-off work (baking, simmering, resting) only needs time. */
export type StepKind = 'active' | 'passive'

/** The piece of kitchen equipment a step occupies. */
export type Resource = 'none' | 'oven' | 'hob'

export interface RecipeStep {
  id: string
  text: string
  /** How long the step takes, in minutes */
  minutes: number
  kind: StepKind
  resource: Resource
  /** Oven temperature in °C, for oven steps */
  ovenTemp?: number | null
  /**
   * How long the result of this step can wait before the next step must begin.
   * Chopped onions can wait an hour; drained pasta cannot wait at all.
   */
  flexMinutes: number
}

export interface Ingredient {
  quantity: string
  name: string
}

export interface Recipe {
  id: string
  slug: string
  title: string
  description: string
  image: string | null
  servings: number
  /** How long the finished dish stays good before serving (kept warm, covered or resting) */
  holdMinutes: number
  tags: string[]
  ingredients: Ingredient[]
  steps: RecipeStep[]
  /** null for the built-in recipes */
  authorId: string | null
}

export interface Kitchen {
  /** People cooking at the same time */
  cooks: number
  /** Dishes the oven can take at once */
  ovenShelves: number
  /** Rings on the hob */
  burners: number
}

export const DEFAULT_KITCHEN: Kitchen = { cooks: 1, ovenShelves: 2, burners: 4 }

/** One step placed on the clock. Times are minutes relative to serving: -45 means 45 minutes before. */
export interface ScheduledStep {
  dishId: string
  stepId: string
  /** Position of the step inside its recipe */
  index: number
  start: number
  end: number
}

export type PlanWarning =
  | { type: 'hold'; dishId: string; minutes: number }
  | { type: 'unplaced'; dishId: string }

export interface DishTiming {
  dishId: string
  /** When the dish is finished, relative to serving (0 = exactly on time) */
  readyAt: number
  startsAt: number
}

export interface Plan {
  steps: ScheduledStep[]
  /** When cooking begins, relative to serving (negative) */
  startsAt: number
  dishes: DishTiming[]
  warnings: PlanWarning[]
  /** Minutes of hands-on work in total */
  activeMinutes: number
  /** false when at least one dish could not be fitted in */
  feasible: boolean
}

/** A dish to schedule: any object with an id, steps and a hold time. */
export type Dish = Pick<Recipe, 'id' | 'steps' | 'holdMinutes'>

// ---- API responses -------------------------------------------------------------------

export interface PublicUser {
  id: string
  name: string
  email: string
}

export interface MealSummary {
  id: string
  title: string
  /** ISO date-time */
  serveAt: string
  kitchen: Kitchen
  recipeIds: string[]
  doneSteps: string[]
  updatedAt: string
}

export interface MealListItem extends MealSummary {
  recipes: Pick<Recipe, 'id' | 'title' | 'image'>[]
}

export interface MealDetail extends MealSummary {
  recipes: Recipe[]
}

/** What every open cook screen for a meal shares. */
export interface CookState {
  mealId: string
  serveAt: string
  doneSteps: string[]
}

/** The body of an error response from the API. */
export interface ApiError {
  message: string | string[]
  fields?: Record<string, string>
  statusCode?: number
}
