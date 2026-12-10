// Page titles plus the tags that link previews read (WhatsApp, Telegram, X, LinkedIn, Facebook,
// Slack and so on). Preview services need full addresses, so every URL is made absolute.

export const SITE_NAME = 'Mise'
export const SITE_DESCRIPTION =
  'Pick your dishes and a serving time. Mise merges the recipes into one schedule for your kitchen, so everything is ready together.'
const DEFAULT_IMAGE = '/og-image.png'

export interface PageMeta {
  title: string
  description?: string
  /** A path such as /images/dish-rice.jpg; the brand card is used when left out */
  image?: string | null
  type?: 'website' | 'article'
}

export function usePageMeta(meta: MaybeRefOrGetter<PageMeta>) {
  const url = useRequestURL()
  const route = useRoute()
  const absolute = (path: string) => new URL(path, url.origin).href
  const current = computed(() => toValue(meta))
  const image = computed(() => current.value.image ?? DEFAULT_IMAGE)
  const isCard = computed(() => image.value === DEFAULT_IMAGE)

  useSeoMeta({
    title: () => current.value.title,
    description: () => current.value.description ?? SITE_DESCRIPTION,
    ogSiteName: SITE_NAME,
    ogType: () => current.value.type ?? 'website',
    ogTitle: () => current.value.title,
    ogDescription: () => current.value.description ?? SITE_DESCRIPTION,
    ogUrl: () => absolute(route.path),
    ogImage: () => absolute(image.value),
    ogImageAlt: () => current.value.title,
    // The brand card has a known size; recipe photos vary, so their size is left out.
    ogImageWidth: () => (isCard.value ? 1200 : undefined),
    ogImageHeight: () => (isCard.value ? 630 : undefined),
    twitterCard: 'summary_large_image',
    twitterTitle: () => current.value.title,
    twitterDescription: () => current.value.description ?? SITE_DESCRIPTION,
    twitterImage: () => absolute(image.value),
  })
}
