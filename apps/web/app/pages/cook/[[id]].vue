<script setup lang="ts">
import { atOffset, formatClock, formatDuration, planMeal, stepKey, type CookState, type Kitchen, type MealDetail, type Recipe } from '@mise/shared'
import { useIntervalFn, useWakeLock } from '@vueuse/core'
import { ArrowLeft, Bell, BellOff, Check, Clock, PartyPopper, Play, RotateCcw, Sun, Wifi, WifiOff } from 'lucide-vue-next'

definePageMeta({ layout: 'kitchen' })

const route = useRoute()
const api = useApi()
const mealId = typeof route.params.id === 'string' && route.params.id ? route.params.id : null

// ---- What is being cooked ------------------------------------------------------------

const { draft, loadMeal } = useDraft()
const meal = ref<MealDetail | null>(null)
const loadFailed = ref(false)

if (mealId) {
  try {
    meal.value = await api<MealDetail>(`/api/meals/${mealId}`)
  } catch (error) {
    loadFailed.value = true
    if ((error as { statusCode?: number }).statusCode === 401) await navigateTo({ path: '/sign-in', query: { next: route.fullPath } })
  }
}

const { data: library } = await useRecipes()
const recipes = computed<Recipe[]>(() => {
  if (meal.value) return meal.value.recipes
  const byId = new Map(library.value.map((r) => [r.id, r]))
  return draft.value.recipeIds.map((id) => byId.get(id)).filter((r): r is Recipe => !!r)
})
const kitchen = computed<Kitchen>(() => meal.value?.kitchen ?? draft.value.kitchen)
const title = computed(() => meal.value?.title ?? draft.value.title)
const plan = computed(() => planMeal(recipes.value, kitchen.value))

useHead({ title: computed(() => `Cooking: ${title.value} — Mise`) })

// ---- Shared state: serving time and ticked steps ------------------------------------

const serveAt = ref(meal.value?.serveAt ?? draft.value.serveAt)
const done = ref(new Set<string>(meal.value?.doneSteps ?? []))

// Unsaved meals keep their ticks in this browser only.
const LOCAL_KEY = `mise.cook.${draft.value.recipeIds.join(',')}`
if (!mealId && import.meta.client) {
  try {
    done.value = new Set(JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]'))
  } catch {
    // Storage blocked: start with nothing ticked.
  }
  watch(done, (value) => {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify([...value]))
    } catch {
      // ignore
    }
  })
}

function applyState(state: CookState) {
  serveAt.value = state.serveAt
  done.value = new Set(state.doneSteps)
}
const { status, send } = useCookSync(mealId, applyState)

function toggle(key: string) {
  const next = new Set(done.value)
  const isDone = !next.has(key)
  if (isDone) next.add(key)
  else next.delete(key)
  done.value = next
  void send({ type: 'toggle', stepKey: key, done: isDone })
}

function setServeAt(date: Date) {
  serveAt.value = date.toISOString()
  if (mealId && meal.value) meal.value.serveAt = serveAt.value
  else draft.value.serveAt = serveAt.value
  void send({ type: 'shift', serveAt: serveAt.value })
}
const startNow = () => setServeAt(new Date(Math.ceil((Date.now() - plan.value.startsAt * 60_000) / 60_000) * 60_000))
const delay = (minutes: number) => setServeAt(new Date(new Date(serveAt.value).getTime() + minutes * 60_000))

function startOver() {
  if (!confirm('Untick every step and start again?')) return
  done.value = new Set()
  void send({ type: 'reset' })
}

// ---- The clock ---------------------------------------------------------------------

const now = ref(Date.now())
useIntervalFn(() => (now.value = Date.now()), 1000)

const steps = computed(() => {
  const serve = new Date(serveAt.value).getTime()
  const index = new Map(recipes.value.map((r, i) => [r.id, i]))
  return plan.value.steps.map((s) => {
    const i = index.get(s.dishId) ?? 0
    const recipe = recipes.value[i]!
    return {
      key: stepKey(s.dishId, s.stepId),
      recipe,
      color: dishColor(i),
      step: recipe.steps[s.index]!,
      startMs: serve + s.start * 60_000,
      endMs: serve + s.end * 60_000,
    }
  })
})

const open = computed(() => steps.value.filter((s) => !done.value.has(s.key)))
// Steps that need doing now. Hands-on work comes first, since that is what the cook must do;
// hands-off steps (roasting, resting) follow as running timers.
const due = computed(() =>
  open.value
    .filter((s) => s.startMs <= now.value)
    .sort((a, b) => (a.step.kind === b.step.kind ? a.startMs - b.startMs : a.step.kind === 'active' ? -1 : 1)),
)
const upNext = computed(() => open.value.filter((s) => s.startMs > now.value).slice(0, 4))
const serveMs = computed(() => new Date(serveAt.value).getTime())
const startMs = computed(() => serveMs.value + plan.value.startsAt * 60_000)
const notStarted = computed(() => now.value < startMs.value && done.value.size === 0)
const finished = computed(() => steps.value.length > 0 && open.value.length === 0)
const nowOffset = computed(() => (now.value - serveMs.value) / 60_000)

function countdown(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}
const progress = (s: { startMs: number; endMs: number }) => Math.min(1, Math.max(0, (now.value - s.startMs) / (s.endMs - s.startMs)))

// ---- Chime when a step becomes due, and keep the screen on --------------------------

const chime = useChime()
const dueKeys = computed(() => due.value.map((s) => s.key).join('|'))
watch(dueKeys, (next, previous) => {
  const before = new Set(previous?.split('|'))
  if (next.split('|').some((k) => k && !before.has(k))) chime.play()
})

const wakeLock = useWakeLock()
onMounted(() => {
  if (wakeLock.isSupported.value) void wakeLock.request('screen').catch(() => undefined)
})
</script>

<template>
  <div class="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 pt-5 pb-10 sm:px-8">
    <!-- Top bar -->
    <header class="flex flex-wrap items-center gap-x-3 gap-y-3">
      <NuxtLink :to="mealId ? { path: '/plan', query: { meal: mealId } } : '/plan'" class="grid size-10 shrink-0 place-items-center rounded-full bg-sand hover:bg-line" aria-label="Back to the plan">
        <ArrowLeft :size="18" />
      </NuxtLink>
      <div class="min-w-0 flex-1">
        <h1 class="truncate text-[17px] font-semibold">{{ title }}</h1>
        <p class="text-[13.5px] whitespace-nowrap text-muted">Serve at {{ formatClock(new Date(serveAt)) }}</p>
      </div>
      <span class="display text-[34px] leading-none tabular-nums sm:order-last">{{ formatClock(new Date(now)) }}</span>
      <!-- On a phone the status badges sit on their own row -->
      <div class="flex w-full flex-wrap items-center gap-2 sm:w-auto">
      <span
        class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-medium"
        :class="status === 'live' ? 'bg-sage-soft text-sage' : status === 'local' ? 'bg-sand text-muted' : 'bg-amber-soft text-[#8a5d17]'"
        :title="status === 'local' ? 'Save the meal to sync it across devices' : ''"
      >
        <component :is="status === 'offline' ? WifiOff : Wifi" :size="14" />
        {{ status === 'live' ? 'Synced live' : status === 'connecting' ? 'Connecting' : status === 'offline' ? 'Reconnecting' : 'This device only' }}
      </span>
      <span v-if="wakeLock.isActive.value" class="hidden items-center gap-1.5 rounded-full bg-sand px-3 py-1.5 text-[12.5px] font-medium text-muted sm:inline-flex">
        <Sun :size="14" /> Screen stays on
      </span>
      <button
        class="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium"
        :class="chime.enabled.value ? 'bg-ink text-paper' : 'bg-sand text-ink-soft'"
        :aria-pressed="chime.enabled.value"
        @click="chime.enabled.value ? chime.disable() : chime.enable()"
      >
        <component :is="chime.enabled.value ? Bell : BellOff" :size="15" /> Chime
      </button>
      </div>
    </header>

    <div v-if="loadFailed" class="card mt-10 p-10 text-center">
      <h2 class="display text-[30px]">This meal could not be opened</h2>
      <NuxtLink to="/meals" class="btn btn-primary mt-6">My meals</NuxtLink>
    </div>

    <div v-else-if="!recipes.length" class="card mt-10 p-10 text-center">
      <h2 class="display text-[30px]">Nothing to cook yet</h2>
      <p class="mt-2 text-ink-soft">Add some dishes to your meal first.</p>
      <NuxtLink to="/plan" class="btn btn-primary mt-6">Plan a meal</NuxtLink>
    </div>

    <template v-else>
      <!-- Before the first step -->
      <section v-if="notStarted" class="mt-8 rounded-3xl bg-ink p-8 text-paper sm:p-10">
        <p class="text-[14px] font-medium text-paper/70">First step</p>
        <p class="display mt-2 text-[44px] leading-tight sm:text-[56px]">
          Start at {{ formatClock(new Date(startMs)) }}
          <span class="text-paper/60">· in {{ formatDuration((startMs - now) / 60_000) }}</span>
        </p>
        <p class="mt-3 max-w-[52ch] text-[16px] text-paper/75">{{ steps[0]?.recipe.title }}: {{ steps[0]?.step.text }}</p>
        <div class="mt-7 flex flex-wrap gap-3">
          <button class="btn bg-accent text-white hover:bg-accent-dark" @click="startNow"><Play :size="17" /> Start now instead</button>
          <span class="self-center text-[14px] text-paper/70">Dinner would then be ready at {{ formatClock(new Date(Date.now() - plan.startsAt * 60_000)) }}.</span>
        </div>
      </section>

      <!-- Finished -->
      <section v-else-if="finished" class="mt-8 flex flex-col items-center rounded-3xl bg-sage-soft p-12 text-center">
        <PartyPopper :size="34" class="text-sage" />
        <h2 class="display mt-4 text-[48px] leading-tight">Everything is ready.</h2>
        <p class="mt-2 text-[17px] text-ink-soft">Serve, sit down and enjoy it.</p>
        <button class="btn btn-ghost mt-6" @click="startOver"><RotateCcw :size="16" /> Cook it again</button>
      </section>

      <!-- Due now -->
      <section v-if="due.length" class="mt-8 flex flex-col gap-3" aria-live="polite">
        <h2 class="text-[13px] font-semibold tracking-[0.12em] text-accent uppercase">Now</h2>
        <article
          v-for="(s, i) in due"
          :key="s.key"
          class="flex flex-col gap-5 rounded-3xl border bg-card p-6 sm:flex-row sm:items-center sm:p-7"
          :class="i === 0 ? 'border-ink shadow-lift' : 'border-line'"
        >
          <div class="min-w-0 flex-1">
            <p class="flex items-center gap-2 text-[13.5px] font-medium text-muted">
              <span class="size-2.5 rounded-full" :style="{ background: s.color }" /> {{ s.recipe.title }}
            </p>
            <p class="mt-2 leading-snug" :class="i === 0 ? 'text-[24px] font-medium sm:text-[28px]' : 'text-[18px]'">{{ s.step.text }}</p>
            <div class="mt-3"><StepMeta :step="s.step" /></div>
            <div class="mt-4 h-1.5 overflow-hidden rounded-full bg-sand">
              <div class="h-full rounded-full transition-[width] duration-1000 ease-linear" :style="{ width: `${progress(s) * 100}%`, background: s.color }" />
            </div>
          </div>
          <div class="flex items-center gap-4 sm:flex-col sm:items-end">
            <p v-if="now < s.endMs" class="display text-[40px] leading-none tabular-nums">{{ countdown(s.endMs - now) }}</p>
            <p v-else class="text-[15px] font-semibold text-accent-dark">Should be done</p>
            <button class="btn ml-auto sm:ml-0" :class="i === 0 ? 'btn-primary' : 'btn-ghost'" @click="toggle(s.key)"><Check :size="17" /> Done</button>
          </div>
        </article>
      </section>

      <!-- A gap between steps -->
      <section v-if="!notStarted && !finished && !due.length && upNext[0]" class="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-3xl bg-sage-soft px-7 py-6">
        <div class="flex-1">
          <p class="text-[14px] font-medium text-sage">Nothing to do right now</p>
          <p class="display mt-1 text-[34px] leading-tight">Next step in {{ formatDuration(Math.ceil((upNext[0].startMs - now) / 60_000)) }}</p>
        </div>
        <p class="max-w-[42ch] text-[15px] text-ink-soft">{{ upNext[0].recipe.title }}: {{ upNext[0].step.text }}</p>
      </section>

      <!-- Up next -->
      <section v-if="upNext.length" class="mt-8">
        <h2 class="text-[13px] font-semibold tracking-[0.12em] text-muted uppercase">Up next</h2>
        <ul class="mt-3 divide-y divide-line rounded-3xl border border-line bg-card">
          <li v-for="s in upNext" :key="s.key" class="flex items-center gap-4 px-5 py-4">
            <div class="w-20 shrink-0">
              <p class="text-[15px] font-semibold tabular-nums">{{ formatClock(new Date(s.startMs)) }}</p>
              <p class="text-[12.5px] text-muted">in {{ formatDuration(Math.ceil((s.startMs - now) / 60_000)) }}</p>
            </div>
            <div class="min-w-0 flex-1">
              <p class="flex items-center gap-2 text-[12.5px] font-medium text-muted"><span class="size-2 rounded-full" :style="{ background: s.color }" /> {{ s.recipe.title }}</p>
              <p class="mt-0.5 text-[15px] leading-snug">{{ s.step.text }}</p>
            </div>
            <button class="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-sand hover:text-ink" :aria-label="`Mark done early: ${s.step.text}`" @click="toggle(s.key)">
              <Check :size="17" />
            </button>
          </li>
        </ul>
      </section>

      <!-- Whole plan -->
      <section class="mt-8 rounded-3xl border border-line bg-card p-5 sm:p-6">
        <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 class="text-[16px] font-semibold">Whole meal</h2>
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1.5 text-[13px] text-muted"><Clock :size="14" /> Running late?</span>
            <button class="btn btn-ghost btn-sm" @click="delay(5)">+5 min</button>
            <button class="btn btn-ghost btn-sm" @click="delay(15)">+15 min</button>
            <button class="btn btn-sm text-muted hover:text-ink" @click="startOver"><RotateCcw :size="15" /> Reset</button>
          </div>
        </div>
        <MealTimeline :plan="plan" :recipes="recipes" :serve-at="serveAt" :now="nowOffset" :done="done" compact />
      </section>
    </template>
  </div>
</template>
