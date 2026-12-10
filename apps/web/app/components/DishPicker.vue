<script setup lang="ts">
import { formatDuration, recipeTimes, type Recipe } from '@mise/shared'
import { Check, Plus, Search, X } from 'lucide-vue-next'

const props = defineProps<{ open: boolean; recipes: Recipe[]; selected: string[] }>()
const emit = defineEmits<{ close: []; toggle: [id: string] }>()

const dialog = ref<HTMLDialogElement>()
const query = ref('')
const tag = ref('All')

watch(
  () => props.open,
  (open) => {
    if (open && !dialog.value?.open) {
      query.value = ''
      dialog.value?.showModal()
    } else if (!open && dialog.value?.open) dialog.value.close()
  },
)

const tags = computed(() => ['All', ...new Set(props.recipes.flatMap((r) => r.tags))])
const shown = computed(() => {
  const q = query.value.trim().toLowerCase()
  return props.recipes.filter((r) => (tag.value === 'All' || r.tags.includes(tag.value)) && (!q || r.title.toLowerCase().includes(q)))
})
</script>

<template>
  <dialog
    ref="dialog"
    class="m-auto w-[min(640px,calc(100vw-24px))] rounded-3xl bg-paper p-0 text-ink shadow-lift backdrop:bg-ink/40 backdrop:backdrop-blur-sm"
    aria-labelledby="picker-title"
    @close="emit('close')"
    @click.self="emit('close')"
  >
    <div class="flex max-h-[min(720px,calc(100dvh-48px))] flex-col">
      <header class="flex items-center justify-between gap-4 px-6 pt-6">
        <h2 id="picker-title" class="display text-[30px]">Add dishes</h2>
        <button class="grid size-10 place-items-center rounded-full bg-sand hover:bg-line" aria-label="Close" @click="emit('close')"><X :size="18" /></button>
      </header>
      <div class="flex flex-col gap-3 px-6 pt-4 pb-3">
        <label class="relative">
          <Search :size="17" class="absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
          <input v-model="query" type="search" class="input pl-10" placeholder="Search recipes" aria-label="Search recipes" />
        </label>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="t in tags"
            :key="t"
            class="h-8 rounded-full px-3 text-[13px] font-medium transition-colors"
            :class="tag === t ? 'bg-ink text-paper' : 'bg-sand text-ink-soft hover:text-ink'"
            :aria-pressed="tag === t"
            @click="tag = t"
          >
            {{ t }}
          </button>
        </div>
      </div>
      <ul class="flex-1 overflow-y-auto px-3 pb-3">
        <li v-for="r in shown" :key="r.id">
          <button
            class="flex w-full items-center gap-3.5 rounded-2xl p-3 text-left transition-colors hover:bg-sand"
            :aria-pressed="selected.includes(r.id)"
            @click="emit('toggle', r.id)"
          >
            <DishImage :name="r.image" :alt="r.title" size="sm" class="size-14 shrink-0 rounded-xl" />
            <span class="min-w-0 flex-1">
              <span class="block truncate text-[15px] font-medium">{{ r.title }}</span>
              <span class="text-[13px] text-muted">{{ formatDuration(recipeTimes(r.steps).total) }} · {{ r.tags.join(', ') }}</span>
            </span>
            <span
              class="grid size-9 shrink-0 place-items-center rounded-full transition-colors"
              :class="selected.includes(r.id) ? 'bg-sage text-white' : 'bg-card text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong)]'"
            >
              <component :is="selected.includes(r.id) ? Check : Plus" :size="17" />
            </span>
          </button>
        </li>
        <li v-if="!shown.length" class="px-3 py-10 text-center text-muted">No recipes match.</li>
      </ul>
      <footer class="flex items-center justify-between gap-4 border-t border-line px-6 py-4">
        <span class="text-[14px] text-ink-soft">{{ selected.length }} {{ selected.length === 1 ? 'dish' : 'dishes' }} in the meal</span>
        <button class="btn btn-primary" @click="emit('close')">Done</button>
      </footer>
    </div>
  </dialog>
</template>
