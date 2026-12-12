<script setup lang="ts">
import { ChevronRight, QrCode } from 'lucide-vue-next'
import type { Outing } from '~/composables/useMe'

/*
 * The buyer's Home: what they need next, in the order they need it. A payment that is running out,
 * the next event with its ticket one press away, news about their orders, what comes after, what they saved.
 * Nothing booked: events to choose from. One call answers all of the first part (GET /orders/overview).
 */
definePageMeta({
  layout: 'me',
  // Settings used to live here, and emails still link to /account?tab=notifications.
  middleware: (to) => { if (to.query.tab) return navigateTo({ path: `${to.path.replace(/\/$/, '')}/settings`, query: to.query }, { replace: true }) },
})
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const auth = useAuth()
useHead(() => ({ title: `${t('me.home.title')} · Lykpass` }))

const ready = ref(false)
const { state, load, outings: all } = useOverview()
const now = useNow()
// Left open on a phone: what is next may have changed by the time someone looks again.
const look = () => { if (ready.value && document.visibilityState === 'visible') void load() }
onMounted(async () => {
  document.addEventListener('visibilitychange', look)
  await auth.restore()
  if (!auth.signedIn.value) return navigateTo(localePath({ path: '/auth/login', query: { next: route.fullPath } }), { replace: true })
  ready.value = true
  await load()
})
onBeforeUnmount(() => document.removeEventListener('visibilitychange', look))

const data = computed(() => state.value.data)
const outings = computed(() => all.value.filter((o) => new Date(o.event.ends_at).getTime() > now.value))
const next = computed(() => outings.value[0])
const later = computed(() => outings.value.slice(1))
const hi = computed(() => { const n = auth.state.value.user?.full_name?.trim().split(/\s+/)[0]; return n ? t('me.home.hi', { name: n }) : t('me.home.hello') })
const status = computed(() => {
  if (!data.value) return ''
  if (next.value) return onNow(next.value.event, now.value) ? t('me.home.status.now') : t('me.home.status.next', { when: untilLabel(daysUntil(next.value.event, now.value)) })
  return t(data.value.has_past || data.value.attention.length ? 'me.home.status.none' : 'me.home.status.first')
})
const codes = (o: Outing) => o.tickets.filter((x) => x.code).length
const place = (o: Outing) => (o.event.format === 'ONLINE' ? t('me.home.online') : o.event.venue || o.event.city)
/** "2 tickets" stays in one piece when the line wraps. */
const whole = (s: string) => s.replaceAll(' ', '\u00a0')
const line = (o: Outing) => [fmtTime(o.event.starts_at, o.event.timezone), place(o), codes(o) > 1 ? whole(t('me.home.nTickets', { n: codes(o) }, codes(o))) : ''].filter(Boolean).join(' · ')

/** Nothing to go to: show what there is to choose from. */
const bare = computed(() => !!data.value && !outings.value.length)

// The door view stays mounted once opened, so it can come and go; on closing, what was scanned shows here.
const held = ref<Outing | null>(null)
const door = ref(false)
const show = async (o: Outing) => { held.value = o; await nextTick(); door.value = true }
watch(door, (v) => { if (!v) void load(true) })
const h2 = 'font-display text-3xl font-semibold leading-tight'
const more = 'inline-flex min-h-11 shrink-0 items-center text-sm font-medium text-brand-ink underline-offset-4 hover:underline'
</script>

<template>
  <div class="px-4 pb-12 pt-6 sm:px-8 sm:pb-16 sm:pt-8 lg:pt-10">
    <header>
      <h1 class="font-display text-4xl font-semibold leading-none [overflow-wrap:anywhere] sm:text-5xl">{{ hi }}</h1>
      <p v-if="status" class="mt-1.5 max-w-prose text-mute sm:mt-2 sm:text-lg">{{ status }}</p>
      <span v-else-if="!state.failed" class="skel mt-3 block h-5 w-64 max-w-full rounded-tag" aria-hidden="true" />
    </header>

    <div v-if="state.failed" class="mt-8 rounded-panel bg-tint p-8 text-center" role="alert">
      <h2 class="font-display text-2xl font-semibold">{{ t('me.home.failed') }}</h2>
      <UiAppButton variant="night" class="mt-5" :disabled="state.loading" @click="load(true)">{{ t('common.retry') }}</UiAppButton>
    </div>
    <div v-else-if="!data" class="mt-5 sm:mt-7" aria-busy="true" :aria-label="t('common.loading')"><div class="skel h-[26rem] rounded-panel md:h-72" /><div class="skel mt-12 h-9 w-48 rounded-tag" /><div class="skel mt-4 h-20 rounded-card" /></div>

    <template v-else>
      <MeNotices class="mt-5 sm:mt-7" kind="pay" :orders="data.attention" :now="now" @changed="load(true)" />
      <MeNextEvent v-if="next" class="mt-5 sm:mt-7" :outing="next" :now="now" @show="show(next)" />
      <MeNotices class="mt-4 sm:mt-5" kind="news" :orders="data.attention" :now="now" />

      <section v-if="later.length" class="mt-10 sm:mt-12" aria-labelledby="h-later">
        <div class="flex flex-wrap items-end justify-between gap-x-4"><h2 id="h-later" :class="h2">{{ t('me.home.comingUp') }}</h2><NuxtLink :to="localePath('/tickets')" :class="more">{{ t('me.home.allTickets') }}</NuxtLink></div>
        <ul class="mt-2 divide-y divide-line rounded-card bg-surface ring-1 ring-line sm:mt-4">
          <li v-for="o in later" :key="o.event.id" class="flex items-center gap-2 pr-3 sm:pr-4">
            <NuxtLink :to="localePath({ path: '/tickets', query: { order: o.orders[0]!.id } })" class="group flex min-w-0 flex-1 items-center gap-3 py-3.5 pl-3 sm:gap-4 sm:pl-5">
              <span class="flex w-11 shrink-0 flex-col items-center text-center" aria-hidden="true"><span class="stub-day text-[2rem]">{{ fmtDate(o.event.starts_at, { day: '2-digit' }, o.event.timezone) }}</span><span class="mt-0.5 text-xs font-medium text-brand-ink">{{ fmtDate(o.event.starts_at, { month: 'short' }, o.event.timezone) }}</span></span>
              <span class="min-w-0 flex-1">
                <span class="line-clamp-2 font-semibold leading-snug underline-offset-4 [overflow-wrap:anywhere] group-hover:underline">{{ o.event.title }}</span>
                <span class="mt-0.5 line-clamp-2 text-sm text-mute [overflow-wrap:anywhere]"><span class="sr-only">{{ fmtDate(o.event.starts_at, { day: 'numeric', month: 'long' }, o.event.timezone) }}, </span>{{ line(o) }}</span>
              </span>
            </NuxtLink>
            <button v-if="codes(o)" type="button" class="grid h-11 w-11 shrink-0 place-items-center rounded-ctl bg-tint transition-colors duration-150 hover:bg-tint-2" :aria-label="t('me.home.showFor', { title: o.event.title })" :title="t('me.home.show', { n: codes(o) }, codes(o))" @click="show(o)"><QrCode class="h-5 w-5" :stroke-width="1.5" aria-hidden /></button>
          </li>
        </ul>
      </section>

      <template v-if="bare">
        <MeEventCards kind="ideas" class="mt-10" />
        <p class="mt-5 text-mute"><NuxtLink :to="localePath('/tickets')" class="inline-block py-2 underline underline-offset-4 hover:text-ink">{{ t('me.home.missing') }}</NuxtLink></p>
      </template>

      <MeEventCards kind="saved" class="mt-10 sm:mt-12" />

      <NuxtLink v-if="data.has_past" :to="localePath({ path: '/tickets', query: { tab: 'past' } })" class="mt-10 flex sm:mt-12 min-h-12 items-center justify-between gap-3 border-y border-line py-3 font-medium transition-colors duration-150 hover:text-brand-ink">{{ t('me.home.pastTickets') }} <ChevronRight class="h-4 w-4 shrink-0 text-mute" aria-hidden /></NuxtLink>
    </template>

    <MeOrganizing v-if="ready" class="mt-10 sm:mt-12 lg:hidden" />
    <TicketDoor v-if="held" v-model:open="door" :event="held.event" :tickets="held.tickets" />
  </div>
</template>
