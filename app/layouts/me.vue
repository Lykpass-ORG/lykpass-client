<script setup lang="ts">
/**
 * The buyer's own pages: Home, My tickets, Saved, Settings, a booking, notifications. Signed in, the places
 * stay in view: beside the page on wide screens, in a bar under the thumb on phones and tablets (<MeTabBar>),
 * where the site's big footer makes way too.
 * Signed out (tickets and bookings open without an account) it is the plain site.
 */
const auth = useAuth()
const { load } = useOverview()
onMounted(async () => { await auth.restore(); void load() })
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-paper text-ink" :class="auth.signedIn.value ? 'max-lg:pb-[calc(var(--me-bar)+env(safe-area-inset-bottom))]' : ''">
    <a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-ctl focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand">{{ $t('common.skipToContent') }}</a>
    <SiteNav class="print:hidden" />
    <div class="mx-auto w-full max-w-[78rem] flex-1" :class="auth.signedIn.value ? 'lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:pl-8' : ''">
      <MeSideNav v-if="auth.signedIn.value" class="print:hidden max-lg:hidden" />
      <main id="main" class="min-w-0"><slot /></main>
    </div>
    <SiteFooter class="print:hidden" :slim="auth.signedIn.value" />
    <MeTabBar v-if="auth.signedIn.value" class="print:hidden lg:hidden" />
    <OrgToaster :lifted="auth.signedIn.value" />
    <UiConfirmHost />
  </div>
</template>
