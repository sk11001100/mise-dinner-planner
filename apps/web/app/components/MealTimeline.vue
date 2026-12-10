<script setup lang="ts">
// The whole meal on one clock: a lane per dish, a bar per step.
// Solid bars need a cook's hands; striped bars cook by themselves.
import { atOffset, formatClock, formatDuration, stepKey, type Plan, type Recipe } from '@mise/shared'
import { Check, Flame, Heater } from 'lucide-vue-next'

const props = defineProps<{
  plan: Plan
  recipes: Recipe[]
  serveAt: string
  /** Minutes relative to serving, for the "now" line in cook mode */
  now?: number | null
  done?: Set<string>
  compact?: boolean
}>()

const span = computed(() => Math.max(15, -props.plan.startsAt))
const pos = (t: number) => ((t - props.plan.startsAt) / span.value) * 100

const lanes = computed(() =>
  props.recipes
    .map((recipe, index) => ({
      recipe,
      color: dishColor(index),
      steps: props.plan.steps
        .filter((s) => s.dishId === recipe.id)
        .map((s) => ({ ...s, step: recipe.steps[s.index]!, key: stepKey(s.dishId, s.stepId) })),
      unplaced: props.plan.warnings.some((w) => w.type === 'unplaced' && w.dishId === recipe.id),
    }))
    .filter((lane) => lane.steps.length || lane.unplaced),
)

/** Clock-aligned tick marks every 15, 30 or 60 minutes depending on the length of the meal. */
const ticks = computed(() => {
  const every = span.value <= 100 ? 15 : span.value <= 240 ? 30 : 60
  const serve = new Date(props.serveAt)
  const serveMinutes = serve.getHours() * 60 + serve.getMinutes()
  const out: { at: number; label: string }[] = []
  for (let t = Math.ceil(props.plan.startsAt); t <= 0; t++) {
    if ((((serveMinutes + t) % every) + every) % every === 0 && pos(t) > 11 && pos(t) < 84) {
      out.push({ at: t, label: formatClock(atOffset(props.serveAt, t)) })
    }
  }
  return out
})

const nowPos = computed(() => (props.now == null || props.now < props.plan.startsAt || props.now > 0 ? null : pos(props.now)))
</script>

<template>
  <div class="overflow-x-auto">
    <div class="min-w-[560px] [--label:128px] sm:[--label:200px]">
      <!-- Clock axis -->
      <div class="relative ml-[var(--label)] h-7 border-b border-line text-[12px] text-muted">
        <span class="absolute bottom-1.5 left-0 font-medium text-ink-soft">{{ formatClock(atOffset(serveAt, plan.startsAt)) }}</span>
        <span v-for="tick in ticks" :key="tick.at" class="absolute bottom-1.5 -translate-x-1/2 tabular-nums" :style="{ left: `${pos(tick.at)}%` }">{{ tick.label }}</span>
        <span class="absolute right-0 bottom-1.5 font-semibold text-accent">Serve {{ formatClock(new Date(serveAt)) }}</span>
      </div>

      <div class="relative">
        <!-- Grid lines, serve line and now line -->
        <div class="pointer-events-none absolute inset-y-0 right-0 left-[var(--label)]">
          <span v-for="tick in ticks" :key="tick.at" class="absolute inset-y-0 w-px bg-line/70" :style="{ left: `${pos(tick.at)}%` }" />
          <span class="absolute inset-y-0 right-0 w-0.5 rounded bg-accent/70" />
          <span v-if="nowPos !== null" class="absolute inset-y-0 z-10 w-0.5 bg-ink" :style="{ left: `${nowPos}%` }">
            <span class="absolute -top-1 -left-[5px] size-3 rounded-full bg-ink ring-2 ring-paper" />
          </span>
        </div>

        <div v-for="lane in lanes" :key="lane.recipe.id" class="flex items-center border-b border-line/60 last:border-b-0" :class="compact ? 'h-12' : 'h-16'">
          <div class="flex w-[var(--label)] shrink-0 items-center gap-2.5 pr-4">
            <span class="size-2.5 shrink-0 rounded-full" :style="{ background: lane.color }" />
            <span class="line-clamp-2 text-[13.5px] leading-tight font-medium" :title="lane.recipe.title">{{ lane.recipe.title }}</span>
          </div>
          <div class="relative h-full flex-1">
            <p v-if="lane.unplaced" class="absolute inset-y-0 left-2 flex items-center text-[13px] text-accent-dark">
              Does not fit before serving. Add a cook or start earlier.
            </p>
            <div
              v-for="s in lane.steps"
              :key="s.key"
              class="absolute top-1/2 flex -translate-y-1/2 items-center gap-1 overflow-hidden rounded-[7px] px-1.5 text-white transition-opacity"
              :class="[compact ? 'h-6' : 'h-8', s.step.kind === 'passive' && 'hatch', done?.has(s.key) && 'opacity-35']"
              :style="{
                left: `${pos(s.start)}%`,
                width: `max(5px, calc(${pos(s.end) - pos(s.start)}% - 2px))`,
                backgroundColor: s.step.kind === 'active' ? lane.color : `color-mix(in srgb, ${lane.color} 42%, white)`,
              }"
              :title="`${formatClock(atOffset(serveAt, s.start))} · ${s.step.text} (${formatDuration(s.step.minutes)})`"
            >
              <Check v-if="done?.has(s.key)" :size="14" class="shrink-0" />
              <Heater v-else-if="s.step.resource === 'oven'" :size="14" class="shrink-0 opacity-90" />
              <Flame v-else-if="s.step.resource === 'hob'" :size="14" class="shrink-0 opacity-90" />
              <span v-if="!compact && pos(s.end) - pos(s.start) > 9" class="truncate text-[12px] font-medium" :class="s.step.kind === 'passive' && 'text-ink/80'">
                {{ s.step.text }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div v-if="!compact" class="mt-4 ml-[var(--label)] flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] text-muted">
        <span class="inline-flex items-center gap-2"><span class="h-3 w-6 rounded-[4px] bg-ink-soft" /> Hands-on</span>
        <span class="inline-flex items-center gap-2"><span class="hatch h-3 w-6 rounded-[4px] bg-ink-soft/40" /> Cooks by itself</span>
        <span class="inline-flex items-center gap-1.5"><Heater :size="14" /> Oven</span>
        <span class="inline-flex items-center gap-1.5"><Flame :size="14" /> Hob</span>
      </div>
    </div>
  </div>
</template>
