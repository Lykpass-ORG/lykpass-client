<script setup lang="ts">
import { BadgeCheck, Building2, CalendarDays, ChevronDown, Copy, History, KeyRound, Laptop, Megaphone, Settings2, Ticket, TicketPercent, Smartphone, Sparkles, UserRound, UsersRound, Wallet } from 'lucide-vue-next'
import type { ApiAuditEntry, AuditCategory } from '~/utils/api'

/**
 * One line of an audit trail: who, what, when, and on demand everything else (each change before →
 * after, the device, the IP address and a reference to quote to support).
 * `staff` is the LykPass admin view: real names of staff, the organizer each entry belongs to, and
 * names that narrow the trail to that person or organizer when clicked. `personal` is someone reading
 * their own account: a failed sign-in comes with what to do if it wasn't them.
 */
const props = defineProps<{ entry: ApiAuditEntry; open: boolean; staff?: boolean; personal?: boolean }>()
const emit = defineEmits<{
  toggle: []
  person: [id: string, name: string]
  organizer: [id: string, name: string]
  subject: [type: string, id: string, label: string]
}>()
const { t } = useI18n()
const toast = useToast()
const f = useAuditFormat()

const icons: Record<AuditCategory, Component> = { events: CalendarDays, orders: Ticket, coupons: TicketPercent, team: UsersRound, payouts: Wallet, verification: BadgeCheck, profile: Building2, account: UserRound, security: KeyRound, platform: Settings2, marketing: Megaphone }
const e = computed(() => props.entry)
const name = computed(() => (e.value.actor.is_you ? t('audit.you') : e.value.actor.name))
const initial = computed(() => (e.value.actor.name || '?').trim().slice(0, 1).toUpperCase())
const id = computed(() => `ad-${e.value.id}`)
const copyRef = async () => {
  try { await navigator.clipboard.writeText(e.value.request_id ?? e.value.id); toast.push(t('audit.copied')) } catch { /* no clipboard: the reference stays on screen */ }
}
const route = useRoute()
const failedSignIn = computed(() => props.personal && e.value.action === 'security.sign_in_failed')
const subject = computed(() => (!props.personal && e.value.subject?.id && e.value.subject.label ? { type: e.value.subject.type, id: e.value.subject.id, label: e.value.subject.label } : null))
</script>

<template>
  <div>
    <button type="button" class="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-tint/60" :aria-expanded="open" :aria-controls="id" @click="emit('toggle')">
      <!-- Who: a person's initial, or LykPass's own mark for support and automatic updates. -->
      <span class="relative shrink-0">
        <span v-if="e.actor.type === 'USER' || (staff && e.actor.type === 'ADMIN')" class="grid h-10 w-10 place-items-center rounded-full bg-tint-2 text-sm font-semibold" aria-hidden="true">{{ initial }}</span>
        <span v-else class="grid h-10 w-10 place-items-center rounded-full bg-brand-soft text-brand-ink" aria-hidden="true"><Sparkles class="h-4 w-4" /></span>
        <span class="absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full bg-surface text-mute ring-1 ring-sep" aria-hidden="true"><component :is="icons[e.category] ?? History" class="h-3 w-3" /></span>
      </span>
      <span class="min-w-0 flex-1">
        <span class="block break-words text-[0.95rem] leading-snug"><span class="font-semibold">{{ name }}</span> <span class="text-ink/80">· {{ e.summary }}</span></span>
        <span class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8rem] text-mute">
          <time :datetime="e.occurred_at" :title="f.fullTime(e.occurred_at)" class="tabular">{{ f.time(e.occurred_at) }}</time>
          <template v-if="staff">
            <span aria-hidden="true">·</span>
            <span class="inline-flex min-w-0 max-w-full items-center gap-1"><Building2 class="h-3.5 w-3.5 shrink-0" aria-hidden /><span class="truncate">{{ e.organizer_name ?? (e.organizer_id ? t('adminAudit.unknownOrganizer') : t('adminAudit.noOrganizer')) }}</span></span>
          </template>
          <template v-else-if="e.changes.length">
            <span aria-hidden="true">·</span>
            <span>{{ e.changes.map((c) => c.label).slice(0, 3).join(', ') }}{{ e.changes.length > 3 ? ` +${e.changes.length - 3}` : '' }}</span>
          </template>
          <span v-if="staff && e.actor.type === 'ADMIN'" class="rounded-tag bg-info-tint px-2 py-0.5 text-[0.7rem] font-semibold text-info">{{ t('adminAudit.staffBadge') }}</span>
          <span v-if="e.severity === 'CRITICAL'" class="rounded-tag bg-bad-tint px-2 py-0.5 text-[0.7rem] font-semibold text-bad">{{ t('audit.important') }}</span>
        </span>
      </span>
      <ChevronDown class="mt-1 h-4 w-4 shrink-0 text-mute transition-transform" :class="open ? 'rotate-180' : ''" aria-hidden />
      <span class="sr-only">{{ open ? t('audit.hideDetails') : t('audit.details') }}</span>
    </button>

    <div v-if="open" :id="id" class="space-y-4 border-t border-sep bg-paper/50 px-4 py-4 sm:pl-[4.25rem]">
      <p v-if="!staff && e.actor.type !== 'USER'" class="text-sm text-mute">{{ e.actor.type === 'ADMIN' ? t('audit.staffHint') : t('audit.systemHint') }}</p>
      <p v-else-if="staff && e.actor.type === 'SYSTEM'" class="text-sm text-mute">{{ t('adminAudit.systemHint') }}</p>
      <div v-if="failedSignIn" class="flex flex-wrap items-center justify-between gap-3 rounded-card bg-warn-tint p-3.5 text-sm" role="note">
        <span class="min-w-0">{{ t('audit.personal.failedHint') }}</span>
        <NuxtLink :to="{ query: { ...route.query, tab: 'security' } }" class="shrink-0 rounded-ctl bg-surface px-3 py-1.5 font-semibold ring-1 ring-line hover:bg-tint">{{ t('audit.personal.secure') }}</NuxtLink>
      </div>

      <div v-if="e.changes.length">
        <h4 class="text-sm font-semibold">{{ t('audit.changed') }}</h4>
        <dl class="mt-2 divide-y divide-sep overflow-hidden rounded-card bg-surface ring-1 ring-sep">
          <div v-for="c in e.changes" :key="c.field" class="grid gap-1 px-3.5 py-2.5 text-sm sm:grid-cols-[10rem_1fr]">
            <dt class="font-semibold">{{ c.label }}</dt>
            <dd v-if="f.longText(c)" class="text-mute">{{ t('audit.updated') }}</dd>
            <dd v-else class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span class="sr-only">{{ t('audit.before') }}:</span>
              <span class="min-w-0 break-words text-mute" :class="f.blank(c.before) ? 'italic' : 'line-through decoration-mute/40'">{{ f.show(c, c.before) }}</span>
              <span aria-hidden="true" class="text-mute">→</span>
              <span class="sr-only">{{ t('audit.after') }}:</span>
              <span class="min-w-0 break-words" :class="f.blank(c.after) ? 'italic text-mute' : 'font-semibold'">{{ f.show(c, c.after) }}</span>
            </dd>
          </div>
        </dl>
      </div>

      <dl class="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div class="min-w-0"><dt class="text-mute">{{ t('audit.when') }}</dt><dd>{{ f.fullTime(e.occurred_at) }}</dd></div>
        <div v-if="e.actor.email" class="min-w-0"><dt class="text-mute">{{ t('audit.csv.person') }}</dt><dd class="break-words">{{ e.actor.name }} · {{ e.actor.email }}</dd></div>
        <div v-if="staff && e.organizer_id" class="min-w-0"><dt class="text-mute">{{ t('adminAudit.organizer') }}</dt><dd class="break-words">{{ e.organizer_name ?? t('adminAudit.unknownOrganizer') }}</dd></div>
        <div v-if="e.user_agent" class="min-w-0"><dt class="text-mute">{{ t('audit.device') }}</dt><dd class="flex items-center gap-1.5"><component :is="f.isMobile(e.user_agent) ? Smartphone : Laptop" class="h-4 w-4 shrink-0 text-mute" aria-hidden /> {{ f.device(e.user_agent) }}</dd></div>
        <div v-if="e.ip_address" class="min-w-0"><dt class="text-mute">{{ t('audit.ip') }}</dt><dd class="tabular break-all">{{ e.ip_address }}</dd></div>
        <div class="min-w-0 sm:col-span-2">
          <dt class="text-mute">{{ t('audit.ref') }}</dt>
          <dd class="flex flex-wrap items-center gap-2">
            <code class="break-all rounded bg-tint px-1.5 py-0.5 text-[0.8rem]">{{ e.request_id ?? e.id }}</code>
            <button type="button" class="inline-flex items-center gap-1 rounded-ctl px-2 py-1 text-[0.8rem] font-semibold text-brand-ink hover:bg-tint" @click="copyRef"><Copy class="h-3.5 w-3.5" aria-hidden /> {{ t('audit.copy') }}</button>
          </dd>
          <p v-if="!staff" class="mt-1 text-[0.8rem] text-mute">{{ t('audit.refHint') }}</p>
        </div>
      </dl>

      <!-- Narrow the trail from here: the thing's whole story, or (for staff) one person or organizer. -->
      <div v-if="subject || (staff && (e.actor.id || e.organizer_id))" class="flex flex-wrap gap-2">
        <button type="button" v-if="subject" class="inline-flex max-w-full items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-sm font-semibold ring-1 ring-line transition-colors hover:bg-tint" @click="emit('subject', subject.type, subject.id, subject.label)"><History class="h-4 w-4 shrink-0" aria-hidden /> <span class="truncate">{{ t('audit.subjectHistory', { name: subject.label }) }}</span></button>
        <button type="button" v-if="staff && e.actor.id" class="inline-flex max-w-full items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-sm font-semibold ring-1 ring-line transition-colors hover:bg-tint" @click="emit('person', e.actor.id, e.actor.name)"><UserRound class="h-4 w-4 shrink-0" aria-hidden /> <span class="truncate">{{ t('adminAudit.byPerson', { name: e.actor.name }) }}</span></button>
        <button type="button" v-if="staff && e.organizer_id" class="inline-flex max-w-full items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-sm font-semibold ring-1 ring-line transition-colors hover:bg-tint" @click="emit('organizer', e.organizer_id, e.organizer_name ?? t('adminAudit.unknownOrganizer'))"><Building2 class="h-4 w-4 shrink-0" aria-hidden /> <span class="truncate">{{ t('adminAudit.byOrganizer', { name: e.organizer_name ?? t('adminAudit.unknownOrganizer') }) }}</span></button>
      </div>
    </div>
  </div>
</template>
