<script setup lang="ts">
// Signed in, the catalogue is one of the places in the buyer's bar on phones, so the bar stays there too.
const auth = useAuth()
const route = useRoute()
const mounted = ref(false)
onMounted(() => (mounted.value = true))
const bar = computed(() => mounted.value && auth.signedIn.value && meTabAt(stripLocale(route.path)) === 'discover')
</script>

<template>
  <div class="min-h-screen bg-paper text-ink" :class="bar ? 'max-lg:pb-[calc(var(--me-bar)+env(safe-area-inset-bottom))]' : ''">
    <a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-ctl focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand">{{ $t('common.skipToContent') }}</a>
    <SiteNav class="print:hidden" />
    <main id="main"><slot /></main>
    <SiteFooter class="print:hidden" />
    <MeTabBar v-if="bar" class="print:hidden lg:hidden" />
    <OrgToaster :lifted="bar" />
    <UiConfirmHost />
  </div>
</template>
