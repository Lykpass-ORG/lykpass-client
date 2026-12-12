<script setup lang="ts">
import { ArrowRight, Plus } from 'lucide-vue-next'
/** Wide screens: the buyer's four places, and under them the way over to organizing. */
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const here = computed(() => meLinkAt(stripLocale(route.path)))
const { state } = useOverview()
const count = computed(() => state.value.data?.upcoming_count ?? 0)
const { list, start } = useMyOrganizers()
const SHOWN = 4
</script>

<template>
  <div>
    <nav class="sticky top-16 flex max-h-[calc(100dvh-4rem)] flex-col gap-8 overflow-y-auto overscroll-contain pb-8 pt-10" :aria-label="t('me.nav.label')">
      <ul class="space-y-1">
        <li v-for="l in ME_LINKS" :key="l.id">
          <NuxtLink :to="localePath(l.to)" class="flex min-h-11 items-center gap-3 rounded-ctl px-3 py-2 text-[0.95rem] transition-colors duration-150" :class="here === l.id ? 'bg-tint font-semibold text-ink' : 'text-ink-2 hover:bg-tint'" :aria-current="here === l.id ? 'page' : undefined">
            <component :is="l.icon" class="h-5 w-5 shrink-0" :class="here === l.id ? 'text-brand-ink' : 'text-mute'" :stroke-width="here === l.id ? 2 : 1.5" aria-hidden />
            <span class="min-w-0 flex-1 [overflow-wrap:anywhere]">{{ t(`me.nav.${l.id}`) }}</span>
            <span v-if="l.id === 'tickets' && count" class="tabular shrink-0 text-sm font-medium text-mute"><span aria-hidden="true">{{ count }}</span><span class="sr-only">{{ t('me.nav.waiting', { n: count }, count) }}</span></span>
          </NuxtLink>
        </li>
      </ul>
      <section class="border-t border-line pt-5" aria-labelledby="sn-org">
        <h2 id="sn-org" class="px-3 font-sans text-sm font-medium text-mute">{{ t('me.org.title') }}</h2>
        <ul v-if="list.length" class="mt-2 space-y-1">
          <li v-for="o in list.slice(0, SHOWN)" :key="o.id">
            <NuxtLink :to="o.to" class="group flex min-h-12 items-center gap-3 rounded-ctl px-3 py-1.5 transition-colors duration-150 hover:bg-tint" :aria-label="t('me.org.open', { org: o.name, role: o.role })">
              <UiOrgMark :src="o.logo" :name="o.name" class="h-8 w-8 rounded-lg text-xs" />
              <span class="min-w-0 flex-1"><span class="block truncate text-sm font-medium">{{ o.name }}</span><span class="block truncate text-xs text-mute">{{ o.role }}</span></span>
              <span v-if="o.unread" class="min-w-5 shrink-0 rounded-full bg-brand px-1.5 py-px text-center text-[0.7rem] font-semibold tabular-nums leading-[1.125rem] text-on-brand">{{ o.unread }}</span>
              <ArrowRight v-else class="h-4 w-4 shrink-0 text-mute opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden />
            </NuxtLink>
          </li>
        </ul>
        <NuxtLink v-if="list.length > SHOWN" :to="localePath('/organizer')" class="flex min-h-10 items-center px-3 text-sm font-medium text-brand-ink underline-offset-4 hover:underline">{{ t('me.org.more', { n: list.length - SHOWN }, list.length - SHOWN) }}</NuxtLink>
        <NuxtLink v-if="!list.length" :to="start.to" class="mt-2 flex items-start gap-3 rounded-ctl px-3 py-2.5 transition-colors duration-150 hover:bg-tint">
          <Plus class="mt-0.5 h-5 w-5 shrink-0 text-mute" :stroke-width="1.5" aria-hidden />
          <span class="min-w-0"><span class="block text-[0.95rem]">{{ start.label }}</span><span class="block text-xs leading-snug text-mute">{{ start.hint }}</span></span>
        </NuxtLink>
      </section>
    </nav>
  </div>
</template>
