<script setup lang="ts">
import { CalendarClock, Check, ChevronsUpDown, History } from 'lucide-vue-next'
import type { ApiLegalVersionRef, LegalVersionStatus } from '~/utils/legal'

/*
 * Switches between the versions of a legal document. Each row says which version it is, its status and
 * the dates it applies, so nobody has to open one to find out. The rows are links (a version is a page):
 * they open in a new tab, and the arrow keys, Home and End move between them.
 * A popover under the button; a sheet from the bottom on phones.
 */
const props = defineProps<{ versions: ApiLegalVersionRef[]; version: string; to: (v: ApiLegalVersionRef) => string }>()
const { t } = useI18n()
const uid = useId()
const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ matchTrigger: true, minWidth: 384, estHeight: Math.min(props.versions.length * 64 + 48, 400) })

const reading = computed(() => props.versions.find((v) => v.version === props.version) ?? null)
const icons: Record<LegalVersionStatus, Component> = { CURRENT: Check, UPCOMING: CalendarClock, ARCHIVED: History }
const tones: Record<LegalVersionStatus, string> = { CURRENT: 'bg-ok-tint text-ok', UPCOMING: 'bg-info-tint text-info', ARCHIVED: 'bg-tint-2 text-mute' }

const long = (iso: string) => fmtDate(iso, { day: 'numeric', month: 'long', year: 'numeric' }, 'UTC')
// Newest first, so the version that replaced one is the row above it.
const dates = (v: ApiLegalVersionRef, i: number) => {
  const next = props.versions[i - 1]
  if (v.status === 'UPCOMING') return t('legal.doc.takesEffect', { date: long(v.effective_at) })
  if (v.status === 'ARCHIVED' && next) return t('legal.doc.applied', { from: long(v.effective_at), to: long(next.effective_at) })
  return t('legal.doc.inForce', { date: long(v.effective_at) })
}

const rows = () => [...(panel.value?.querySelectorAll<HTMLElement>('a') ?? [])]
watch(open, (v) => { if (v) nextTick(() => (rows().find((r) => r.getAttribute('aria-current')) ?? rows()[0])?.focus({ preventScroll: true })) })
const onTriggerKey = (e: KeyboardEvent) => {
  if (!open.value && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); toggle() }
}
const onPanelKey = (e: KeyboardEvent) => {
  const all = rows()
  const i = all.indexOf(document.activeElement as HTMLElement)
  const next = { ArrowDown: (i + 1) % all.length, ArrowUp: (i - 1 + all.length) % all.length, Home: 0, End: all.length - 1 }[e.key]
  if (next !== undefined) { e.preventDefault(); all[next]?.focus() }
  // The panel sits at the end of the page, so Tab goes back to where the reader was.
  else if (e.key === 'Tab') { e.preventDefault(); close(true) }
}
</script>

<template>
  <div class="min-w-0">
    <p :id="`${uid}-label`" class="mb-1 text-xs font-medium text-mute">{{ t('legal.doc.pickVersion') }}</p>
    <button :id="`${uid}-button`" ref="trigger" type="button" aria-haspopup="true" :aria-expanded="open" :aria-controls="open ? `${uid}-panel` : undefined" :aria-labelledby="`${uid}-label ${uid}-button`"
      class="group field-draw flex min-h-11 w-full items-center justify-between gap-3 rounded-ctl border border-line bg-surface py-1.5 pl-3.5 pr-3 text-left hover:border-mute/40 focus-visible:outline-none sm:min-w-[17rem]"
      :class="open ? 'is-drawn bg-tint' : ''" @click="toggle" @keydown="onTriggerKey">
      <span class="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
        <span class="text-[0.95rem] font-medium tabular-nums">{{ version }}</span>
        <span v-if="reading" class="rounded-tag px-1.5 py-0.5 text-xs font-medium" :class="tones[reading.status]">{{ t(`legal.status.${reading.status}`) }}</span>
      </span>
      <ChevronsUpDown class="h-4 w-4 shrink-0 text-mute transition-colors duration-150 group-hover:text-ink" :stroke-width="1.5" aria-hidden />
    </button>
    <Teleport to="body">
      <Transition name="pop">
        <div v-if="open" class="fixed inset-0 z-[125] sm:pointer-events-none">
          <div v-if="sheet" class="absolute inset-0 bg-night/40" aria-hidden="true" @click="close()" />
          <div :id="`${uid}-panel`" ref="panel"
            class="pop-panel pointer-events-auto overflow-y-auto border border-line bg-surface p-1.5 shadow-lift"
            :class="sheet ? 'absolute inset-x-0 bottom-0 max-h-[70dvh] overscroll-contain rounded-t-panel pb-[max(1.5rem,env(safe-area-inset-bottom))]' : 'rounded-card'" :style="sheet ? undefined : style" @keydown="onPanelKey">
            <div v-if="sheet" class="mx-auto mb-2 mt-1 h-1.5 w-10 rounded-full bg-line" aria-hidden="true" />
            <p :id="`${uid}-title`" class="px-3 pb-1.5 pt-1.5 text-xs font-medium text-mute">{{ t('legal.history.title') }}</p>
            <ul class="space-y-0.5" :aria-labelledby="`${uid}-title`">
              <li v-for="(v, i) in versions" :key="v.version">
                <NuxtLink :to="to(v)" :aria-current="v.version === version ? 'page' : undefined"
                  class="flex items-start gap-3 rounded-ctl px-3 py-2.5 transition-colors duration-150 hover:bg-tint focus-visible:bg-tint focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink active:bg-tint-2" :class="v.version === version ? 'bg-tint' : ''" @click="close(true)">
                  <span class="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-ctl" :class="tones[v.status]" aria-hidden="true"><component :is="icons[v.status]" class="h-4 w-4" :stroke-width="1.75" /></span>
                  <span class="min-w-0 flex-1">
                    <span class="flex flex-wrap items-baseline gap-x-2">
                      <span class="text-[0.95rem] font-medium tabular-nums">{{ v.version }}</span>
                      <span class="text-xs font-medium" :class="{ CURRENT: 'text-ok', UPCOMING: 'text-info', ARCHIVED: 'text-mute' }[v.status]">{{ t(`legal.status.${v.status}`) }}</span>
                    </span>
                    <span class="mt-0.5 block text-balance text-[0.8125rem] leading-snug text-mute">{{ dates(v, i) }}</span>
                  </span>
                  <span v-if="v.version === version" class="mt-2.5 h-2 w-2 shrink-0 rounded-full bg-brand" :title="t('legal.history.reading')" />
                </NuxtLink>
              </li>
            </ul>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
