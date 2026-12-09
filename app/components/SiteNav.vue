<script setup lang="ts">
import { Menu, Ticket, X } from 'lucide-vue-next'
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
const account = computed(() => (me.value
  ? { id: 'account', to: localePath(auth.isOrganizer.value ? '/organizer' : '/account'), label: auth.isOrganizer.value ? t('auth.nav.dashboard') : t('auth.nav.account') }
  : { id: 'signin', to: localePath('/auth/login'), label: t('auth.nav.signIn') }))
const menuLinks = computed(() => [...links.value, { id: 'create', to: localePath('/organizer'), label: t('site.nav.createEvent') }, account.value])
watch(() => route.fullPath, () => (open.value = false))
watch(open, (v) => { if (import.meta.client) document.body.style.overflow = v ? 'hidden' : '' })
</script>

<template>
  <header class="sticky top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4">
    <nav :aria-label="t('site.nav.label')" class="mx-auto flex max-w-[78rem] items-center justify-between gap-2 rounded-full bg-surface/95 py-2 pl-4 pr-2 shadow-soft ring-1 ring-line backdrop-blur sm:pl-5">
      <NuxtLink :to="localePath('/')" :aria-label="t('common.home')" class="shrink-0 rounded-full"><BrandLogo /></NuxtLink>
      <ul class="hidden items-center gap-0.5 xl:flex">
        <li v-for="l in links" :key="l.id">
          <NuxtLink :to="l.to" class="whitespace-nowrap rounded-full px-3.5 py-2 text-[0.93rem] font-medium text-ink/75 transition-colors hover:bg-tint hover:text-ink">{{ l.label }}</NuxtLink>
        </li>
      </ul>
      <div class="flex items-center gap-1.5 sm:gap-2">
        <LanguageSwitcher class="hidden sm:block" />
        <ThemeToggle />
        <NuxtLink :to="localePath('/organizer')" class="hidden whitespace-nowrap rounded-full px-4 py-2.5 text-[0.93rem] font-semibold text-ink hover:bg-tint md:inline-flex">{{ t('site.nav.createEvent') }}</NuxtLink>
        <NotificationBell v-if="me" button-class="h-11 w-11" />
        <!-- On the narrowest phones the bell takes the avatar's place (the account is in the menu), so the bar never overflows. -->
        <NuxtLink v-if="me" :to="account.to" :aria-label="account.label" :title="account.label" class="shrink-0 rounded-full max-[379px]:hidden ring-2 ring-transparent transition-shadow hover:ring-brand/40"><UiAvatar :avatar="me.avatar" :name="me.full_name || me.email" class="h-11 w-11 text-sm" /></NuxtLink>
        <NuxtLink v-else :to="account.to" class="hidden whitespace-nowrap rounded-full px-4 py-2.5 text-[0.93rem] font-semibold text-ink hover:bg-tint lg:inline-flex">{{ account.label }}</NuxtLink>
        <span class="hidden md:block"><UiAppButton :to="localePath('/tickets')"><Ticket class="h-4 w-4" aria-hidden /> {{ t('site.nav.tickets') }}</UiAppButton></span>
        <button type="button" class="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-night text-white xl:hidden" :aria-expanded="open" aria-controls="mobile-menu" :aria-label="open ? t('site.nav.closeMenu') : t('site.nav.openMenu')" @click="open = !open">
          <X v-if="open" class="h-5 w-5" aria-hidden /><Menu v-else class="h-5 w-5" aria-hidden />
        </button>
      </div>
    </nav>
    <div id="mobile-menu" class="on-ink fixed inset-x-3 top-[4.75rem] origin-top rounded-[var(--radius-panel)] bg-night p-6 text-white shadow-lift ring-1 ring-white/10 transition-[opacity,transform] duration-500 ease-expo xl:hidden"
      :class="open ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-3 opacity-0'" :aria-hidden="!open">
      <ul>
        <li v-for="l in menuLinks" :key="l.id">
          <NuxtLink :to="l.to" :tabindex="open ? 0 : -1" class="flex items-center gap-3 border-b border-white/10 py-4 font-display text-2xl font-bold tracking-[-0.03em]"><UiAvatar v-if="me && l.id === 'account'" :avatar="me.avatar" :name="me.full_name || me.email" class="h-9 w-9 text-sm" />{{ l.label }}</NuxtLink>
        </li>
      </ul>
      <div class="mt-5 flex items-center justify-between gap-3 sm:hidden" :inert="!open">
        <span class="text-sm font-semibold text-white/70">{{ t('lang.label') }}</span>
        <LanguageSwitcher on-ink />
      </div>
    </div>
  </header>
</template>
