<script setup lang="ts">
import { Minus, Plus } from 'lucide-vue-next'

const props = defineProps<{ label: string; min: number; max: number; hint?: string }>()
const model = defineModel<number>({ required: true })

const set = (v: number) => (model.value = Math.min(props.max, Math.max(props.min, v)))
</script>

<template>
  <div class="flex items-center justify-between gap-3">
    <div>
      <p class="text-[14px] font-medium">{{ label }}</p>
      <p v-if="hint" class="text-[12.5px] text-muted">{{ hint }}</p>
    </div>
    <div class="flex items-center rounded-full bg-sand p-1" role="group" :aria-label="label">
      <button class="grid size-8 place-items-center rounded-full transition-colors hover:bg-card disabled:opacity-30" :disabled="model <= min" :aria-label="`Fewer ${label.toLowerCase()}`" @click="set(model - 1)">
        <Minus :size="15" />
      </button>
      <output class="w-8 text-center text-[15px] font-semibold tabular-nums" aria-live="polite">{{ model }}</output>
      <button class="grid size-8 place-items-center rounded-full transition-colors hover:bg-card disabled:opacity-30" :disabled="model >= max" :aria-label="`More ${label.toLowerCase()}`" @click="set(model + 1)">
        <Plus :size="15" />
      </button>
    </div>
  </div>
</template>
