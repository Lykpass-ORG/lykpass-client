<script setup lang="ts">
import { Bell, CheckCheck, ChevronRight, RefreshCw } from 'lucide-vue-next'
import type { OrgNotification } from '~/composables/useNotifications'

/**
 * Every notification the bell can show, a page at a time: all of them or only the unread, grouped
 * by day, newest first. In the organizer dashboard that is the account's own news and this
 * organizer's (as the bell there); elsewhere, as the site's bell. New ones appear on the first page
 * as they arrive.
 */
const props = defineProps<{ /** The reader may see the list (signed in, session restored). */ enabled: boolean }>()
const PER_PAGE = 20
const { t, locale } = useI18n()
const auth = useAuth()
const notes = useNotifications()
const view = useNotificationView()
const f = useAuditFormat()

const unreadOnly = ref(false)
const list = useCursorPages<OrgNotification>((cursor) => notes.readPage(cursor, { unread: unreadOnly.value, limit: PER_PAGE }))
watch(
  [() => props.enabled, () => auth.activeWorkspace.value?.organizer_id, unreadOnly, locale],
  () => { if (props.enabled) void list.load() },
  { immediate: true },
)
// Something new arrived (the bell's newest changed): the first page reads itself again, quietly.
watch(() => notes.state.value.items[0]?.id, (id, old) => {
  if (props.enabled && old && id && id !== old && list.page.value === 1 && !list.turning.value) void list.load({ quiet: true })
})

const now = ref(Date.now())
watch(list.items, () => { now.value = Date.now() })
const days = computed(() => {
  const out: { key: string; title: string; items: OrgNotification[] }[] = []
  for (const n of list.items.value ?? []) {
    const key = f.dayKey(n.created_at)
    const last = out[out.length - 1]
    if (last?.key === key) last.items.push(n)
    else out.push({ key, title: f.dayTitle(n.created_at), items: [n] })
  }
  return out
})

const open = (n: OrgNotification) => {
  view.openItem(n)
  n.is_read = true // after markRead has seen it unread
}
const unread = computed(() => notes.state.value.unread)
const readAll = async () => {
  await notes.markAllRead()
  for (const n of list.items.value ?? []) n.is_read = true
  if (unreadOnly.value) void list.load()
}

// After the reader turns a page (once it has arrived), bring the top of the list back into view.
const top = `notes-${useId()}`
let turned = false
const turn = (n: number) => { turned = true; void list.go(n) }
watch(list.page, () => {
  if (!turned) return
  turned = false
  nextTick(() => document.getElementById(top)?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }))
})
watch(list.turning, (busy) => { if (!busy) nextTick(() => { turned = false }) })

const tab = 'shrink-0 whitespace-nowrap rounded-ctl px-3.5 py-2 text-sm font-semibold transition-colors max-sm:min-h-10'
</script>

<template>
  <section class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="inline-flex max-w-full rounded-card bg-grp p-1" role="radiogroup" :aria-label="t('notifications.all.show')">
        <button type="button" role="radio" :aria-checked="!unreadOnly" :class="[tab, !unreadOnly ? 'bg-surface shadow-soft' : 'text-mute hover:text-ink']" @click="unreadOnly = false">{{ t('notifications.all.everything') }}</button>
        <button type="button" role="radio" :aria-checked="unreadOnly" :class="[tab, unreadOnly ? 'bg-surface shadow-soft' : 'text-mute hover:text-ink']" @click="unreadOnly = true">
          {{ t('notifications.all.unread') }}
          <span v-if="unread" class="ml-1 rounded-tag bg-bad px-1.5 py-0.5 text-[0.68rem] font-semibold leading-none text-white tabular">{{ notes.state.value.capped || unread > 99 ? '99+' : fmtNumber(unread) }}</span>
        </button>
      </div>
      <UiAppButton variant="soft" :disabled="!unread" @click="readAll"><CheckCheck class="h-4 w-4" aria-hidden /> {{ t('notifications.markAll') }}</UiAppButton>
    </div>

    <div v-if="list.failed.value" class="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface p-4 text-sm ring-1 ring-sep" role="alert">
      <span>{{ t('notifications.all.loadError') }}</span>
      <UiAppButton variant="soft" @click="list.load()"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('notifications.all.retry') }}</UiAppButton>
    </div>

    <!-- Loading: the shape of what's coming. -->
    <ul v-else-if="!list.items.value" class="overflow-hidden rounded-card bg-surface ring-1 ring-sep" aria-busy="true" :aria-label="t('common.loading')">
      <li v-for="i in 6" :key="i" class="flex items-start gap-3 px-4 py-4" :class="i > 1 ? 'border-t border-sep' : ''">
        <span class="h-9 w-9 shrink-0 animate-pulse rounded-ctl bg-line" />
        <span class="flex-1 space-y-2"><span class="block h-4 w-2/3 animate-pulse rounded bg-line" /><span class="block h-3 w-5/6 animate-pulse rounded bg-line" /></span>
      </li>
    </ul>

    <div v-else-if="!list.items.value.length" class="rounded-card bg-surface p-8 text-center ring-1 ring-sep">
      <span class="mx-auto grid h-12 w-12 place-items-center rounded-full bg-tint text-mute"><Bell class="h-5 w-5" aria-hidden /></span>
      <h3 class="mt-3 font-display text-lg font-semibold">{{ unreadOnly ? t('notifications.empty') : t('notifications.all.emptyTitle') }}</h3>
      <p class="mx-auto mt-1 max-w-md text-sm text-mute">{{ unreadOnly ? t('notifications.all.emptyUnreadBody') : t('notifications.all.emptyBody') }}</p>
    </div>

    <div v-else :id="top" class="scroll-mt-24 space-y-6 transition-opacity duration-200" :class="list.turning.value ? 'opacity-60' : ''" :aria-busy="list.turning.value || undefined">
      <section v-for="d in days" :key="d.key" :aria-labelledby="`${top}-${d.key}`">
        <h3 :id="`${top}-${d.key}`" class="mb-2 px-1 text-sm font-semibold text-mute">{{ d.title }}</h3>
        <ol class="overflow-hidden rounded-card bg-surface ring-1 ring-sep">
          <li v-for="(n, i) in d.items" :key="n.id" :class="i ? 'border-t border-sep' : ''">
            <button type="button" class="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-tint/60 active:bg-tint/60 sm:px-5" @click="open(n)">
              <span class="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-ctl" :class="view.lookOf(n).tone"><component :is="view.lookOf(n).icon" class="h-4 w-4" aria-hidden /></span>
              <span class="min-w-0 flex-1">
                <span class="flex items-start gap-2">
                  <span class="min-w-0 break-words text-sm" :class="n.is_read ? 'font-medium text-ink-2' : 'font-semibold'">{{ n.title }}</span>
                  <i v-if="!n.is_read" class="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" role="img" :aria-label="t('notifications.unreadDot')" />
                </span>
                <span class="mt-0.5 block break-words text-sm text-mute">{{ n.body }}</span>
                <time class="mt-1 block text-xs text-mute/80" :datetime="n.created_at" :title="f.fullTime(n.created_at)">{{ view.ago(n.created_at, now) }}</time>
              </span>
              <ChevronRight v-if="view.target(n)" class="mt-2 h-4 w-4 shrink-0 text-mute" aria-hidden />
            </button>
          </li>
        </ol>
      </section>

      <UiPager :model-value="list.page.value" :pages="list.pages.value" :per-page="PER_PAGE" :count="list.items.value.length" :busy="list.turning.value" @update:model-value="turn" />
      <p v-if="list.last.value && list.pages.value > 1" class="text-center text-sm text-mute">{{ t('notifications.all.end') }}</p>
    </div>
  </section>
</template>
