<script setup lang="ts">
import type { ParsedRecipe, Recipe, RecipeInput } from '@mise/shared'
import { ArrowLeft, ClipboardPaste, LoaderCircle, PenLine } from 'lucide-vue-next'

definePageMeta({ middleware: 'signed-in' })
useHead({ title: 'Add a recipe — Mise' })

const api = useApi()
const mode = ref<'paste' | 'write'>('paste')
const text = ref('')
const reading = ref(false)
const saving = ref(false)
const serverErrors = ref<Record<string, string>>()

const blank = (): RecipeInput => ({ title: '', description: '', servings: 4, holdMinutes: 10, tags: [], ingredients: [{ quantity: '', name: '' }], steps: [] })
const initial = ref<RecipeInput>(blank())
const guessed = ref<string[]>([])
const ready = ref(false)

const example = `Lemon drizzle cake
Serves 8

Ingredients
225 g soft butter
225 g caster sugar
4 eggs
225 g self-raising flour
2 lemons, zested and juiced

Method
1. Heat the oven to 180°C and line a loaf tin.
2. Beat the butter and sugar until pale and fluffy, about 5 minutes.
3. Beat in the eggs one at a time, then fold in the flour and lemon zest.
4. Bake for 45–50 minutes until a skewer comes out clean.
5. Pour over the lemon juice mixed with sugar and leave to cool for 20 minutes.`

async function read() {
  reading.value = true
  try {
    const parsed = await api<ParsedRecipe>('/api/recipes/parse', { method: 'POST', body: { text: text.value } })
    initial.value = {
      ...blank(),
      title: parsed.title,
      servings: parsed.servings ?? 4,
      ingredients: parsed.ingredients.length ? parsed.ingredients : [{ quantity: '', name: '' }],
      steps: parsed.steps,
    }
    guessed.value = parsed.guessed
    ready.value = true
    toast(`Found ${parsed.steps.length} steps and ${parsed.ingredients.length} ingredients. Check them below.`)
  } catch (error) {
    toast(readError(error, 'The recipe could not be read.').message, 'error')
  } finally {
    reading.value = false
  }
}

function writeOwn() {
  mode.value = 'write'
  initial.value = blank()
  guessed.value = []
  ready.value = true
}

async function save(value: RecipeInput, photo: PhotoChange) {
  saving.value = true
  try {
    const recipe = await api<Recipe>('/api/recipes', { method: 'POST', body: value })
    try {
      await applyPhotoChange<Recipe>(recipe.id, photo)
    } catch (error) {
      // The recipe itself is saved; say so, and let the cook add the photo from the edit page.
      toast(`Recipe saved, but the photo was not: ${readError(error).message}`, 'error')
    }
    await refreshNuxtData('recipes')
    toast('Recipe saved.')
    await navigateTo(`/recipes/${recipe.slug}`)
  } catch (error) {
    const { message, fields } = readError(error, 'The recipe could not be saved.')
    serverErrors.value = fields
    toast(message, 'error')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-4xl px-5 py-10 sm:px-8">
    <NuxtLink to="/recipes" class="inline-flex items-center gap-1.5 text-[14px] font-medium text-ink-soft hover:text-ink"><ArrowLeft :size="16" /> All recipes</NuxtLink>
    <h1 class="display mt-5 text-[46px] leading-tight">Add a recipe</h1>
    <p class="mt-2 max-w-[56ch] text-[16px] text-ink-soft">
      Paste a recipe from a website, a message or your notes. Mise works out the steps, how long each takes and what needs the oven.
    </p>

    <div class="mt-8 grid grid-cols-2 gap-1 rounded-full bg-sand p-1 sm:w-[380px]" role="group" aria-label="How to add">
      <button class="flex h-10 items-center justify-center gap-2 rounded-full text-[14px] font-medium" :class="mode === 'paste' ? 'bg-card shadow-soft' : 'text-muted'" :aria-pressed="mode === 'paste'" @click="mode = 'paste'">
        <ClipboardPaste :size="16" /> Paste a recipe
      </button>
      <button class="flex h-10 items-center justify-center gap-2 rounded-full text-[14px] font-medium" :class="mode === 'write' ? 'bg-card shadow-soft' : 'text-muted'" :aria-pressed="mode === 'write'" @click="writeOwn">
        <PenLine :size="16" /> Write it myself
      </button>
    </div>

    <section v-if="mode === 'paste'" class="card mt-6 p-6">
      <label class="field">
        <span class="field-label">Recipe text</span>
        <textarea v-model="text" class="input min-h-[240px] font-mono text-[13.5px]" placeholder="Paste the whole recipe here: name, ingredients and method." />
      </label>
      <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button class="text-[13.5px] font-medium text-accent hover:underline" @click="text = example">Try an example</button>
        <button class="btn btn-primary" :disabled="text.trim().length < 10 || reading" @click="read">
          <LoaderCircle v-if="reading" :size="17" class="animate-spin" /> Read recipe
        </button>
      </div>
    </section>

    <div v-if="ready" class="mt-8">
      <RecipeEditor :initial="initial" :guessed="guessed" :saving="saving" :server-errors="serverErrors" submit-label="Save recipe" @save="save" />
    </div>
  </div>
</template>
