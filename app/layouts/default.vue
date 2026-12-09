<template>
  <div class="min-h-screen bg-paper text-ink">
    <a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand">{{ $t('common.skipToContent') }}</a>
    <SiteNav />
    <main id="main"><slot /></main>
    <SiteFooter />
    <OrgToaster />
  </div>
</template>
