<!-- The split layout shared by the sign-in and sign-up pages. -->
<script setup lang="ts">
defineProps<{ title: string; subtitle: string }>()
</script>

<template>
  <div class="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-8 lg:grid-cols-2 lg:items-center lg:py-20">
    <div class="mx-auto w-full max-w-[420px]">
      <h1 class="display text-[46px] leading-tight">{{ title }}</h1>
      <p class="mt-2 text-[16px] text-ink-soft">{{ subtitle }}</p>
      <div class="mt-9">
        <slot />
      </div>
    </div>
    <DishImage name="kitchen-prep" alt="Ingredients prepared in small bowls on a clean kitchen worktop" size="lg" class="hidden aspect-[4/5] rounded-3xl lg:block" />
  </div>
</template>
