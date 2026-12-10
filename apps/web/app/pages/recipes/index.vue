<script setup lang="ts">
import { Plus, Search } from 'lucide-vue-next'

usePageMeta({ title: 'Recipes — Mise', description: 'Recipes broken into timed steps, so any of them can be planned alongside the rest of the meal.' })

const user = useUser()
const { data: recipes } = await useRecipes()
const { draft, add, remove } = useDraft()

const query = ref('')
const tag = ref('All')
const tags = computed(() => ['All', ...new Set(recipes.value.flatMap((r) => r.tags)), ...(user.value ? ['Mine'] : [])])

const shown = computed(() => {
  const q = query.value.trim().toLowerCase()
  return recipes.value.filter((r) => {
    if (tag.value === 'Mine' ? r.authorId !== user.value?.id : tag.value !== 'All' && !r.tags.includes(tag.value)) return false
    return !q || r.title.toLowerCase().includes(q) || r.ingredients.some((i) => i.name.toLowerCase().includes(q))
  })
})

// The meal draft lives in the browser, so "In meal" marks appear once the page is interactive.
const mounted = ref(false)
onMounted(() => (mounted.value = true))
const inMeal = (id: string) => mounted.value && draft.value.recipeIds.includes(id)

function toggle(id: string, title: string) {
  if (draft.value.recipeIds.includes(id)) {
    remove(id)
  } else {
    add(id)
    toast(`${title} added to your meal.`)
  }
}
</script>

<template>
  <div class="mx-auto max-w-6xl px-5 py-12 sm:px-8">
    <div class="flex flex-wrap items-end justify-between gap-6">
      <div>
        <p class="eyebrow">Library</p>
        <h1 class="display mt-3 text-[48px] leading-tight sm:text-[56px]">Recipes</h1>
        <p class="mt-2 max-w-[52ch] text-[16px] text-ink-soft">Every recipe is broken into timed steps, so it can be planned alongside anything else.</p>
      </div>
      <div class="flex gap-2">
        <NuxtLink v-if="mounted && draft.recipeIds.length" to="/plan" class="btn btn-ghost">View meal ({{ draft.recipeIds.length }})</NuxtLink>
        <NuxtLink :to="user ? '/recipes/new' : { path: '/sign-in', query: { next: '/recipes/new' } }" class="btn btn-primary">
          <Plus :size="17" /> Add your recipe
        </NuxtLink>
      </div>
    </div>

    <div class="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-wrap gap-1.5" role="group" aria-label="Filter by type">
        <button
          v-for="t in tags"
          :key="t"
          class="h-9 rounded-full px-4 text-[14px] font-medium transition-colors"
          :class="tag === t ? 'bg-ink text-paper' : 'bg-sand text-ink-soft hover:text-ink'"
          :aria-pressed="tag === t"
          @click="tag = t"
        >
          {{ t }}
        </button>
      </div>
      <label class="relative sm:w-72">
        <Search :size="17" class="absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
        <input v-model="query" type="search" class="input pl-10" placeholder="Search by name or ingredient" aria-label="Search recipes" />
      </label>
    </div>

    <div class="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      <RecipeCard v-for="r in shown" :key="r.id" :recipe="r" :in-plan="inMeal(r.id)" @toggle="toggle(r.id, r.title)" />
    </div>
    <p v-if="!shown.length" class="py-20 text-center text-muted">No recipes match. Try another word.</p>
  </div>
</template>
