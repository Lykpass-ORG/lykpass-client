<script setup lang="ts">
import { BellOff, BellRing } from 'lucide-vue-next'
import type { OrganizerNotifications } from '~/utils/api'
// Each switch asks first, then saves on its own; a failed save flips it back.
const { t } = useI18n()
const auth = useAuth()
const toast = useToast()
const { confirm } = useConfirm()
const DEFAULTS: OrganizerNotifications = { sales: true, refunds: true, low_stock: true, stream: true, marketing: false }
const prefs = computed(() => ({ ...DEFAULTS, ...(auth.state.value.organizer?.notifications ?? {}) }))
// Copy keys predate the API (lowStock); the API speaks snake_case.
const rows: { key: keyof OrganizerNotifications; copy: string }[] = [
  { key: 'sales', copy: 'sales' }, { key: 'refunds', copy: 'refunds' }, { key: 'low_stock', copy: 'lowStock' }, { key: 'stream', copy: 'stream' }, { key: 'marketing', copy: 'marketing' },
]
const items = computed(() => rows.map((r) => ({ ...r, label: t(`settings.notif.org.${r.copy}.label`), hint: t(`settings.notif.org.${r.copy}.hint`) })))
const pending = ref<Partial<OrganizerNotifications>>({})
const on = (k: keyof OrganizerNotifications) => pending.value[k] ?? prefs.value[k]
const toggle = async (k: keyof OrganizerNotifications) => {
  if (k in pending.value) return
  const next = !prefs.value[k]
  const item = items.value.find((i) => i.key === k)!
  if (!(await confirm({ icon: next ? BellRing : BellOff, tone: 'neutral', title: t(next ? 'confirm.settings.notif.onTitle' : 'confirm.settings.notif.offTitle', { label: item.label }), body: item.hint, confirmLabel: t(next ? 'confirm.settings.notif.on' : 'confirm.settings.notif.off') }))) return
  if (k in pending.value) return
  pending.value = { ...pending.value, [k]: next }
  try { await auth.saveNotifications({ [k]: next }) } catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' }) } finally {
    const { [k]: _done, ...rest } = pending.value
    pending.value = rest
  }
}
</script>

<template>
  <div>
    <p class="mb-3 text-sm text-mute">{{ t('settings.org.notif.sub') }}</p>
    <ul class="divide-y divide-sep overflow-hidden rounded-card bg-surface ring-1 ring-sep">
      <li v-for="i in items" :key="i.key" class="flex items-center justify-between gap-4 px-4 py-3.5"><div class="min-w-0"><p class="font-semibold">{{ i.label }}</p><p class="text-sm text-mute">{{ i.hint }}</p></div>
        <button type="button" role="switch" :aria-checked="on(i.key)" :aria-label="i.label" :aria-busy="i.key in pending" class="relative h-8 w-[3.25rem] shrink-0 rounded-full transition-colors duration-300 before:absolute before:-inset-x-1 before:-inset-y-2 before:content-['']" :class="on(i.key) ? 'bg-ok' : 'bg-line'" @click="toggle(i.key)"><span class="absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform duration-300 ease-expo" :class="on(i.key) ? 'translate-x-5' : ''" /></button></li>
    </ul>
    <SettingsOrganizerEmails quiet />
  </div>
</template>
