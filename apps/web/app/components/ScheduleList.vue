<script setup lang="ts">
// The plan read as instructions: what to do, in order, at what time.
import { atOffset, formatClock, stepKey, type Plan, type Recipe } from '@mise/shared'

const props = defineProps<{ plan: Plan; recipes: Recipe[]; serveAt: string }>()

const rows = computed(() => {
  const index = new Map(props.recipes.map((r, i) => [r.id, i]))
  return props.plan.steps.map((s) => {
    const recipe = props.recipes[index.get(s.dishId) ?? 0]!
    return {
      key: stepKey(s.dishId, s.stepId),
      time: formatClock(atOffset(props.serveAt, s.start)),
      recipe,
      color: dishColor(index.get(s.dishId) ?? 0),
      step: recipe.steps[s.index]!,
    }
  })
})
</script>

<template>
  <ol class="divide-y divide-line">
    <li v-for="row in rows" :key="row.key" class="grid grid-cols-[64px_1fr] gap-4 py-3.5">
      <time class="pt-0.5 text-[14px] font-semibold tabular-nums">{{ row.time }}</time>
      <div class="flex flex-col gap-1.5">
        <p class="flex items-center gap-2 text-[12.5px] font-medium text-muted">
          <span class="size-2 rounded-full" :style="{ background: row.color }" />
          {{ row.recipe.title }}
        </p>
        <p class="text-[15px] leading-snug">{{ row.step.text }}</p>
        <StepMeta :step="row.step" />
      </div>
    </li>
    <li class="grid grid-cols-[64px_1fr] gap-4 py-3.5">
      <time class="text-[14px] font-semibold text-accent tabular-nums">{{ formatClock(new Date(serveAt)) }}</time>
      <p class="text-[15px] font-semibold text-accent">Everything is ready. Serve.</p>
    </li>
  </ol>
</template>
