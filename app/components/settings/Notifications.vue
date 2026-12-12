<script setup lang="ts">
import { BellOff, BellRing, RefreshCw } from 'lucide-vue-next'
import type { UserNotifications } from '~/utils/api'
/**
 * Which emails the signed-in person wants about the events they go to, kept on their account. Each switch
 * asks first, then saves on its own; a failed save leaves it as it was. Tickets and receipts always go out.
 */
const { t } = useI18n()
const api = useApi()
const toast = useToast()
const { confirm } = useConfirm()
const prefs = ref<UserNotifications | null>(null)
const failed = ref(false)
const read = async () => {
  failed.value = false
  try { prefs.value = (await api.get<UserNotifications>('/users/me/notifications', true)).data } catch { failed.value = true }
}
onMounted(read)

type Key = keyof UserNotifications
const copy = (key: Key | 'tickets') => ({ label: t(`settings.notif.attendee.${key}.label`), hint: t(`settings.notif.attendee.${key}.hint`) })
const items = computed(() => [{ key: 'tickets' as const, locked: true, ...copy('tickets') }, ...(['reminders', 'live', 'news'] as const).map((key) => ({ key, locked: false, ...copy(key) }))])
const saving = ref<Partial<UserNotifications>>({})
const on = (key: Key | 'tickets') => key === 'tickets' || (saving.value[key] ?? prefs.value?.[key] ?? false)
const toggle = async (key: Key | 'tickets') => {
  if (key === 'tickets' || !prefs.value || key in saving.value) return
  const next = !prefs.value[key]
  const { label, hint } = copy(key)
  if (!(await confirm({ icon: next ? BellRing : BellOff, tone: 'neutral', title: t(next ? 'confirm.settings.notif.onTitle' : 'confirm.settings.notif.offTitle', { label }), body: hint, confirmLabel: t(next ? 'confirm.settings.notif.on' : 'confirm.settings.notif.off') }))) return
  if (key in saving.value) return
  saving.value = { ...saving.value, [key]: next }
  try {
    const saved = (await api.patch<UserNotifications>('/users/me/notifications', { [key]: next })).data
    // Only this switch: another one may have been saved while this answer was on its way.
    prefs.value = { ...prefs.value, [key]: saved[key] }
  } catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' }) } finally {
    const { [key]: _done, ...rest } = saving.value
    saving.value = rest
  }
}
</script>

<template>
  <div>
    <div v-if="failed" class="rounded-card bg-surface p-6 text-center ring-1 ring-sep" role="alert">
      <p class="text-sm text-mute">{{ t('settings.notif.failed') }}</p>
      <UiAppButton class="mt-4" variant="soft" @click="read"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('common.retry') }}</UiAppButton>
    </div>
    <div v-else-if="!prefs" class="h-72 animate-pulse rounded-card bg-surface ring-1 ring-sep" aria-busy="true" :aria-label="t('common.loading')" />
    <template v-else>
      <p class="mb-3 text-sm text-mute">{{ t('settings.notif.attendeeNote') }}</p>
      <ul class="divide-y divide-sep overflow-hidden rounded-card bg-surface ring-1 ring-sep">
        <li v-for="i in items" :key="i.key" class="flex items-center justify-between gap-4 px-4 py-3.5"><div class="min-w-0"><p class="font-semibold">{{ i.label }}</p><p class="text-sm text-mute">{{ i.hint }}</p></div>
          <button type="button" role="switch" :aria-checked="on(i.key)" :aria-label="i.label" :aria-busy="i.key in saving" :disabled="i.locked" class="relative h-8 w-[3.25rem] shrink-0 rounded-full transition-colors duration-300 before:absolute before:-inset-x-1 before:-inset-y-2 before:content-[''] disabled:opacity-60" :class="on(i.key) ? 'bg-ok' : 'bg-line'" @click="toggle(i.key)"><span class="absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform duration-300 ease-expo" :class="on(i.key) ? 'translate-x-5' : ''" /></button></li>
      </ul>
    </template>
    <!-- Organizers' own emails are a separate yes, one organizer at a time. -->
    <SettingsOrganizerEmails />
  </div>
</template>
