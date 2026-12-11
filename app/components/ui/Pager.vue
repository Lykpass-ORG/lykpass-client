<script setup lang="ts">
import { ChevronLeft, ChevronRight, LoaderCircle } from 'lucide-vue-next'

/**
 * Page numbers under a list: what is shown, previous and next, and the pages themselves. Renders
 * nothing when everything fits on one page.
 * With `total`, the whole list is known. Without it (a list read from the API a page at a time),
 * `pages` is how many pages are known to exist so far and `count` how many rows this page holds;
 * one more page appears each time the reader reaches the last one known. The owner of such a list
 * turns the page itself (after reading it), and `busy` holds the buttons meanwhile.
 */
const props = defineProps<{
  total?: number
  perPage: number
  pages?: number
  count?: number
  busy?: boolean
  /** Scroll this element (by id) to the top of the screen after a page change. */
  scrollTo?: string
}>()
const page = defineModel<number>({ required: true })
const { t } = useI18n()
const open = computed(() => props.total === undefined)
const pages = computed(() => Math.max(1, open.value ? props.pages ?? 1 : Math.ceil(props.total! / props.perPage)))
const from = computed(() => (page.value - 1) * props.perPage + 1)
const to = computed(() => (open.value ? from.value + Math.max(0, (props.count ?? props.perPage) - 1) : Math.min(props.total!, page.value * props.perPage)))
/** 1 … 4 5 6 … 12: the first, the last, and the ones around where you are. `0` is a gap. */
const marks = computed(() => {
  const n = pages.value
  if (n <= 7) return Array.from({ length: n }, (_, i) => i + 1)
  const near = [page.value - 1, page.value, page.value + 1].filter((p) => p > 1 && p < n)
  const out = [1]
  if (near[0]! > 2) out.push(0)
  out.push(...near)
  if (near[near.length - 1]! < n - 1) out.push(0)
  out.push(n)
  return out
})
const go = (n: number) => {
  if (props.busy || n < 1 || n > pages.value || n === page.value) return
  page.value = n
  if (props.scrollTo) nextTick(() => document.getElementById(props.scrollTo!)?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }))
}
const btn = 'grid h-10 min-w-10 max-sm:h-11 max-sm:min-w-11 pointer-coarse:h-11 pointer-coarse:min-w-11 place-items-center rounded-ctl px-2 text-sm font-semibold transition-colors disabled:opacity-40'
</script>

<template>
  <nav v-if="pages > 1" class="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2" :aria-label="t('ui.pager.label')" :aria-busy="busy || undefined">
    <p class="tabular text-sm text-mute" aria-live="polite">
      {{ open ? t('ui.pager.range', { from: fmtNumber(from), to: fmtNumber(to) }) : t('ui.pager.showing', { from: fmtNumber(from), to: fmtNumber(to), total: fmtNumber(total!) }) }}
    </p>
    <div class="flex items-center gap-1">
      <button type="button" :class="[btn, 'bg-grp text-ink-2 enabled:hover:bg-tint-2']" :disabled="busy || page <= 1" :aria-label="t('ui.pager.prev')" @click="go(page - 1)"><ChevronLeft class="h-4 w-4" aria-hidden /></button>
      <span class="tabular px-2 text-sm text-mute sm:hidden">{{ open ? t('ui.pager.page', { n: fmtNumber(page) }) : t('ui.pager.pageOf', { page: fmtNumber(page), pages: fmtNumber(pages) }) }}</span>
      <template v-for="(m, i) in marks" :key="`${m}-${i}`">
        <span v-if="!m" class="hidden w-6 text-center text-mute sm:inline" aria-hidden="true">…</span>
        <button v-else type="button" class="max-sm:hidden" :class="[btn, m === page ? 'bg-pick text-on-pick' : 'text-ink-2 enabled:hover:bg-tint-2']" :disabled="busy && m !== page" :aria-current="m === page ? 'page' : undefined" :aria-label="t('ui.pager.page', { n: fmtNumber(m) })" @click="go(m)">{{ fmtNumber(m) }}</button>
      </template>
      <button type="button" :class="[btn, 'bg-grp text-ink-2 enabled:hover:bg-tint-2']" :disabled="busy || page >= pages" :aria-label="t('ui.pager.next')" @click="go(page + 1)">
        <LoaderCircle v-if="busy" class="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
        <ChevronRight v-else class="h-4 w-4" aria-hidden />
      </button>
    </div>
  </nav>
</template>
