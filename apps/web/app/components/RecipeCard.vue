<script setup lang="ts">
import { formatDuration, recipeTimes, type Recipe } from '@mise/shared'
import { Check, Clock, Hand, Plus } from 'lucide-vue-next'

const props = defineProps<{ recipe: Recipe; inPlan?: boolean }>()
defineEmits<{ toggle: [] }>()

const times = computed(() => recipeTimes(props.recipe.steps))
</script>

<template>
  <article class="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-card transition-shadow hover:shadow-soft">
    <NuxtLink :to="`/recipes/${recipe.slug}`" class="block">
      <DishImage :name="recipe.image" :alt="recipe.title" class="aspect-[4/3] transition-transform duration-500 group-hover:scale-[1.02]" />
    </NuxtLink>
    <div class="flex flex-1 flex-col gap-3 p-4">
      <div class="flex flex-wrap gap-1.5">
        <span v-for="tag in recipe.tags.slice(0, 2)" :key="tag" class="text-[12px] font-medium text-muted">{{ tag }}</span>
      </div>
      <h3 class="text-[16.5px] leading-snug font-semibold">
        <NuxtLink :to="`/recipes/${recipe.slug}`" class="hover:underline hover:underline-offset-4">{{ recipe.title }}</NuxtLink>
      </h3>
      <div class="mt-auto flex items-center justify-between gap-3 pt-1">
        <div class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-soft">
          <span class="inline-flex items-center gap-1 whitespace-nowrap" title="Total time"><Clock :size="14" /> {{ formatDuration(times.total) }}</span>
          <span class="inline-flex items-center gap-1 whitespace-nowrap text-muted" title="Hands-on time"><Hand :size="14" /> {{ formatDuration(times.active) }}</span>
        </div>
        <button
          class="btn btn-sm !h-8 !px-3"
          :class="inPlan ? 'bg-sage-soft text-sage' : 'btn-ghost'"
          :aria-pressed="inPlan"
          :aria-label="inPlan ? `Remove ${recipe.title} from the meal` : `Add ${recipe.title} to the meal`"
          @click="$emit('toggle')"
        >
          <component :is="inPlan ? Check : Plus" :size="15" />
          {{ inPlan ? 'In meal' : 'Add' }}
        </button>
      </div>
    </div>
  </article>
</template>
