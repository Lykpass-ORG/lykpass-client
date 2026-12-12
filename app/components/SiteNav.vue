<script setup lang="ts">
import { Ticket } from 'lucide-vue-next'
const { t } = useI18n()
const localePath = useLocalePath()
const open = ref(false)
const route = useRoute()
const links = computed(() => [
  { id: 'discover', to: localePath('/events'), label: t('site.nav.discover') },
  { id: 'online', to: localePath({ path: '/events', query: { q: 'online' } }), label: t('site.nav.online') },
  { id: 'saved', to: localePath('/saved'), label: t('site.nav.saved') },
  { id: 'tickets', to: localePath('/tickets'), label: t('site.nav.tickets') },
  { id: 'help', to: localePath('/support'), label: t('site.nav.help') },
])
// The session lives in the browser, so the header shows it only once mounted (the server always renders "Sign in").
const auth = useAuth()
const mounted = ref(false)
onMounted(() => (mounted.value = true))
const me = computed(() => (mounted.value && auth.signedIn.value ? auth.state.value.user : null))
/** On the buyer's own pages the side (or the bar below) already leads to the tickets. */
const inMine = computed(() => !!me.value && !!meLinkAt(stripLocale(route.path)))
// Signing in brings people back to what they were looking at; from the front page, to their own Home.
const signIn = computed(() => localePath({ path: '/auth/login', query: stripLocale(route.path) === '/' ? {} : { next: route.fullPath } }))
// The way to the organizer side: a dashboard for those who have one, an invitation for everyone else.
const organize = computed(() => ({ to: localePath('/organizer'), label: me.value && auth.hasWorkspace.value ? t('me.org.dashboard') : t('site.nav.createEvent') }))
// The phone menu is a ticket: places to go on the body; the account and languages on the stub.
const menuTop = computed(() => links.value.filter((l) => l.id !== 'saved' && l.id !== 'help'))
// The desktop bar names only the two ways to browse; tickets has its own button there, and Saved and Help are in the footer.
const barLinks = computed(() => links.value.filter((l) => l.id === 'discover' || l.id === 'online'))
// Signing out is confirmed first: one stray tap in the account menu shouldn't end the session.
const confirming = ref(false)
watch(() => route.fullPath, () => (open.value = false))
// While the menu is open the page behind it must not move. The lock goes on <html>, the element that scrolls
// (it has its own overflow rule, so one on <body> never reaches the viewport).
const lock = (v: boolean) => { if (import.meta.client) document.documentElement.style.overflow = v ? 'hidden' : '' }
watch(open, lock)
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') open.value = false }
// Past the menu's breakpoint it no longer exists, so it must not stay open and keep the page locked.
const wide = import.meta.client ? matchMedia('(min-width: 80rem)') : null
const onWide = () => { if (wide?.matches) open.value = false }
onMounted(() => { addEventListener('keydown', onKey); wide?.addEventListener('change', onWide) })
onBeforeUnmount(() => { removeEventListener('keydown', onKey); wide?.removeEventListener('change', onWide); lock(false) })
</script>

<template>
  <header class="sticky top-0 z-50 border-b border-line bg-paper/95 backdrop-blur">
    <nav :aria-label="t('site.nav.label')" class="mx-auto flex h-16 max-w-[78rem] items-center justify-between gap-2 px-4 sm:px-8">
      <div class="flex min-w-0 items-center gap-6">
        <NuxtLink :to="localePath('/')" :aria-label="t('common.home')" class="shrink-0 rounded-tag"><BrandLogo /></NuxtLink>
        <ul class="hidden items-center xl:flex">
          <li v-for="l in barLinks" :key="l.id">
            <NuxtLink :to="l.to" class="whitespace-nowrap rounded-ctl px-3 py-2 text-[0.93rem] text-mute transition-colors duration-150 hover:text-ink" exact-active-class="!text-ink">{{ l.label }}</NuxtLink>
          </li>
        </ul>
      </div>
      <div class="flex items-center gap-1 sm:gap-2">
        <!-- Signed in, phones have the language and the theme in the account menu instead. -->
        <LanguageSwitcher v-if="!me" bare class="md:hidden" />
        <LanguageSwitcher class="max-md:hidden" />
        <ThemeToggle class="max-md:hidden" />
        <NuxtLink :to="organize.to" class="hidden whitespace-nowrap rounded-ctl px-3 py-2 text-[0.93rem] text-ink transition-colors duration-150 hover:bg-tint md:inline-flex">{{ organize.label }}</NuxtLink>
        <NotificationBell v-if="me" button-class="h-11 w-11" :all="localePath('/notifications')" />
        <MeAccountMenu v-if="me" @sign-out="confirming = true" />
        <NuxtLink v-else :to="signIn" class="hidden whitespace-nowrap rounded-ctl px-3 py-2 text-[0.93rem] text-ink transition-colors duration-150 hover:bg-tint lg:inline-flex">{{ t('auth.nav.signIn') }}</NuxtLink>
        <UiAppButton v-if="!inMine" :to="localePath('/tickets')" class="shrink-0 max-md:!hidden"><Ticket class="h-[1.125rem] w-[1.125rem] shrink-0" :stroke-width="1.5" aria-hidden />{{ t('site.nav.tickets') }}</UiAppButton>
        <!-- Signed in, everything in this menu is behind the avatar (and in the bar below): one way in, not two. -->
        <button v-if="!me" type="button" class="group grid h-11 w-11 shrink-0 place-items-center rounded-ctl text-ink xl:hidden" :aria-expanded="open" aria-controls="mobile-menu" :aria-label="open ? t('site.nav.closeMenu') : t('site.nav.openMenu')" @click="open = !open">
          <span class="relative block h-3 w-5" aria-hidden="true">
            <span class="absolute inset-x-0 top-0 h-[2px] rounded-full bg-current transition-transform duration-300 ease-expo motion-reduce:transition-none" :class="open ? 'translate-y-[5px] rotate-45' : ''" />
            <span class="absolute inset-x-0 bottom-0 block h-[2px] transition-transform duration-300 ease-expo motion-reduce:transition-none" :class="open ? '-translate-y-[5px] -rotate-45' : ''"><span class="block h-full origin-right rounded-full bg-current transition-transform duration-300 ease-expo motion-reduce:transition-none" :class="open ? '' : 'scale-x-[0.55] group-hover:scale-x-100'" /></span>
          </span>
        </button>
      </div>
    </nav>
    <!-- On wider phones and tablets the menu is a side sheet; this covers the rest of the page so only the menu reads. -->
    <div v-if="!me" class="fixed inset-x-0 top-16 h-[calc(100dvh-4rem)] touch-none bg-paper/90 backdrop-blur-sm transition-opacity duration-300 ease-expo motion-reduce:transition-none max-sm:hidden xl:hidden" :class="open ? 'opacity-100' : 'pointer-events-none opacity-0'" aria-hidden="true" @click="open = false" />
    <div v-if="!me" id="mobile-menu" class="fixed inset-x-0 top-16 flex h-[calc(100dvh-4rem)] flex-col overscroll-contain bg-paper transition-[opacity,transform] duration-300 ease-expo motion-reduce:transition-none sm:left-auto sm:w-[24rem] sm:border-l sm:border-line xl:hidden"
      :class="open ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'" :inert="!open">
      <ul class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-2">
        <li v-for="(l, i) in menuTop" :key="l.id" class="transition-[opacity,transform] duration-500 ease-expo motion-reduce:transition-none" :class="open ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'" :style="{ transitionDelay: open ? `${60 + i * 45}ms` : '0ms' }">
          <NuxtLink :to="l.to" class="block border-b border-line py-4 font-display text-[2.5rem] font-semibold leading-none transition-colors duration-150 hover:text-brand-ink" :class="route.fullPath === l.to ? 'text-brand-ink' : ''" :aria-current="route.fullPath === l.to ? 'page' : undefined">{{ l.label }}</NuxtLink>
        </li>
      </ul>
      <div class="on-ink relative shrink-0 bg-night px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-7 text-white transition-[opacity,transform] duration-500 ease-expo motion-reduce:transition-none" :class="open ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'" :style="{ transitionDelay: open ? '200ms' : '0ms' }">
        <span class="ticket-notch ticket-notch-l -top-[7px]" aria-hidden="true" /><span class="ticket-notch ticket-notch-r -top-[7px]" aria-hidden="true" />
        <span class="absolute inset-x-4 top-0 border-t-[1.5px] border-dashed border-white/25" aria-hidden="true" />
        <div class="grid grid-cols-2 gap-2.5">
          <NuxtLink :to="signIn" class="flex min-h-12 min-w-0 items-center justify-center rounded-ctl bg-white px-3 py-2 text-center text-sm font-medium leading-tight text-night transition-colors duration-150 [overflow-wrap:anywhere] hover:bg-white/90">{{ t('auth.nav.signIn') }}</NuxtLink>
          <NuxtLink :to="organize.to" class="flex min-h-12 min-w-0 items-center justify-center rounded-ctl px-3 py-2 text-center text-sm font-medium leading-tight transition-colors duration-150 ring-1 ring-inset ring-white/30 [overflow-wrap:anywhere] hover:bg-white/10">{{ organize.label }}</NuxtLink>
        </div>
        <LanguageSwitcher inline on-ink class="mt-5" />
      </div>
    </div>
    <AuthSignOutDialog v-model:open="confirming" @done="navigateTo(localePath('/'))" />
  </header>
</template>
