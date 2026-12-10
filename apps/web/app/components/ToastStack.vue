<script setup lang="ts">
const toasts = useToasts()
</script>

<template>
  <div class="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex flex-col items-center gap-2 px-4" aria-live="polite">
    <TransitionGroup
      enter-from-class="opacity-0 translate-y-2"
      leave-to-class="opacity-0"
      enter-active-class="transition duration-200"
      leave-active-class="transition duration-200"
    >
      <div
        v-for="t in toasts"
        :key="t.id"
        role="status"
        class="pointer-events-auto max-w-md rounded-full px-5 py-3 text-[14px] font-medium shadow-lift"
        :class="t.tone === 'error' ? 'bg-accent-dark text-white' : 'bg-ink text-paper'"
      >
        {{ t.text }}
      </div>
    </TransitionGroup>
  </div>
</template>
