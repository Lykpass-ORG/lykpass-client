<script setup lang="ts">
const cols = [
  { title: 'Attendees', links: [['Discover events', '/events'], ['Saved events', '/saved'], ['My tickets', '/tickets'], ['Your account', '/account'], ['Help and support', '/support'], ['Privacy and AI data', '/privacy']] },
  { title: 'Organizers', links: [['Create an event', '/organizer'], ['Pricing and forecasts', '/organizer'], ['Online events', '/organizer']] },
]
</script>

<template>
  <footer class="mt-24 bg-paper">
    <div class="mx-auto grid max-w-[78rem] grid-cols-2 gap-10 px-5 py-14 sm:px-8 sm:py-16 md:grid-cols-[1.5fr_1fr_1fr]">
      <div class="col-span-2 md:col-span-1">
        <BrandLogo />
        <p class="mt-4 max-w-[22rem] text-[0.95rem] leading-relaxed text-mute">AI chooses, ranks and explains. The database decides what is true. Every price, date and ticket you see is read from real records.</p>
      </div>
      <nav v-for="c in cols" :key="c.title" :aria-label="c.title">
        <h2 class="font-sans text-[0.85rem] font-semibold tracking-normal text-ink">{{ c.title }}</h2>
        <ul class="mt-4 space-y-2.5">
          <li v-for="[label, to] in c.links" :key="label"><NuxtLink :to="to!" class="text-[0.95rem] text-mute transition-colors hover:text-brand-ink">{{ label }}</NuxtLink></li>
        </ul>
      </nav>
    </div>
    <div class="mx-auto flex max-w-[78rem] flex-col gap-2 border-t border-line px-5 py-6 text-[0.82rem] text-mute sm:flex-row sm:justify-between sm:px-8">
      <p>© 2026 Lykpass.</p>
      <p>Prototype with sample events. Prices and availability shown are sample data.</p>
    </div>
  </footer>
</template>
