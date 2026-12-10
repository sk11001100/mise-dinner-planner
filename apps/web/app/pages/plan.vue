<script setup lang="ts">
import { atOffset, formatClock, formatDuration, type MealDetail, type Recipe } from '@mise/shared'
import { ArrowRight, CalendarClock, ChefHat, LoaderCircle, Plus, Save, TriangleAlert, X } from 'lucide-vue-next'

usePageMeta({ title: 'Plan a meal — Mise', description: 'Choose your dishes and when you want to eat. Get one schedule for your kitchen, minute by minute.' })

const route = useRoute()
const api = useApi()
const user = useUser()
const { data: recipes } = await useRecipes()
const { draft, add, remove, reset, loadMeal } = useDraft()

// Arriving with ?meal=<id> opens a saved meal; ?add=<id> adds a dish.
onMounted(async () => {
  const mealId = typeof route.query.meal === 'string' ? route.query.meal : null
  if (mealId && mealId !== draft.value.mealId) {
    try {
      loadMeal(await api<MealDetail>(`/api/meals/${mealId}`))
    } catch (error) {
      toast(readError(error, 'That meal could not be opened.').message, 'error')
    }
  }
  if (typeof route.query.add === 'string') add(route.query.add)
})

const picking = ref(false)
const byId = computed(() => new Map(recipes.value.map((r) => [r.id, r])))
const dishes = computed(() => draft.value.recipeIds.map((id) => byId.value.get(id)).filter((r): r is Recipe => !!r))
const kitchen = computed(() => draft.value.kitchen)
const plan = usePlan(dishes, kitchen)

// Date and time inputs work in the cook's own time zone.
const pad = (n: number) => String(n).padStart(2, '0')
const serveDate = computed({
  get: () => {
    const d = new Date(draft.value.serveAt)
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  },
  set: (value: string) => {
    const [y, m, day] = value.split('-').map(Number)
    if (!y || !m || !day) return
    const d = new Date(draft.value.serveAt)
    d.setFullYear(y, m - 1, day)
    draft.value.serveAt = d.toISOString()
  },
})
const serveTime = computed({
  get: () => {
    const d = new Date(draft.value.serveAt)
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`
  },
  set: (value: string) => {
    const [h, m] = value.split(':').map(Number)
    if (h === undefined || m === undefined || Number.isNaN(h) || Number.isNaN(m)) return
    const d = new Date(draft.value.serveAt)
    d.setHours(h, m, 0, 0)
    draft.value.serveAt = d.toISOString()
  },
})

const startAt = computed(() => atOffset(draft.value.serveAt, plan.value.startsAt))
const startsInPast = computed(() => dishes.value.length > 0 && startAt.value.getTime() < Date.now() - 60_000)

const warnings = computed(() =>
  plan.value.warnings.map((w) => {
    const title = byId.value.get(w.dishId)?.title ?? 'A dish'
    return w.type === 'unplaced'
      ? `${title} does not fit before serving time.`
      : `${title} will be ready ${formatDuration(w.minutes)} early and wait. Keep it warm, or add a cook.`
  }),
)

function toggle(id: string) {
  if (draft.value.recipeIds.includes(id)) remove(id)
  else add(id)
}

function startNow() {
  draft.value.serveAt = new Date(Math.ceil((Date.now() - plan.value.startsAt * 60_000) / 60_000) * 60_000).toISOString()
}

// ---- Saving --------------------------------------------------------------------------

const saving = ref(false)
async function save() {
  if (!user.value) {
    toast('Create a free account to save meals and sync them across devices.')
    return navigateTo({ path: '/sign-up', query: { next: '/plan' } })
  }
  saving.value = true
  const body = { title: draft.value.title.trim() || 'Dinner', serveAt: draft.value.serveAt, kitchen: draft.value.kitchen, recipeIds: draft.value.recipeIds }
  try {
    const meal = draft.value.mealId
      ? await api<MealDetail>(`/api/meals/${draft.value.mealId}`, { method: 'PUT', body })
      : await api<MealDetail>('/api/meals', { method: 'POST', body })
    loadMeal(meal)
    toast('Meal saved.')
    await navigateTo({ query: { meal: meal.id } }, { replace: true })
  } catch (error) {
    toast(readError(error, 'The meal could not be saved.').message, 'error')
  } finally {
    saving.value = false
  }
}

async function cook() {
  if (draft.value.mealId) {
    await save()
    return navigateTo(`/cook/${draft.value.mealId}`)
  }
  return navigateTo('/cook')
}

function newMeal() {
  reset()
  navigateTo({ query: {} }, { replace: true })
}
</script>

<template>
  <div class="mx-auto max-w-6xl px-5 py-10 sm:px-8">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="eyebrow">{{ draft.mealId ? 'Saved meal' : 'New meal' }}</p>
        <input
          v-model="draft.title"
          class="display -ml-1 mt-2 w-full max-w-[18ch] rounded-lg bg-transparent px-1 text-[44px] leading-tight hover:bg-sand focus:bg-card focus:outline-none sm:text-[52px]"
          aria-label="Meal name"
          maxlength="90"
        />
      </div>
      <div class="flex gap-2">
        <button v-if="draft.mealId || dishes.length" class="btn btn-ghost btn-sm" @click="newMeal">New meal</button>
        <button class="btn btn-ghost btn-sm" :disabled="!dishes.length || saving" @click="save">
          <LoaderCircle v-if="saving" :size="16" class="animate-spin" /><Save v-else :size="16" /> Save
        </button>
      </div>
    </div>

    <div class="mt-8 grid items-start gap-6 lg:grid-cols-[340px_1fr]">
      <!-- Settings -->
      <aside class="flex flex-col gap-4 lg:sticky lg:top-24">
        <section class="card p-5">
          <div class="flex items-center justify-between">
            <h2 class="text-[16px] font-semibold">Menu</h2>
            <span class="text-[13px] text-muted">{{ dishes.length }} {{ dishes.length === 1 ? 'dish' : 'dishes' }}</span>
          </div>
          <ul class="mt-3 flex flex-col gap-1">
            <li v-for="(r, i) in dishes" :key="r.id" class="group flex items-center gap-3 rounded-xl py-1.5">
              <div class="relative">
                <DishImage :name="r.image" :alt="r.title" size="sm" class="size-11 rounded-lg" />
                <span class="absolute -top-1 -left-1 size-3 rounded-full ring-2 ring-card" :style="{ background: dishColor(i) }" />
              </div>
              <NuxtLink :to="`/recipes/${r.slug}`" class="min-w-0 flex-1 truncate text-[14.5px] font-medium hover:underline">{{ r.title }}</NuxtLink>
              <button class="grid size-8 place-items-center rounded-full text-muted hover:bg-sand hover:text-ink" :aria-label="`Remove ${r.title}`" @click="remove(r.id)">
                <X :size="16" />
              </button>
            </li>
          </ul>
          <button class="btn btn-ghost mt-3 w-full" @click="picking = true"><Plus :size="17" /> Add dishes</button>
        </section>

        <section class="card flex flex-col gap-4 p-5">
          <h2 class="text-[16px] font-semibold">Serving time</h2>
          <div class="grid grid-cols-[1fr_120px] gap-2">
            <label class="field">
              <span class="field-label">Date</span>
              <input v-model.lazy="serveDate" type="date" class="input" />
            </label>
            <label class="field">
              <span class="field-label">Time</span>
              <input v-model.lazy="serveTime" type="time" class="input" />
            </label>
          </div>
          <button v-if="dishes.length" class="text-left text-[13.5px] font-medium text-accent hover:underline" @click="startNow">
            Start cooking now instead
          </button>
        </section>

        <section class="card flex flex-col gap-4 p-5">
          <h2 class="text-[16px] font-semibold">Your kitchen</h2>
          <NumberStepper v-model="draft.kitchen.cooks" label="Cooks" hint="People cooking together" :min="1" :max="4" />
          <NumberStepper v-model="draft.kitchen.ovenShelves" label="Oven shelves" hint="Dishes in the oven at once" :min="1" :max="4" />
          <NumberStepper v-model="draft.kitchen.burners" label="Burners" hint="Rings on the hob" :min="1" :max="8" />
        </section>
      </aside>

      <!-- Plan -->
      <div class="flex min-w-0 flex-col gap-6">
        <div v-if="!dishes.length" class="card flex flex-col items-center px-6 py-20 text-center">
          <span class="grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent-dark"><ChefHat :size="26" /></span>
          <h2 class="display mt-5 text-[32px]">What are we cooking?</h2>
          <p class="mt-2 max-w-[40ch] text-ink-soft">Add a few dishes and the schedule appears here, worked out for your kitchen.</p>
          <button class="btn btn-accent mt-7" @click="picking = true"><Plus :size="17" /> Add dishes</button>
        </div>

        <template v-else>
          <section class="card grid gap-5 p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-6">
            <div class="grid grid-cols-3 gap-4">
              <div>
                <p class="text-[12.5px] font-medium text-muted">Start cooking</p>
                <p class="display text-[26px] leading-tight whitespace-nowrap tabular-nums sm:text-[34px]">{{ formatClock(startAt) }}</p>
              </div>
              <div>
                <p class="text-[12.5px] font-medium text-muted">Total time</p>
                <p class="display text-[26px] leading-tight whitespace-nowrap sm:text-[34px]">{{ formatDuration(-plan.startsAt) }}</p>
              </div>
              <div>
                <p class="text-[12.5px] font-medium text-muted">Hands-on</p>
                <p class="display text-[26px] leading-tight whitespace-nowrap sm:text-[34px]">{{ formatDuration(plan.activeMinutes) }}</p>
              </div>
            </div>
            <button class="btn btn-accent" :disabled="!plan.feasible" @click="cook"><ChefHat :size="18" /> Start cooking <ArrowRight :size="17" /></button>
          </section>

          <div v-if="startsInPast" class="flex items-start gap-3 rounded-2xl bg-amber-soft px-5 py-4 text-[14.5px] text-[#6d4a12]">
            <CalendarClock :size="19" class="mt-0.5 shrink-0" />
            <p>
              To serve at {{ formatClock(new Date(draft.serveAt)) }} you would have needed to start at {{ formatClock(startAt) }}.
              <button class="font-semibold underline underline-offset-2" @click="startNow">Start now instead</button>
            </p>
          </div>
          <div v-for="w in warnings" :key="w" class="flex items-start gap-3 rounded-2xl bg-accent-soft px-5 py-4 text-[14.5px] text-accent-dark">
            <TriangleAlert :size="19" class="mt-0.5 shrink-0" /><p>{{ w }}</p>
          </div>

          <section class="card p-5 sm:p-6">
            <h2 class="mb-4 text-[16px] font-semibold">Timeline</h2>
            <MealTimeline :plan="plan" :recipes="dishes" :serve-at="draft.serveAt" />
          </section>

          <section class="card p-5 sm:p-6">
            <h2 class="text-[16px] font-semibold">Step by step</h2>
            <ScheduleList class="mt-2" :plan="plan" :recipes="dishes" :serve-at="draft.serveAt" />
          </section>
        </template>
      </div>
    </div>

    <DishPicker :open="picking" :recipes="recipes" :selected="draft.recipeIds" @close="picking = false" @toggle="toggle" />
  </div>
</template>
