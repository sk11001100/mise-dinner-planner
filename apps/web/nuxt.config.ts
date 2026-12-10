import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'

// Ports 3100 (web) and 3101 (API) keep clear of other projects that use 3000.
const apiOrigin = process.env.MISE_API_ORIGIN ?? 'http://127.0.0.1:3101'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  css: ['~/assets/css/main.css'],
  vite: {
    plugins: [tailwindcss()],
    // Bundle these up front, so the dev server never reloads the page the first time
    // a page that uses them is opened.
    optimizeDeps: {
      include: ['@vueuse/core', 'socket.io-client', 'lucide-vue-next', 'zod'],
    },
  },
  // "localhost" resolves to the IPv6 address ::1 first on this machine, and that is blocked,
  // so the dev server listens on the IPv4 address. http://localhost:3100 still works.
  devServer: { host: '127.0.0.1', port: 3100 },
  runtimeConfig: {
    // Photos generated from the ChatGPT prompts live in /images at the root of the project.
    imagesDir: fileURLToPath(new URL('../../images', import.meta.url)),
    public: {
      apiPort: Number(new URL(apiOrigin).port || 3101),
    },
  },
  // The browser only ever talks to this origin; API calls are passed on to the NestJS server,
  // so the session cookie stays first-party.
  routeRules: {
    '/api/**': { proxy: `${apiOrigin}/api/**` },
    // These pages work from a draft kept in the browser, so they render there.
    '/plan': { ssr: false },
    '/cook/**': { ssr: false },
    '/cook': { ssr: false },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'Mise — every dish ready at the same moment',
      // Fallback link-preview tags for pages rendered only in the browser (the planner and cook
      // mode). Pages rendered on the server replace these with full, page-specific ones.
      meta: [
        { name: 'description', content: 'Pick your dishes and a serving time. Mise merges the recipes into one schedule so everything is ready together.' },
        { name: 'theme-color', content: '#faf8f4' },
        { property: 'og:site_name', content: 'Mise' },
        { property: 'og:type', content: 'website' },
        { property: 'og:title', content: 'Mise — every dish ready at the same moment' },
        { property: 'og:description', content: 'Pick your dishes and a serving time. Mise merges the recipes into one schedule so everything is ready together.' },
        { property: 'og:image', content: '/og-image.png' },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { name: 'twitter:card', content: 'summary_large_image' },
      ],
      link: [
        {
          rel: 'icon',
          href: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='9' fill='%23c2562f'/%3E%3Ccircle cx='16' cy='17' r='8' fill='none' stroke='%23faf8f4' stroke-width='2.4'/%3E%3Cpath d='M16 13v4l2.5 2' stroke='%23faf8f4' stroke-width='2.4' stroke-linecap='round' fill='none'/%3E%3C/svg%3E",
        },
      ],
    },
  },
})
