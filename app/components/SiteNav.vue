<script setup lang="ts">
import { Menu, Ticket, X } from 'lucide-vue-next'
const open = ref(false)
const route = useRoute()
const links = [
  { to: '/events', label: 'Discover' },
  { to: '/events?q=online', label: 'Online events' },
  { to: '/saved', label: 'Saved' },
  { to: '/tickets', label: 'My tickets' },
  { to: '/support', label: 'Help' },
]
watch(() => route.fullPath, () => (open.value = false))
watch(open, (v) => { if (import.meta.client) document.body.style.overflow = v ? 'hidden' : '' })
</script>

<template>
  <header class="sticky top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4">
    <nav aria-label="Main" class="mx-auto flex max-w-[78rem] items-center justify-between gap-2 rounded-full bg-surface/95 py-2 pl-4 pr-2 shadow-soft ring-1 ring-line backdrop-blur sm:pl-5">
      <NuxtLink to="/" aria-label="Lykpass home" class="shrink-0 rounded-full"><BrandLogo /></NuxtLink>
      <ul class="hidden items-center gap-1 lg:flex">
        <li v-for="l in links" :key="l.to">
          <NuxtLink :to="l.to" class="whitespace-nowrap rounded-full px-4 py-2 text-[0.93rem] font-medium text-ink/75 transition-colors hover:bg-tint hover:text-ink">{{ l.label }}</NuxtLink>
        </li>
      </ul>
      <div class="flex items-center gap-1.5 sm:gap-2">
        <ThemeToggle />
        <NuxtLink to="/organizer" class="hidden whitespace-nowrap rounded-full px-4 py-2.5 text-[0.93rem] font-semibold text-ink hover:bg-tint md:inline-flex">Create event</NuxtLink>
        <span class="hidden md:block"><UiAppButton to="/tickets"><Ticket class="h-4 w-4" aria-hidden /> My tickets</UiAppButton></span>
        <button type="button" class="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-night text-white lg:hidden" :aria-expanded="open" aria-controls="mobile-menu" :aria-label="open ? 'Close menu' : 'Open menu'" @click="open = !open">
          <X v-if="open" class="h-5 w-5" aria-hidden /><Menu v-else class="h-5 w-5" aria-hidden />
        </button>
      </div>
    </nav>
    <div id="mobile-menu" class="on-ink fixed inset-x-3 top-[4.75rem] origin-top rounded-[var(--radius-panel)] bg-night p-6 text-white shadow-lift ring-1 ring-white/10 transition-[opacity,transform] duration-500 ease-expo lg:hidden"
      :class="open ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-3 opacity-0'" :aria-hidden="!open">
      <ul>
        <li v-for="l in [...links, { to: '/organizer', label: 'Create event' }]" :key="l.to">
          <NuxtLink :to="l.to" :tabindex="open ? 0 : -1" class="block border-b border-white/10 py-4 font-display text-2xl font-bold tracking-[-0.03em]">{{ l.label }}</NuxtLink>
        </li>
      </ul>
    </div>
  </header>
</template>
