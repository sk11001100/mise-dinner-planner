<script setup lang="ts">
import { analyzeStep, formatDuration, recipeInputSchema, recipeTimes, type RecipeInput, type RecipeStep } from '@mise/shared'
import { ArrowDown, ArrowUp, LoaderCircle, Plus, Trash2 } from 'lucide-vue-next'

const props = defineProps<{
  initial: RecipeInput
  /** The recipe's current photo, when editing */
  image?: string | null
  guessed?: string[]
  saving?: boolean
  submitLabel: string
  serverErrors?: Record<string, string>
}>()
const emit = defineEmits<{ save: [value: RecipeInput, photo: PhotoChange] }>()

const form = reactive<RecipeInput>(structuredClone(toRaw(props.initial)))
const photo = ref<PhotoChange>({ kind: 'keep' })
const tagsText = ref(form.tags.join(', '))
const guessed = ref(new Set(props.guessed ?? []))
const errors = ref<Record<string, string>>({})

watch(
  () => props.initial,
  (value) => {
    Object.assign(form, structuredClone(toRaw(value)))
    tagsText.value = form.tags.join(', ')
    guessed.value = new Set(props.guessed ?? [])
  },
)
watch(
  () => props.serverErrors,
  (value) => value && (errors.value = { ...value }),
)

const times = computed(() => recipeTimes(form.steps))
let counter = 0
const newStepId = () => `s${Date.now().toString(36)}${(counter++).toString(36)}`

function addStep() {
  form.steps.push({ id: newStepId(), text: '', minutes: 5, kind: 'active', resource: 'none', ovenTemp: null, flexMinutes: 30 })
}
function removeStep(i: number) {
  form.steps.splice(i, 1)
}
function moveStep(i: number, by: -1 | 1) {
  const j = i + by
  if (j < 0 || j >= form.steps.length) return
  const [step] = form.steps.splice(i, 1)
  form.steps.splice(j, 0, step!)
}
// Steps whose time and settings the cook has set by hand. Steps of a saved recipe count as set,
// so changing the wording of a saved step never overwrites its times.
const manual = new Set<string>(props.guessed === undefined ? props.initial.steps.map((s) => s.id) : [])

function touched(step: RecipeStep) {
  guessed.value.delete(step.id)
  manual.add(step.id)
}

/** While a step is typed, fill in its time, oven, hob and hands-on settings from the text. */
function readStepText(step: RecipeStep) {
  if (manual.has(step.id)) return
  const { timeFound, ...fields } = analyzeStep(step.text)
  Object.assign(step, fields)
  if (timeFound) guessed.value.delete(step.id)
}

function submit() {
  form.tags = tagsText.value
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
  const cleaned = { ...form, ingredients: form.ingredients.filter((i) => i.name.trim()) }
  const result = recipeInputSchema.safeParse(cleaned)
  if (!result.success) {
    errors.value = {}
    for (const issue of result.error.issues) errors.value[issue.path.join('.')] ??= issue.message
    toast('Some fields need attention.', 'error')
    return
  }
  errors.value = {}
  emit('save', result.data, photo.value)
}

const stepError = (i: number) => Object.entries(errors.value).find(([k]) => k.startsWith(`steps.${i}.`))?.[1]
</script>

<template>
  <form class="flex flex-col gap-6" novalidate @submit.prevent="submit">
    <section class="card grid gap-5 p-6 sm:grid-cols-2">
      <label class="field sm:col-span-2">
        <span class="field-label">Name</span>
        <input v-model="form.title" class="input" maxlength="90" placeholder="Grandma's lemon cake" />
        <span v-if="errors.title" class="error-text">{{ errors.title }}</span>
      </label>
      <PhotoField v-model="photo" :current="image ?? null" class="sm:col-span-2" />
      <label class="field sm:col-span-2">
        <span class="field-label">Short description</span>
        <textarea v-model="form.description" class="input" rows="2" maxlength="400" placeholder="One or two sentences about the dish" />
      </label>
      <label class="field">
        <span class="field-label">Serves</span>
        <input v-model.number="form.servings" type="number" min="1" max="40" class="input" />
      </label>
      <label class="field">
        <span class="field-label">Keeps once ready (minutes)</span>
        <input v-model.number="form.holdMinutes" type="number" min="0" max="240" class="input" />
        <span class="text-[12.5px] text-muted">How long it can wait, kept warm or covered, before serving.</span>
      </label>
      <label class="field sm:col-span-2">
        <span class="field-label">Tags</span>
        <input v-model="tagsText" class="input" placeholder="Main, Vegetarian" />
        <span class="text-[12.5px] text-muted">Separate with commas.</span>
      </label>
    </section>

    <section class="card p-6">
      <div class="flex items-center justify-between">
        <h2 class="text-[16px] font-semibold">Ingredients</h2>
        <button type="button" class="btn btn-ghost btn-sm" @click="form.ingredients.push({ quantity: '', name: '' })"><Plus :size="15" /> Add</button>
      </div>
      <ul class="mt-4 flex flex-col gap-2">
        <li v-for="(item, i) in form.ingredients" :key="i" class="grid grid-cols-[110px_1fr_40px] gap-2">
          <input v-model="item.quantity" class="input" placeholder="200 g" :aria-label="`Ingredient ${i + 1} amount`" />
          <input v-model="item.name" class="input" placeholder="plain flour" :aria-label="`Ingredient ${i + 1} name`" />
          <button type="button" class="grid size-11 place-items-center rounded-xl text-muted hover:bg-sand hover:text-ink" :aria-label="`Remove ingredient ${i + 1}`" @click="form.ingredients.splice(i, 1)">
            <Trash2 :size="16" />
          </button>
        </li>
      </ul>
    </section>

    <section class="card p-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-[16px] font-semibold">Steps</h2>
          <p class="text-[13px] text-muted">{{ formatDuration(times.total) }} in total, {{ formatDuration(times.active) }} hands-on</p>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" @click="addStep"><Plus :size="15" /> Add step</button>
      </div>
      <span v-if="errors.steps" class="error-text mt-2 block">{{ errors.steps }}</span>

      <ol class="mt-5 flex flex-col gap-3">
        <li
          v-for="(step, i) in form.steps"
          :key="step.id"
          class="rounded-2xl border p-4 transition-colors"
          :class="guessed.has(step.id) ? 'border-amber/60 bg-amber-soft/50' : 'border-line bg-paper/60'"
        >
          <div class="flex items-start gap-3">
            <span class="display pt-1 text-[26px] leading-none text-accent">{{ i + 1 }}</span>
            <div class="flex min-w-0 flex-1 flex-col gap-3">
              <textarea v-model="step.text" class="input" rows="2" :aria-label="`Step ${i + 1}`" placeholder="What happens in this step, e.g. Bake at 200°C for 30 minutes" @input="readStepText(step)" />
              <p v-if="guessed.has(step.id)" class="text-[13px] font-medium text-[#8a5d17]">No time was written for this step, so {{ step.minutes }} minutes was assumed. Check it.</p>
              <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" @input="touched(step)" @change="touched(step)">
                <label class="field">
                  <span class="field-label">Minutes</span>
                  <input v-model.number="step.minutes" type="number" min="1" max="720" class="input" />
                </label>
                <div class="field">
                  <span class="field-label">Who does the work</span>
                  <div class="grid h-11 grid-cols-2 rounded-xl bg-sand p-1" role="group">
                    <button type="button" class="rounded-lg text-[13.5px] font-medium" :class="step.kind === 'active' ? 'bg-card shadow-soft' : 'text-muted'" :aria-pressed="step.kind === 'active'" @click="(step.kind = 'active'), touched(step)">You</button>
                    <button type="button" class="rounded-lg text-[13.5px] font-medium" :class="step.kind === 'passive' ? 'bg-card shadow-soft' : 'text-muted'" :aria-pressed="step.kind === 'passive'" @click="(step.kind = 'passive'), touched(step)">Cooks itself</button>
                  </div>
                </div>
                <label class="field">
                  <span class="field-label">Uses</span>
                  <select v-model="step.resource" class="input">
                    <option value="none">Nothing special</option>
                    <option value="oven">The oven</option>
                    <option value="hob">A burner</option>
                  </select>
                </label>
                <label v-if="step.resource === 'oven'" class="field">
                  <span class="field-label">Oven °C</span>
                  <input v-model.number="step.ovenTemp" type="number" min="50" max="300" class="input" placeholder="200" />
                </label>
                <label v-if="i < form.steps.length - 1" class="field">
                  <span class="field-label">Can wait (minutes)</span>
                  <input v-model.number="step.flexMinutes" type="number" min="0" max="720" class="input" />
                </label>
              </div>
              <span v-if="stepError(i)" class="error-text">{{ stepError(i) }}</span>
            </div>
            <div class="flex flex-col gap-1">
              <button type="button" class="grid size-9 place-items-center rounded-lg text-muted hover:bg-sand hover:text-ink disabled:opacity-30" :disabled="i === 0" aria-label="Move up" @click="moveStep(i, -1)"><ArrowUp :size="16" /></button>
              <button type="button" class="grid size-9 place-items-center rounded-lg text-muted hover:bg-sand hover:text-ink disabled:opacity-30" :disabled="i === form.steps.length - 1" aria-label="Move down" @click="moveStep(i, 1)"><ArrowDown :size="16" /></button>
              <button type="button" class="grid size-9 place-items-center rounded-lg text-muted hover:bg-sand hover:text-accent-dark" aria-label="Remove step" @click="removeStep(i)"><Trash2 :size="16" /></button>
            </div>
          </div>
        </li>
      </ol>
    </section>

    <div class="flex justify-end">
      <button type="submit" class="btn btn-accent" :disabled="saving">
        <LoaderCircle v-if="saving" :size="17" class="animate-spin" /> {{ submitLabel }}
      </button>
    </div>
  </form>
</template>
