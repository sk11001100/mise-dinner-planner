// The meal being planned. Kept in the browser, so a plan survives a reload and works
// without an account; saving it to an account is optional.
import { DEFAULT_KITCHEN, planMeal, type Kitchen, type MealDetail, type Recipe } from '@mise/shared'

export interface Draft {
  /** Set when the draft is a saved meal being edited */
  mealId: string | null
  title: string
  /** ISO date-time of serving */
  serveAt: string
  kitchen: Kitchen
  recipeIds: string[]
}

const STORAGE_KEY = 'mise.draft.v1'

/** 7:30 pm today, or tomorrow if that has passed. */
export function defaultServeAt(): string {
  const d = new Date()
  d.setHours(19, 30, 0, 0)
  if (d.getTime() < Date.now() + 30 * 60_000) d.setDate(d.getDate() + 1)
  return d.toISOString()
}

const emptyDraft = (): Draft => ({
  mealId: null,
  title: 'Dinner',
  serveAt: defaultServeAt(),
  kitchen: { ...DEFAULT_KITCHEN },
  recipeIds: [],
})

export function useDraft() {
  const draft = useState<Draft>('draft', emptyDraft)
  const loaded = useState('draft-loaded', () => false)

  if (import.meta.client && !loaded.value) {
    loaded.value = true
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Draft | null
      if (saved && Array.isArray(saved.recipeIds)) draft.value = { ...emptyDraft(), ...saved }
    } catch {
      // Nothing saved, or storage is blocked: start fresh.
    }
    watch(
      draft,
      (value) => {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
        } catch {
          // Storage can be unavailable in private windows; the draft then lasts for this visit.
        }
      },
      { deep: true },
    )
  }

  function add(id: string) {
    if (!draft.value.recipeIds.includes(id)) draft.value.recipeIds.push(id)
  }
  function remove(id: string) {
    draft.value.recipeIds = draft.value.recipeIds.filter((r) => r !== id)
  }
  function reset() {
    draft.value = emptyDraft()
  }
  function loadMeal(meal: MealDetail) {
    draft.value = { mealId: meal.id, title: meal.title, serveAt: meal.serveAt, kitchen: { ...meal.kitchen }, recipeIds: [...meal.recipeIds] }
  }

  return { draft, add, remove, reset, loadMeal }
}

/** The schedule for a set of recipes; recomputed whenever the dishes or the kitchen change. */
export function usePlan(recipes: Ref<Recipe[]>, kitchen: Ref<Kitchen>) {
  return computed(() => planMeal(recipes.value, kitchen.value))
}
