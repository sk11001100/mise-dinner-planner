<script setup lang="ts">
// Choose, preview, replace or remove a recipe photo. Nothing is uploaded until the recipe is saved.
import { ImagePlus, LoaderCircle, RefreshCw, Trash2 } from 'lucide-vue-next'

const props = defineProps<{ current: string | null }>()
const change = defineModel<PhotoChange>({ required: true })

const input = ref<HTMLInputElement>()
const preview = ref<string | null>(null)
const busy = ref(false)
const dragging = ref(false)

const shown = computed(() => {
  if (change.value.kind === 'set') return preview.value
  if (change.value.kind === 'remove') return null
  return props.current
})

async function take(file: File | undefined) {
  if (!file) return
  busy.value = true
  try {
    const blob = await preparePhoto(file)
    if (preview.value) URL.revokeObjectURL(preview.value)
    preview.value = URL.createObjectURL(blob)
    change.value = { kind: 'set', blob }
  } catch (error) {
    toast((error as Error).message, 'error')
  } finally {
    busy.value = false
    if (input.value) input.value.value = ''
  }
}

function remove() {
  change.value = props.current ? { kind: 'remove' } : { kind: 'keep' }
}

function onDrop(event: DragEvent) {
  dragging.value = false
  void take(event.dataTransfer?.files[0])
}

onBeforeUnmount(() => preview.value && URL.revokeObjectURL(preview.value))
</script>

<template>
  <div class="field">
    <span class="field-label">Photo</span>
    <input ref="input" type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" @change="take(($event.target as HTMLInputElement).files?.[0])" />

    <div v-if="shown" class="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div class="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-sand sm:w-72">
        <DishImage v-if="change.kind !== 'set'" :name="shown" alt="Recipe photo" class="absolute inset-0" />
        <img v-else :src="shown" alt="New recipe photo" class="absolute inset-0 size-full object-cover" />
      </div>
      <div class="flex gap-2">
        <button type="button" class="btn btn-ghost btn-sm" :disabled="busy" @click="input?.click()">
          <LoaderCircle v-if="busy" :size="15" class="animate-spin" /><RefreshCw v-else :size="15" /> Replace
        </button>
        <button type="button" class="btn btn-ghost btn-sm text-accent-dark" @click="remove"><Trash2 :size="15" /> Remove</button>
      </div>
    </div>

    <button
      v-else
      type="button"
      class="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed text-center transition-colors sm:w-72"
      :class="dragging ? 'border-accent bg-accent-soft' : 'border-line-strong bg-paper hover:border-ink-soft'"
      :disabled="busy"
      @click="input?.click()"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop.prevent="onDrop"
    >
      <LoaderCircle v-if="busy" :size="26" class="animate-spin text-muted" />
      <ImagePlus v-else :size="26" class="text-muted" />
      <span class="text-[14px] font-medium">{{ busy ? 'Preparing photo…' : 'Add a photo' }}</span>
      <span class="px-6 text-[12.5px] text-muted">Click or drop a JPEG, PNG or WebP. It is resized before upload.</span>
    </button>
  </div>
</template>
