<script setup lang="ts">
import { atOffset, DEFAULT_KITCHEN, formatClock, formatDuration, planMeal, type Recipe } from '@mise/shared'
import { ArrowRight, ClipboardPaste, Heater, MonitorSmartphone, Timer, Users } from 'lucide-vue-next'

usePageMeta({ title: 'Mise — every dish ready at the same moment' })

const { data: recipes } = await useRecipes()

// A real plan for a roast dinner, served at 7 pm, shown in the hero.
const demoSlugs = ['lemon-thyme-roast-chicken', 'crisp-rosemary-roast-potatoes', 'garlic-butter-green-beans', 'green-leaf-salad']
const demoRecipes = computed(() => demoSlugs.map((s) => recipes.value.find((r) => r.slug === s)).filter((r): r is Recipe => !!r))
const demoServe = (() => {
  const d = new Date()
  d.setHours(19, 0, 0, 0)
  return d.toISOString()
})()
const demoPlan = computed(() => planMeal(demoRecipes.value, DEFAULT_KITCHEN))
/** "Lemon and thyme roast chicken" → "Roast chicken" */
const shortName = (title: string) => {
  const words = title.split(' ').slice(-2).join(' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const { add, draft } = useDraft()
async function planThisDinner() {
  draft.value.recipeIds = []
  for (const r of demoRecipes.value) add(r.id)
  draft.value.title = 'Roast dinner'
  await navigateTo('/plan')
}

const features = [
  { icon: Heater, title: 'Knows your kitchen', text: 'One oven at one temperature, four burners, one pair of hands. The plan never asks for more than you have.' },
  { icon: Timer, title: 'Cook-along mode', text: 'A clear "do this now" screen with timers, a gentle chime for each step, and the screen kept awake.' },
  { icon: MonitorSmartphone, title: 'In sync on every screen', text: 'Tick a step on your phone and the tablet by the hob updates instantly. Cook together without shouting.' },
  { icon: ClipboardPaste, title: 'Bring any recipe', text: 'Paste a recipe from anywhere. Mise finds the steps, the times and the oven temperature for you.' },
]
</script>

<template>
  <div>
    <!-- Hero -->
    <section class="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-12 pb-20 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
      <div>
        <p class="eyebrow">Dinner, on time</p>
        <h1 class="display mt-4 text-[52px] leading-[1.02] sm:text-[68px]">
          Every dish ready at <em class="text-accent">the same moment.</em>
        </h1>
        <p class="mt-6 max-w-[46ch] text-[17px] leading-relaxed text-ink-soft">
          Choose your dishes and when you want to eat. Mise turns their recipes into one schedule for your kitchen, so the chicken is
          rested, the potatoes are crisp and the beans are still bright green when everyone sits down.
        </p>
        <div class="mt-9 flex flex-wrap gap-3">
          <NuxtLink to="/plan" class="btn btn-accent">Plan a meal <ArrowRight :size="17" /></NuxtLink>
          <NuxtLink to="/recipes" class="btn btn-ghost">Browse recipes</NuxtLink>
        </div>
        <p class="mt-6 text-[13.5px] text-muted">Free to use. No account needed to plan.</p>
      </div>

      <div class="relative">
        <DishImage name="hero-cooking" alt="A cook setting down a roast chicken beside rice and green beans, all ready at the same time" size="lg" class="aspect-[4/5] rounded-3xl sm:aspect-[5/5]" />
        <!-- A real schedule, computed by the planner. On wide screens it sits over the calm wall on
             the right of the photo, leaving the cook and the finished dishes in view. -->
        <div class="mt-4 rounded-2xl border border-line bg-card/95 p-4 shadow-lift backdrop-blur lg:absolute lg:top-[13%] lg:-right-6 lg:mt-0 lg:w-[300px]">
          <div class="flex items-baseline justify-between gap-2">
            <p class="text-[13px] font-semibold">Roast dinner for four</p>
            <p class="text-[12px] text-muted">Start {{ formatClock(atOffset(demoServe, demoPlan.startsAt)) }}</p>
          </div>
          <div class="mt-3 space-y-2">
            <div v-for="(r, i) in demoRecipes" :key="r.id" class="flex items-center gap-2.5">
              <span class="w-[92px] truncate text-[12px] text-ink-soft lg:w-[84px]">{{ shortName(r.title) }}</span>
              <div class="relative h-3.5 flex-1">
                <span
                  v-for="s in demoPlan.steps.filter((x) => x.dishId === r.id)"
                  :key="s.stepId"
                  class="absolute inset-y-0 rounded-[4px]"
                  :class="r.steps[s.index]!.kind === 'passive' && 'hatch'"
                  :style="{
                    left: `${((s.start - demoPlan.startsAt) / -demoPlan.startsAt) * 100}%`,
                    width: `calc(${((s.end - s.start) / -demoPlan.startsAt) * 100}% - 1px)`,
                    backgroundColor: r.steps[s.index]!.kind === 'active' ? dishColor(i) : `color-mix(in srgb, ${dishColor(i)} 42%, white)`,
                  }"
                />
              </div>
            </div>
          </div>
          <div class="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-[12px]">
            <span class="text-muted">{{ formatDuration(demoPlan.activeMinutes) }} hands-on</span>
            <span class="font-semibold text-accent">All ready at {{ formatClock(new Date(demoServe)) }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- How it works -->
    <section class="border-y border-line bg-card">
      <div class="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 md:grid-cols-3">
        <div v-for="(item, i) in [
          ['Pick your dishes', 'From the library or your own recipes. A main, a few sides, a pudding.'],
          ['Say when you eat', 'Set the serving time and how many cooks, burners and oven shelves you have.'],
          ['Follow the plan', 'Mise works backwards from serving time and tells you exactly what to do, minute by minute.'],
        ]" :key="i">
          <span class="display text-[44px] leading-none text-accent">{{ i + 1 }}</span>
          <h2 class="mt-4 text-[19px] font-semibold">{{ item[0] }}</h2>
          <p class="mt-2 text-[15px] leading-relaxed text-ink-soft">{{ item[1] }}</p>
        </div>
      </div>
    </section>

    <!-- Live example -->
    <section class="mx-auto max-w-6xl px-5 py-20 sm:px-8">
      <div class="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p class="eyebrow">A real plan</p>
          <h2 class="display mt-3 text-[40px] leading-tight sm:text-[48px]">Four dishes, one oven, one cook.</h2>
          <p class="mt-3 max-w-[56ch] text-[16px] text-ink-soft">
            The chicken and potatoes share the oven at 200°C. Prep happens while things roast, and the beans and salad are left to the
            last minutes, because they cannot wait.
          </p>
        </div>
        <button class="btn btn-primary" @click="planThisDinner">Plan this dinner <ArrowRight :size="17" /></button>
      </div>
      <div class="card mt-10 p-5 sm:p-7">
        <MealTimeline v-if="demoRecipes.length" :plan="demoPlan" :recipes="demoRecipes" :serve-at="demoServe" />
      </div>
    </section>

    <!-- Features -->
    <section class="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
      <div class="grid gap-5 sm:grid-cols-2">
        <div v-for="f in features" :key="f.title" class="card p-7">
          <span class="grid size-11 place-items-center rounded-xl bg-accent-soft text-accent-dark"><component :is="f.icon" :size="21" /></span>
          <h3 class="mt-5 text-[18px] font-semibold">{{ f.title }}</h3>
          <p class="mt-2 text-[15px] leading-relaxed text-ink-soft">{{ f.text }}</p>
        </div>
      </div>
    </section>

    <!-- Closing -->
    <section class="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
      <div class="relative overflow-hidden rounded-3xl">
        <DishImage name="table-ready" alt="A dinner table with roast chicken, rice, green beans and salad, all served hot" size="lg" class="aspect-[16/9] sm:aspect-[21/9]" />
        <div class="absolute inset-0 bg-gradient-to-r from-ink/75 via-ink/35 to-transparent" />
        <div class="absolute inset-0 flex flex-col justify-center gap-5 p-8 text-paper sm:p-14">
          <h2 class="display max-w-[16ch] text-[38px] leading-tight sm:text-[54px]">Sit down with everyone else.</h2>
          <div class="flex flex-wrap gap-3">
            <NuxtLink to="/plan" class="btn bg-paper text-ink hover:bg-white">Plan a meal <ArrowRight :size="17" /></NuxtLink>
            <NuxtLink to="/sign-up" class="btn text-paper shadow-[inset_0_0_0_1px_rgb(250_248_244/0.5)] hover:bg-white/10">
              <Users :size="17" /> Create a free account
            </NuxtLink>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
