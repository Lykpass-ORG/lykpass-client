<script setup lang="ts">
import { ChevronRight, Plus } from 'lucide-vue-next'
/** Home on phones and tablets, where there is no side: the organizers someone runs, or the way to become one. */
const { t } = useI18n()
const { list, start } = useMyOrganizers()
const row = 'flex min-h-[3.75rem] items-center gap-3.5 px-4 py-2.5 transition-colors duration-150 hover:bg-tint active:bg-tint'
</script>

<template>
  <section aria-labelledby="mo-h">
    <h2 id="mo-h" class="font-display text-3xl font-semibold leading-tight">{{ t('me.org.title') }}</h2>
    <ul class="mt-3 divide-y divide-line overflow-hidden rounded-card bg-surface ring-1 ring-line">
      <li v-for="o in list" :key="o.id">
        <NuxtLink :to="o.to" :class="row" :aria-label="t('me.org.open', { org: o.name, role: o.role })">
          <UiOrgMark :src="o.logo" :name="o.name" class="h-10 w-10 rounded-xl text-sm" />
          <span class="min-w-0 flex-1"><span class="block truncate font-medium">{{ o.name }}</span><span class="block truncate text-sm text-mute">{{ o.role }}</span></span>
          <span v-if="o.unread" class="min-w-6 shrink-0 rounded-full bg-brand px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums text-on-brand">{{ o.unread }}</span>
          <ChevronRight class="h-4 w-4 shrink-0 text-mute" aria-hidden />
        </NuxtLink>
      </li>
      <li v-if="!list.length">
        <NuxtLink :to="start.to" :class="row">
          <span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-tint"><Plus class="h-5 w-5" :stroke-width="1.5" aria-hidden /></span>
          <span class="min-w-0 flex-1"><span class="block font-medium">{{ start.label }}</span><span class="block text-sm text-mute">{{ start.hint }}</span></span>
          <ChevronRight class="h-4 w-4 shrink-0 text-mute" aria-hidden />
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>
