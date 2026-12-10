<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const notFound = computed(() => props.error.statusCode === 404)
useHead({ title: notFound.value ? 'Not found — Mise' : 'Something went wrong — Mise' })
</script>

<template>
  <NuxtLayout>
    <div class="mx-auto flex max-w-xl flex-col items-center px-5 py-28 text-center">
      <p class="display text-[96px] leading-none text-accent">{{ error.statusCode }}</p>
      <h1 class="display mt-4 text-[40px]">{{ notFound ? 'This page is not on the menu' : 'Something went wrong' }}</h1>
      <p class="mt-3 text-ink-soft">{{ notFound ? 'The page may have moved, or the link is wrong.' : 'Please try again in a moment.' }}</p>
      <button class="btn btn-primary mt-8" @click="clearError({ redirect: '/' })">Back to the start</button>
    </div>
  </NuxtLayout>
</template>
