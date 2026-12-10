<script setup lang="ts">
import { formatDuration, type RecipeStep } from '@mise/shared'
import { Flame, Hand, Heater, Hourglass } from 'lucide-vue-next'

defineProps<{ step: RecipeStep; compact?: boolean }>()
</script>

<template>
  <span class="inline-flex flex-wrap items-center gap-1.5 text-[12.5px] font-medium">
    <span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5" :class="step.kind === 'active' ? 'bg-accent-soft text-accent-dark' : 'bg-sage-soft text-sage'">
      <component :is="step.kind === 'active' ? Hand : Hourglass" :size="12.5" />
      {{ step.kind === 'active' ? 'Hands-on' : 'Hands-off' }}
    </span>
    <span v-if="step.resource === 'oven'" class="inline-flex items-center gap-1 rounded-full bg-amber-soft px-2 py-0.5 text-[#8a5d17]">
      <Heater :size="12.5" /> {{ step.ovenTemp ? `Oven ${step.ovenTemp}°C` : 'Oven' }}
    </span>
    <span v-else-if="step.resource === 'hob'" class="inline-flex items-center gap-1 rounded-full bg-amber-soft px-2 py-0.5 text-[#8a5d17]">
      <Flame :size="12.5" /> Hob
    </span>
    <span v-if="!compact" class="text-muted">{{ formatDuration(step.minutes) }}</span>
  </span>
</template>
