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
  <header class="sticky top-0 z-50 border-b border-line bg-paper/95 backdrop-blur">
    <nav :aria-label="t('site.nav.label')" class="mx-auto flex h-16 max-w-[78rem] items-center justify-between gap-2 px-4 sm:px-8">
      <div class="flex min-w-0 items-center gap-6">
        <NuxtLink :to="localePath('/')" :aria-label="t('common.home')" class="shrink-0 rounded-tag"><BrandLogo /></NuxtLink>
        <ul class="hidden items-center xl:flex">
          <li v-for="l in links" :key="l.id">
            <NuxtLink :to="l.to" class="whitespace-nowrap rounded-ctl px-3 py-2 text-[0.93rem] text-mute transition-colors duration-150 hover:text-ink" exact-active-class="!text-ink">{{ l.label }}</NuxtLink>
          </li>
        </ul>
      </div>
      <div class="flex items-center gap-1 sm:gap-2">
        <LanguageSwitcher class="hidden sm:block" />
        <ThemeToggle />
        <NuxtLink :to="localePath('/organizer')" class="hidden whitespace-nowrap rounded-ctl px-3 py-2 text-[0.93rem] text-ink transition-colors duration-150 hover:bg-tint md:inline-flex">{{ t('site.nav.createEvent') }}</NuxtLink>
        <NotificationBell v-if="me" button-class="h-11 w-11" />
        <!-- On the narrowest phones the bell takes the avatar's place (the account is in the menu), so the bar never overflows. -->
        <NuxtLink v-if="me" :to="account.to" :aria-label="account.label" :title="account.label" class="shrink-0 rounded-full max-[379px]:hidden ring-2 ring-transparent transition-shadow hover:ring-ink/25"><UiAvatar :avatar="me.avatar" :name="me.full_name || me.email" class="h-10 w-10 text-sm" /></NuxtLink>
        <NuxtLink v-else :to="account.to" class="hidden whitespace-nowrap rounded-ctl px-3 py-2 text-[0.93rem] text-ink transition-colors duration-150 hover:bg-tint lg:inline-flex">{{ account.label }}</NuxtLink>
        <span class="hidden md:block"><UiAppButton :to="localePath('/tickets')"><Ticket class="h-[1.125rem] w-[1.125rem]" :stroke-width="1.5" aria-hidden /> {{ t('site.nav.tickets') }}</UiAppButton></span>
        <button type="button" class="grid h-11 w-11 shrink-0 place-items-center rounded-ctl text-ink transition-colors duration-150 hover:bg-tint xl:hidden" :aria-expanded="open" aria-controls="mobile-menu" :aria-label="open ? t('site.nav.closeMenu') : t('site.nav.openMenu')" @click="open = !open">
          <X v-if="open" class="h-5 w-5" :stroke-width="1.5" aria-hidden /><Menu v-else class="h-5 w-5" :stroke-width="1.5" aria-hidden />
        </button>
      </div>
    </nav>
    <div id="mobile-menu" class="fixed inset-x-0 top-16 max-h-[calc(100dvh-4rem)] origin-top overflow-y-auto border-b border-line bg-paper px-5 pb-6 shadow-lift transition-[opacity,transform] duration-300 ease-expo xl:hidden"
      :class="open ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'" :aria-hidden="!open">
      <ul>
        <li v-for="l in menuLinks" :key="l.id">
          <NuxtLink :to="l.to" :tabindex="open ? 0 : -1" class="flex items-center gap-3 border-b border-line py-4 font-display text-3xl font-semibold leading-none"><UiAvatar v-if="me && l.id === 'account'" :avatar="me.avatar" :name="me.full_name || me.email" class="h-9 w-9 font-sans text-sm" />{{ l.label }}</NuxtLink>
        </li>
      </ul>
      <div class="mt-5 flex items-center justify-between gap-3 sm:hidden" :inert="!open">
        <span class="text-sm text-mute">{{ t('lang.label') }}</span>
        <LanguageSwitcher />
      </div>
    </div>
  </header>
</template>
