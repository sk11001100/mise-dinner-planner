<script setup lang="ts">
import { LogOut } from 'lucide-vue-next'

const { user, signOut } = useAuth()
const route = useRoute()
const menuOpen = ref(false)
watch(() => route.fullPath, () => (menuOpen.value = false))

const links = [
  { to: '/plan', label: 'Plan a meal' },
  { to: '/recipes', label: 'Recipes' },
  { to: '/meals', label: 'My meals' },
]

const initials = computed(() =>
  (user.value?.name ?? '')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase(),
)
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <header class="sticky top-0 z-30 border-b border-line/70 bg-paper/85 backdrop-blur-md">
      <div class="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5 sm:px-8">
        <NuxtLink to="/" class="flex items-center gap-2.5" aria-label="Mise home">
          <span class="grid size-8 place-items-center rounded-[10px] bg-accent text-white">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
              <circle cx="12" cy="13" r="7.5" />
              <path d="M12 9.5V13l2.4 1.8M10 2.5h4" />
            </svg>
          </span>
          <span class="display text-[26px] leading-none">Mise</span>
        </NuxtLink>

        <nav class="hidden items-center gap-1 md:flex" aria-label="Main">
          <NuxtLink
            v-for="link in links"
            :key="link.to"
            :to="link.to"
            class="rounded-full px-3.5 py-2 text-[14.5px] font-medium text-ink-soft transition-colors hover:text-ink"
            active-class="!text-ink bg-sand"
          >
            {{ link.label }}
          </NuxtLink>
        </nav>

        <div class="ml-auto flex items-center gap-2">
          <template v-if="user">
            <div class="relative">
              <button
                class="flex items-center gap-2.5 rounded-full py-1 pr-3 pl-1 transition-colors hover:bg-sand"
                :aria-expanded="menuOpen"
                aria-haspopup="menu"
                @click="menuOpen = !menuOpen"
              >
                <span class="grid size-8 place-items-center rounded-full bg-ink text-[12.5px] font-semibold text-paper">{{ initials }}</span>
                <span class="hidden text-[14px] font-medium sm:inline">{{ user.name.split(' ')[0] }}</span>
              </button>
              <div v-if="menuOpen" class="absolute right-0 mt-2 w-56 rounded-2xl border border-line bg-card p-1.5 shadow-lift" role="menu">
                <p class="truncate px-3 pt-2 pb-2.5 text-[13px] text-muted">{{ user.email }}</p>
                <button class="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[14px] hover:bg-sand" role="menuitem" @click="signOut">
                  <LogOut :size="16" /> Sign out
                </button>
              </div>
            </div>
          </template>
          <template v-else>
            <NuxtLink to="/sign-in" class="btn btn-sm hidden text-ink-soft hover:text-ink sm:inline-flex">Sign in</NuxtLink>
            <NuxtLink to="/sign-up" class="btn btn-sm btn-primary">Create account</NuxtLink>
          </template>
        </div>
      </div>

      <nav class="flex gap-1 overflow-x-auto border-t border-line/70 px-4 py-2 md:hidden" aria-label="Main">
        <NuxtLink
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          class="rounded-full px-3 py-1.5 text-[13.5px] font-medium whitespace-nowrap text-ink-soft"
          active-class="!text-ink bg-sand"
        >
          {{ link.label }}
        </NuxtLink>
      </nav>
    </header>

    <main class="flex-1">
      <slot />
    </main>

    <footer class="border-t border-line">
      <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-8 text-[13.5px] text-muted sm:px-8">
        <span><span class="display text-[18px] text-ink">Mise</span> · every dish ready at the same moment</span>
        <span>Built with Nuxt, NestJS, Drizzle and SQLite</span>
      </div>
    </footer>

    <ToastStack />
  </div>
</template>
