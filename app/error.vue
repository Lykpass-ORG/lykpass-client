<script setup lang="ts">
import type { NuxtError } from '#app'
import { ArrowRight, RotateCw, Search } from 'lucide-vue-next'

/**
 * Full-screen pages for when there is no page to show, without the site's header or footer:
 * - not found (404): a void ticket for the address, a way to events and a search;
 * - offline: the page could not be fetched because this device has no connection. It keeps checking
 *   and reloads the page by itself once the connection is back;
 * - anything else: a delayed ticket and "Try again".
 * It speaks the language in the address ("/de/…") when there is one, else the visitor's.
 */
const props = defineProps<{ error: NuxtError }>()
const { t, locale, locales, loadLocaleMessages } = useI18n()
type Code = typeof locale.value
// The address that was asked for. On the server the error is rendered from Nuxt's own /__nuxt_error
// address, so read it from the error, which carries the original one.
const path = (() => {
  const raw = (props.error as NuxtError & { url?: string })?.url || (import.meta.client ? location.pathname : useRequestURL().pathname)
  const p = raw.split(/[?#]/)[0] || '/'
  try { return decodeURI(p) } catch { return p }
})()
const inPath = path.split('/')[1] ?? ''
const lang = (locales.value.find((l) => l.code === inPath)?.code ?? locale.value) as Code
// Another language than the one loaded: fetch its texts before rendering.
if (lang !== locale.value) { try { await loadLocaleMessages(lang) } catch { /* the fallback language is shown */ } }
const tx = (key: string, p: Record<string, unknown> = {}) => t(key, p, { locale: lang })

const code = computed(() => props.error?.statusCode || 500)
const missing = computed(() => code.value === 404)
const serial = (() => { let h = 0x811c9dc5; for (const c of path) h = Math.imul(h ^ c.charCodeAt(0), 0x1000193); return (h >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 6) })()

// A page whose code or data could not be fetched at all while this device is offline is not broken:
// show the offline screen instead, and reload once the connection is back.
const conn = useConnection()
const offline = ref(false)
const networkish = /failed to fetch|networkerror|load failed|dynamically imported module|importing a module script|fetch failed|no answer/i
onMounted(async () => {
  if (missing.value) return
  const down = !navigator.onLine || (networkish.test(`${props.error?.message ?? ''} ${props.error?.statusMessage ?? ''}`) && !(await conn.reachable()))
  if (down) { offline.value = true; conn.markOffline() }
})

const kind = computed(() => (offline.value ? 'offline' : missing.value ? 'notFound' : 'broken'))
useHead(() => ({ title: `${tx(`status.${kind.value}.meta`)} · Lykpass`, htmlAttrs: { lang }, meta: [{ name: 'robots', content: 'noindex' }] }))

const go = (to: string) => clearError({ redirect: to })
const reload = () => { if (import.meta.client) window.location.reload() }
const q = ref('')
const search = () => { const s = q.value.trim(); go(s ? `/${lang}/events?q=${encodeURIComponent(s)}` : `/${lang}/events`) }

const ticket = computed(() => missing.value
  ? { admit: tx('status.notFound.admit'), stamp: tx('status.notFound.stamp'), rows: [
      { label: tx('status.notFound.event'), value: tx('status.notFound.eventValue') },
      { label: tx('status.notFound.door'), value: tx('status.notFound.doorValue') },
      { label: tx('status.address'), value: path, mono: true },
    ] }
  : { admit: tx('status.broken.admit'), stamp: tx('status.broken.stamp'), rows: [
      { label: tx('status.broken.status'), value: tx('status.broken.statusValue') },
      { label: tx('status.broken.door'), value: tx('status.broken.doorValue') },
      { label: tx('status.address'), value: path, mono: true },
    ] })
</script>

<template>
  <StatusShell :lang="lang" :home="go" :label="offline ? undefined : `${tx('status.no')} ${code}-${serial}`">
    <StatusOffline v-if="offline" :lang="lang" :conn="conn" @restored="reload" />
    <div v-else class="mx-auto grid w-full max-w-[76rem] items-center gap-12 px-5 sm:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,29rem)] lg:gap-16 xl:gap-24">
      <div class="order-2 lg:order-1">
        <p class="status-rise meta flex items-center gap-2" style="--d: 120ms">
          <span class="h-2 w-2 shrink-0 rounded-[2px] bg-brand" aria-hidden="true" />{{ missing ? tx('status.notFound.eyebrow') : tx('status.broken.eyebrow', { code }) }}
        </p>
        <h1 class="status-rise mt-4 max-w-[14ch] text-[clamp(2.75rem,7.2vw,5.5rem)] leading-[0.92]" style="--d: 180ms">{{ missing ? tx('status.notFound.title') : tx('status.broken.title') }}</h1>
        <p class="status-rise mt-6 max-w-[32rem] text-lg leading-relaxed text-mute" style="--d: 240ms">{{ missing ? tx('status.notFound.body') : tx('status.broken.body') }}</p>

        <div class="status-rise mt-8 flex flex-wrap gap-3" style="--d: 300ms">
          <template v-if="missing">
            <UiAppButton size="lg" @click="go(`/${lang}/events`)">{{ tx('status.notFound.discover') }}<ArrowRight class="h-4 w-4" aria-hidden /></UiAppButton>
            <UiAppButton size="lg" variant="outline" @click="go(`/${lang}`)">{{ tx('status.notFound.home') }}</UiAppButton>
          </template>
          <template v-else>
            <UiAppButton size="lg" @click="reload"><RotateCw class="h-4 w-4" aria-hidden />{{ tx('status.broken.retry') }}</UiAppButton>
            <UiAppButton size="lg" variant="outline" @click="go(`/${lang}`)">{{ tx('status.broken.home') }}</UiAppButton>
          </template>
        </div>

        <form v-if="missing" class="status-rise mt-10 max-w-[30rem] sm:mt-12" style="--d: 360ms" role="search" :action="`/${lang}/events`" method="get" @submit.prevent="search">
          <label for="status-q" class="meta">{{ tx('status.notFound.searchLabel') }}</label>
          <div class="field-draw mt-2 flex items-center gap-2 rounded-ctl border border-line bg-surface py-1.5 pl-3.5 pr-1.5">
            <Search class="h-4 w-4 shrink-0 text-mute" aria-hidden />
            <input id="status-q" v-model="q" name="q" type="search" maxlength="80" autocomplete="off" enterkeyhint="search" class="field-bare min-w-0 flex-1 bg-transparent py-1.5 text-base text-ink placeholder:text-mute/70" :placeholder="tx('status.notFound.searchPlaceholder')">
            <button type="submit" class="shrink-0 rounded-[6px] bg-pick px-3.5 py-2 text-sm font-medium text-on-pick transition-colors duration-150 hover:opacity-90 active:scale-[0.98]">{{ tx('status.notFound.search') }}</button>
          </div>
        </form>
      </div>

      <div class="order-1 mx-auto w-full max-w-[29rem] lg:order-2">
        <StatusTicket :code="String(code)" :stamp="ticket.stamp" :admit="ticket.admit" :serial="`${tx('status.no')} ${serial}`" :seed="path" :rows="ticket.rows" />
      </div>
    </div>
  </StatusShell>
</template>
