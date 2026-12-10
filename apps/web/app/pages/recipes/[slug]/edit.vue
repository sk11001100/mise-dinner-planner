<script setup lang="ts">
import type { Recipe, RecipeInput } from '@mise/shared'
import { ArrowLeft } from 'lucide-vue-next'

definePageMeta({ middleware: 'signed-in' })

const route = useRoute()
const api = useApi()
const user = useUser()

const { data: recipe } = await useAsyncData(`recipe:${route.params.slug}`, () => api<Recipe>(`/api/recipes/${route.params.slug}`))
if (!recipe.value || recipe.value.authorId !== user.value?.id) {
  throw createError({ statusCode: 404, statusMessage: 'Recipe not found', fatal: true })
}
useHead({ title: `Edit ${recipe.value.title} — Mise` })

const initial = computed<RecipeInput>(() => {
  const { title, description, servings, holdMinutes, tags, ingredients, steps } = recipe.value!
  return { title, description, servings, holdMinutes, tags, ingredients, steps }
})

const saving = ref(false)
const serverErrors = ref<Record<string, string>>()

async function save(value: RecipeInput, photo: PhotoChange) {
  saving.value = true
  try {
    let updated = await api<Recipe>(`/api/recipes/${recipe.value!.id}`, { method: 'PUT', body: value })
    updated = (await applyPhotoChange<Recipe>(updated.id, photo)) ?? updated
    recipe.value = updated
    // The recipe page was loaded before the change; fetch it again when it opens.
    clearNuxtData(`recipe:${updated.slug}`)
    await refreshNuxtData('recipes')
    toast('Changes saved.')
    await navigateTo(`/recipes/${updated.slug}`)
  } catch (error) {
    const { message, fields } = readError(error, 'The changes could not be saved.')
    serverErrors.value = fields
    toast(message, 'error')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div v-if="recipe" class="mx-auto max-w-4xl px-5 py-10 sm:px-8">
    <NuxtLink :to="`/recipes/${recipe.slug}`" class="inline-flex items-center gap-1.5 text-[14px] font-medium text-ink-soft hover:text-ink"><ArrowLeft :size="16" /> Back to recipe</NuxtLink>
    <h1 class="display mt-5 mb-8 text-[46px] leading-tight">Edit recipe</h1>
    <RecipeEditor :initial="initial" :image="recipe.image" :saving="saving" :server-errors="serverErrors" submit-label="Save changes" @save="save" />
  </div>
</template>
