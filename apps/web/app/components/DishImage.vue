<script setup lang="ts">
// A dish photo, or a calm placeholder until the photo has been generated and saved in /images.
import { Utensils } from 'lucide-vue-next'

const props = defineProps<{ name: string | null | undefined; alt?: string; size?: 'sm' | 'md' | 'lg' }>()

const img = ref<HTMLImageElement>()
const failed = ref(!props.name)

watch(
  () => props.name,
  (name) => (failed.value = !name),
)

// The error event can fire before the page becomes interactive, so check once mounted too.
onMounted(() => {
  if (img.value?.complete && img.value.naturalWidth === 0) failed.value = true
})

const label = computed(() => props.alt ?? '')
</script>

<template>
  <div class="relative overflow-hidden bg-sand">
    <img
      v-if="!failed"
      ref="img"
      :src="`/images/${name}.jpg`"
      :alt="label"
      loading="lazy"
      decoding="async"
      class="absolute inset-0 size-full object-cover"
      @error="failed = true"
    />
    <div v-else class="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_30%_20%,#f7efe4,#ece3d5)]" role="img" :aria-label="label">
      <Utensils :size="size === 'sm' ? 16 : size === 'lg' ? 34 : 24" class="text-ink/25" :stroke-width="1.5" />
    </div>
  </div>
</template>
