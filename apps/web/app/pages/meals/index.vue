<script setup lang="ts">
import type { MealListItem } from '@mise/shared'
import { CalendarDays, ChefHat, Plus, Trash2 } from 'lucide-vue-next'

definePageMeta({ middleware: 'signed-in' })
useHead({ title: 'My meals — Mise' })

const api = useApi()
const { data: meals, refresh } = await useAsyncData('meals', () => api<MealListItem[]>('/api/meals'), { default: () => [] as MealListItem[] })

const now = Date.now()
const upcoming = computed(() => meals.value.filter((m) => new Date(m.serveAt).getTime() >= now - 3 * 3600_000).reverse())
const past = computed(() => meals.value.filter((m) => new Date(m.serveAt).getTime() < now - 3 * 3600_000))

const dateLabel = (iso: string) =>
  new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(new Date(iso))

async function destroy(meal: MealListItem) {
  if (!confirm(`Delete "${meal.title}"?`)) return
  try {
    await api(`/api/meals/${meal.id}`, { method: 'DELETE' })
    const { draft, reset } = useDraft()
    if (draft.value.mealId === meal.id) reset()
    await refresh()
    toast('Meal deleted.')
  } catch (error) {
    toast(readError(error).message, 'error')
  }
}
</script>

<template>
  <div class="mx-auto max-w-6xl px-5 py-12 sm:px-8">
    <div class="flex flex-wrap items-end justify-between gap-6">
      <div>
        <p class="eyebrow">Saved</p>
        <h1 class="display mt-3 text-[48px] leading-tight sm:text-[56px]">My meals</h1>
      </div>
      <NuxtLink to="/plan" class="btn btn-primary"><Plus :size="17" /> Plan a meal</NuxtLink>
    </div>

    <div v-if="!meals.length" class="card mt-10 flex flex-col items-center px-6 py-20 text-center">
      <span class="grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent-dark"><CalendarDays :size="26" /></span>
      <h2 class="display mt-5 text-[30px]">No saved meals yet</h2>
      <p class="mt-2 max-w-[40ch] text-ink-soft">Plan a meal and press Save. It will appear here, ready to cook on any device.</p>
    </div>

    <template v-for="group in [{ title: 'Coming up', items: upcoming }, { title: 'Earlier', items: past }]" :key="group.title">
      <section v-if="group.items.length" class="mt-10">
        <h2 class="text-[13px] font-semibold tracking-[0.12em] text-muted uppercase">{{ group.title }}</h2>
        <div class="mt-4 grid gap-4 md:grid-cols-2">
          <article v-for="meal in group.items" :key="meal.id" class="card flex flex-col gap-5 p-5">
            <div class="flex gap-1.5">
              <DishImage v-for="r in meal.recipes.slice(0, 4)" :key="r.id" :name="r.image" :alt="r.title" size="sm" class="aspect-square flex-1 rounded-xl" />
              <div v-if="meal.recipes.length > 4" class="grid aspect-square flex-1 place-items-center rounded-xl bg-sand text-[14px] font-semibold text-ink-soft">
                +{{ meal.recipes.length - 4 }}
              </div>
            </div>
            <div>
              <h3 class="text-[19px] font-semibold">{{ meal.title }}</h3>
              <p class="mt-1 text-[14px] text-ink-soft">{{ dateLabel(meal.serveAt) }}</p>
              <p class="mt-1 text-[13.5px] text-muted">{{ meal.recipes.map((r) => r.title).join(' · ') }}</p>
            </div>
            <div class="mt-auto flex flex-wrap gap-2">
              <NuxtLink :to="`/cook/${meal.id}`" class="btn btn-accent btn-sm"><ChefHat :size="16" /> Cook</NuxtLink>
              <NuxtLink :to="{ path: '/plan', query: { meal: meal.id } }" class="btn btn-ghost btn-sm">Open plan</NuxtLink>
              <button class="btn btn-sm ml-auto text-muted hover:text-accent-dark" :aria-label="`Delete ${meal.title}`" @click="destroy(meal)"><Trash2 :size="16" /></button>
            </div>
          </article>
        </div>
      </section>
    </template>
  </div>
</template>
