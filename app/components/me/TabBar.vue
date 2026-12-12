<script setup lang="ts">
/**
 * Phones and tablets: where a buyer goes most, always in reach of a thumb. Finding events has a place here and
 * Settings does not: those are behind the avatar, like on any phone. Out of the way while someone types.
 */
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const here = computed(() => meTabAt(stripLocale(route.path)))

// Android lifts everything fixed above its keyboard: the bar would cover the very field being filled in.
const typing = ref(false)
const look = () => { const el = document.activeElement; typing.value = !!el && el.matches('textarea, select, [contenteditable=true], input:not([type=checkbox], [type=radio], [type=file], [type=range], [type=button])') && matchMedia('(pointer: coarse)').matches }
const later = () => setTimeout(look, 60)
onMounted(() => { addEventListener('focusin', look); addEventListener('focusout', later) })
onBeforeUnmount(() => { removeEventListener('focusin', look); removeEventListener('focusout', later) })
</script>

<template>
  <nav class="fixed inset-x-0 bottom-0 z-40 border-t-[1.5px] border-dashed border-line bg-paper pb-[env(safe-area-inset-bottom)] transition-transform duration-200 ease-expo motion-reduce:transition-none" :class="typing ? 'translate-y-full' : ''" :inert="typing" :aria-label="t('me.nav.label')">
    <ul class="mx-auto grid max-w-lg grid-cols-4">
      <li v-for="l in ME_TABS" :key="l.id" class="min-w-0">
        <NuxtLink :to="localePath(l.to)" class="me-tab flex h-[var(--me-bar)] flex-col items-center justify-center gap-1 px-0.5" :class="here === l.id ? 'text-ink' : 'text-mute'" :aria-current="here === l.id ? 'page' : undefined">
          <span class="grid h-7 w-12 shrink-0 place-items-center rounded-ctl transition-colors duration-200" :class="here === l.id ? 'bg-brand text-on-brand' : ''"><component :is="l.icon" class="h-5 w-5" :stroke-width="here === l.id ? 2 : 1.5" aria-hidden /></span>
          <span class="max-w-full truncate text-xs leading-tight" :class="here === l.id ? 'font-semibold' : 'font-medium'">{{ t(`me.nav.${l.id === 'tickets' ? 'ticketsShort' : l.id}`) }}</span>
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
/* Held sideways there is little height and plenty of width: the name goes beside its icon. */
@media (max-height: 30rem) and (orientation: landscape) { .me-tab { flex-direction: row; gap: 0.5rem; } .me-tab > :first-child { width: 2.25rem; } }
</style>
