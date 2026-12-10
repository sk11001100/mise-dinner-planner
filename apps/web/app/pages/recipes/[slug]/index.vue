<script setup lang="ts">
import { formatDuration, recipeTimes, type Recipe } from '@mise/shared'
import { ArrowLeft, Check, Clock, Hand, Hourglass, Pencil, Plus, Trash2, Users } from 'lucide-vue-next'

const route = useRoute()
const api = useApi()
const user = useUser()

const { data: recipe, error } = await useAsyncData(`recipe:${route.params.slug}`, () => api<Recipe>(`/api/recipes/${route.params.slug}`))
if (error.value || !recipe.value) throw createError({ statusCode: 404, statusMessage: 'Recipe not found', fatal: true })

// Use the dish photo for link previews, but only once it exists; until then the brand card.
const photo = recipe.value.image ? imageUrl(recipe.value.image) : null
const { data: photoReady } = await useAsyncData(`photo-ready:${route.params.slug}`, async () => {
  if (!photo) return false
  try {
    return (await api.raw(photo, { method: 'HEAD' })).ok
  } catch {
    return false
  }
})
usePageMeta(() => ({
  title: `${recipe.value!.title} — Mise`,
  description: recipe.value!.description || `${recipe.value!.title}: ingredients and timed steps, ready to plan with the rest of your meal.`,
  image: photoReady.value ? photo : null,
  type: 'article',
}))

const times = computed(() => recipeTimes(recipe.value!.steps))
const mine = computed(() => !!user.value && recipe.value?.authorId === user.value.id)

const { draft, add, remove } = useDraft()
const mounted = ref(false)
onMounted(() => (mounted.value = true))
const inMeal = computed(() => mounted.value && draft.value.recipeIds.includes(recipe.value!.id))

function toggleMeal() {
  if (inMeal.value) remove(recipe.value!.id)
  else {
    add(recipe.value!.id)
    toast('Added to your meal.')
  }
}

async function destroy() {
  if (!confirm(`Delete "${recipe.value!.title}"? This cannot be undone.`)) return
  try {
    await api(`/api/recipes/${recipe.value!.id}`, { method: 'DELETE' })
    remove(recipe.value!.id)
    await refreshNuxtData('recipes')
    toast('Recipe deleted.')
    await navigateTo('/recipes')
  } catch (e) {
    toast(readError(e).message, 'error')
  }
}
</script>

<template>
  <article v-if="recipe" class="mx-auto max-w-6xl px-5 py-10 sm:px-8">
    <NuxtLink to="/recipes" class="inline-flex items-center gap-1.5 text-[14px] font-medium text-ink-soft hover:text-ink"><ArrowLeft :size="16" /> All recipes</NuxtLink>

    <div class="mt-6 grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-center">
      <DishImage :name="recipe.image" :alt="recipe.title" size="lg" class="aspect-[4/3] rounded-3xl" />
      <div>
        <div class="flex flex-wrap gap-1.5">
          <span v-for="t in recipe.tags" :key="t" class="chip">{{ t }}</span>
          <span v-if="mine" class="chip bg-accent-soft text-accent-dark">Your recipe</span>
        </div>
        <h1 class="display mt-5 text-[44px] leading-[1.05] sm:text-[54px]">{{ recipe.title }}</h1>
        <p v-if="recipe.description" class="mt-4 text-[17px] leading-relaxed text-ink-soft">{{ recipe.description }}</p>

        <dl class="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
          <div><dt class="flex items-center gap-1.5 text-[12.5px] font-medium text-muted"><Clock :size="14" /> Total</dt><dd class="mt-1 text-[17px] font-semibold">{{ formatDuration(times.total) }}</dd></div>
          <div><dt class="flex items-center gap-1.5 text-[12.5px] font-medium text-muted"><Hand :size="14" /> Hands-on</dt><dd class="mt-1 text-[17px] font-semibold">{{ formatDuration(times.active) }}</dd></div>
          <div><dt class="flex items-center gap-1.5 text-[12.5px] font-medium text-muted"><Hourglass :size="14" /> Keeps for</dt><dd class="mt-1 text-[17px] font-semibold">{{ recipe.holdMinutes ? formatDuration(recipe.holdMinutes) : 'Serve at once' }}</dd></div>
          <div><dt class="flex items-center gap-1.5 text-[12.5px] font-medium text-muted"><Users :size="14" /> Serves</dt><dd class="mt-1 text-[17px] font-semibold">{{ recipe.servings }}</dd></div>
        </dl>

        <div class="mt-9 flex flex-wrap gap-2">
          <button class="btn" :class="inMeal ? 'bg-sage-soft text-sage' : 'btn-accent'" @click="toggleMeal">
            <component :is="inMeal ? Check : Plus" :size="17" /> {{ inMeal ? 'In your meal' : 'Add to meal' }}
          </button>
          <NuxtLink v-if="inMeal" to="/plan" class="btn btn-ghost">Open the plan</NuxtLink>
          <template v-if="mine">
            <NuxtLink :to="`/recipes/${recipe.slug}/edit`" class="btn btn-ghost"><Pencil :size="16" /> Edit</NuxtLink>
            <button class="btn btn-ghost text-accent-dark" @click="destroy"><Trash2 :size="16" /> Delete</button>
          </template>
        </div>
      </div>
    </div>

    <div class="mt-16 grid gap-12 lg:grid-cols-[320px_1fr]">
      <section>
        <h2 class="display text-[30px]">Ingredients</h2>
        <ul class="mt-4 divide-y divide-line border-y border-line">
          <li v-for="(item, i) in recipe.ingredients" :key="i" class="flex gap-4 py-3 text-[15px]">
            <span class="w-20 shrink-0 font-semibold">{{ item.quantity }}</span>
            <span class="text-ink-soft">{{ item.name }}</span>
          </li>
        </ul>
      </section>
      <section>
        <h2 class="display text-[30px]">Method</h2>
        <ol class="mt-4 flex flex-col">
          <li v-for="(step, i) in recipe.steps" :key="step.id" class="grid grid-cols-[44px_1fr] gap-3 border-t border-line py-5 first:border-t-0 first:pt-1">
            <span class="display text-[30px] leading-none text-accent">{{ i + 1 }}</span>
            <div class="flex flex-col gap-2">
              <p class="text-[16px] leading-relaxed">{{ step.text }}</p>
              <div class="flex flex-wrap items-center gap-3">
                <StepMeta :step="step" />
                <span v-if="i < recipe.steps.length - 1 && step.flexMinutes >= 15" class="text-[12.5px] text-muted">Can be done up to {{ formatDuration(step.flexMinutes) }} ahead</span>
              </div>
            </div>
          </li>
        </ol>
      </section>
    </div>
  </article>
</template>
