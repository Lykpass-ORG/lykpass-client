<script setup lang="ts">
import { KeyRound, Laptop, LogOut, RefreshCw, Smartphone } from 'lucide-vue-next'
import type { ApiSession } from '~/utils/api'
// Password and signed-in devices, straight from the API. Changing the password signs the other devices out.
const { t } = useI18n()
const auth = useAuth()
const toast = useToast()
const { confirm } = useConfirm()
const user = computed(() => auth.state.value.user)
const hasPassword = computed(() => user.value?.has_password !== false)

/* ---- password ---- */
const pw = reactive({ cur: '', next: '' })
const { fields, form, reset, fail } = useFormErrors()
const busy = ref(false)
const changePassword = async () => {
  reset()
  if (hasPassword.value && !pw.cur) fields.value.current_password = t('settings.org.password.err.current')
  const problem = passwordProblem(pw.next)
  if (problem) fields.value.new_password = t(`auth.err.password.${problem}`)
  else if (hasPassword.value && pw.next === pw.cur) fields.value.new_password = t('settings.org.password.err.same')
  if (Object.keys(fields.value).length) return
  const kind = hasPassword.value ? 'change' : 'set'
  if (!(await confirm({ icon: KeyRound, tone: 'neutral', title: t(`confirm.settings.password.${kind}.title`), body: t(`confirm.settings.password.${kind}.body`), confirmLabel: hasPassword.value ? t('settings.security.pw.change') : t('settings.org.password.set') }))) return
  busy.value = true
  try {
    const res = await auth.changePassword(pw.cur, pw.next)
    pw.cur = ''; pw.next = ''
    toast.push(res.message)
    void list.refresh()
  } catch (e) {
    fail(e)
    // "Wrong current password" comes back as a form-level error; it belongs under that field.
    if (isApiError(e) && e.code === 'INVALID_CURRENT_PASSWORD') { fields.value = { current_password: e.message }; form.value = '' }
  } finally { busy.value = false }
}

/* ---- devices ---- */
const PER_PAGE = 5
const list = useCursorPages<ApiSession>((cursor) => auth.listSessions(cursor, PER_PAGE))
const gone = ref(new Set<string>()) // signed out since the page was read: hidden at once, then the pages close up
const sessions = computed(() => list.items.value?.filter((s) => !gone.value.has(s.id)) ?? null)
const others = computed(() => list.pages.value > 1 || !!sessions.value?.some((s) => !s.is_current))
const working = ref('')
const now = ref(Date.now())
watch(list.items, () => { now.value = Date.now() })
const drop = (ids: string[]) => { gone.value = new Set([...gone.value, ...ids]); void list.refresh() }
// Kept true while it is on screen: a device signed out anywhere goes at once, a new sign-in (it leaves a
// notification) appears at once, and who is active is read again every minute and when the tab is looked at.
const ended = useEndedSessions()
watch(ended, drop)
const { state: bell } = useNotifications()
watch(() => bell.value.items.find((n) => n.category === 'security')?.id, (id, was) => { if (id && id !== was) void list.refresh() })
const look = () => { if (document.visibilityState === 'visible' && !list.turning.value) void list.refresh() }
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => { void list.load(); timer = setInterval(look, 60_000); document.addEventListener('visibilitychange', look) })
onBeforeUnmount(() => { clearInterval(timer); document.removeEventListener('visibilitychange', look) })
/** Turn the page; on a phone the list is taller than the screen, so its top comes back into view. */
const turn = async (n: number) => {
  const was = list.page.value
  await list.go(n)
  await nextTick()
  const top = document.getElementById('se-h')
  if (top && list.page.value !== was && top.getBoundingClientRect().top < 72) top.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}
const name = (s: ApiSession) => {
  const d = describeDevice(s.user_agent)
  return d.browser && d.os ? t('settings.org.sessions.browserOn', { browser: d.browser, os: d.os }) : d.browser || d.os || t('settings.org.sessions.unknown')
}
const { ago } = useNotificationView()
const signedInOn = (s: ApiSession) => fmtDate(s.created_at, { day: 'numeric', month: 'short' }, Intl.DateTimeFormat().resolvedOptions().timeZone)
const failToast = (e: unknown) => toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' })
const signOut = async (s: ApiSession) => {
  if (!(await confirm({ icon: LogOut, title: t('confirm.settings.device.title'), body: t('confirm.settings.device.body', { device: name(s) }), confirmLabel: t('settings.security.sessions.signOut') }))) return
  working.value = s.id
  try { const res = await auth.revokeSession(s.id); drop([s.id]); toast.push(res.message) } catch (e) { failToast(e); void list.refresh() } finally { working.value = '' }
}
/** This device: the same question and goodbye as in the account menu (the buyer's side has no such menu). */
const leaving = ref(false)
const localePath = useLocalePath()
// Sync, and not the dialog's own "done": on the buyer's page this list is gone the moment nobody is signed in.
watch(auth.signedIn, (yes) => { if (!yes && leaving.value) void navigateTo(localePath('/')) }, { flush: 'sync' })
const signOutOthers = async () => {
  if (!(await confirm({ icon: LogOut, title: t('confirm.settings.devices.title'), body: t('confirm.settings.devices.body'), confirmLabel: t('settings.security.sessions.signOutOthers') }))) return
  working.value = 'all'
  try { const res = await auth.revokeOtherSessions(); await list.load({ quiet: true }); toast.push(res.message) } catch (e) { failToast(e); void list.refresh() } finally { working.value = '' }
}
</script>

<template>
  <div class="space-y-10">
    <section aria-labelledby="pw-h">
      <h3 id="pw-h" class="font-display text-xl font-semibold">{{ t('settings.security.pw.title') }}</h3>
      <p class="mt-0.5 text-sm text-mute">{{ hasPassword ? t('settings.org.password.sub') : t('settings.org.password.subSet') }}</p>
      <form class="mt-4 max-w-md space-y-4" novalidate @submit.prevent="changePassword">
        <p v-if="form" class="rounded-card bg-bad-tint p-3.5 text-sm text-bad" role="alert">{{ form }}</p>
        <!-- Lets password managers pair the new password with the right account. -->
        <input type="email" :value="user?.email" autocomplete="username" class="sr-only" tabindex="-1" aria-hidden="true" readonly>
        <UiAppField v-if="hasPassword" v-model="pw.cur" :label="t('settings.security.pw.current')" type="password" autocomplete="current-password" :error="fields.current_password" />
        <UiAppField v-model="pw.next" :label="t('settings.security.pw.new')" type="password" autocomplete="new-password" :hint="t('auth.passwordHint')" :error="fields.new_password" />
        <UiAppButton type="submit" class="w-full sm:w-auto" :disabled="busy">{{ busy ? t('auth.working') : hasPassword ? t('settings.security.pw.change') : t('settings.org.password.set') }}</UiAppButton>
      </form>
    </section>

    <section aria-labelledby="se-h">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="se-h" class="scroll-mt-24 font-display text-xl font-semibold">{{ t('settings.security.sessions.title') }}</h3>
        <button v-if="others" type="button" class="text-sm font-medium text-brand-ink underline-offset-4 hover:underline disabled:opacity-50 max-sm:inline-flex max-sm:min-h-10 max-sm:items-center" :disabled="!!working" @click="signOutOthers">{{ t('settings.security.sessions.signOutOthers') }}</button>
      </div>
      <p class="mt-0.5 text-sm text-mute">{{ t('settings.org.sessions.sub') }}</p>
      <div v-if="list.failed.value" class="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface ring-1 ring-sep p-4 text-sm" role="alert"><span>{{ t('settings.org.sessions.loadError') }}</span><UiAppButton variant="soft" @click="list.load()"><RefreshCw class="h-4 w-4" aria-hidden /> {{ t('settings.org.retry') }}</UiAppButton></div>
      <ul v-else-if="sessions" class="mt-3 overflow-hidden rounded-card bg-surface ring-1 ring-sep transition-opacity duration-200 motion-reduce:transition-none" :class="list.turning.value ? 'opacity-60' : ''" :aria-busy="list.turning.value || undefined">
        <!-- On phones the name shares its line with the button (an icon there) and the details get the full width below. -->
        <li v-for="(s, i) in sessions" :key="s.id" class="flex items-center gap-x-3 px-4 py-3.5 max-sm:grid max-sm:grid-cols-[auto_minmax(0,1fr)_auto] max-sm:items-start" :class="i ? 'border-t border-sep' : ''">
          <span class="grid h-10 w-10 shrink-0 place-items-center rounded-ctl bg-surface text-mute ring-1 ring-sep max-sm:row-span-2 max-sm:mt-0.5"><component :is="describeDevice(s.user_agent).mobile ? Smartphone : Laptop" class="h-5 w-5" aria-hidden /></span>
          <div class="min-w-0 flex-1 max-sm:contents">
            <p class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-semibold"><span class="min-w-0 [overflow-wrap:anywhere]">{{ name(s) }}</span><span v-if="s.is_current" class="rounded-tag bg-ok-tint px-2 py-0.5 text-xs font-semibold text-ok">{{ t('settings.security.sessions.thisDevice') }}</span></p>
            <p class="flex min-w-0 flex-wrap gap-x-1.5 text-sm text-mute max-sm:col-span-2 max-sm:col-start-2 max-sm:row-start-2 max-sm:mt-0.5 max-sm:flex-col"><span v-if="s.is_current || s.active_now" class="font-medium text-ok" :class="s.is_current ? 'max-sm:hidden' : ''">{{ t('settings.org.sessions.activeNow') }}</span><span v-else>{{ t('settings.org.sessions.lastActive', { date: ago(s.last_used_at, now) }) }}</span><span><span class="max-sm:hidden" aria-hidden="true">· </span>{{ t('settings.org.sessions.signedIn', { date: signedInOn(s) }) }}</span><span v-if="s.ip_address" class="tabular min-w-0 [overflow-wrap:anywhere] max-sm:text-xs max-sm:leading-5"><span class="max-sm:hidden" aria-hidden="true">· </span><template v-for="(part, n) in s.ip_address.split(':')" :key="n"><template v-if="n">:<wbr></template>{{ part }}</template></span></p>
          </div>
          <button type="button" class="-mr-1.5 shrink-0 rounded-tag px-3 py-1.5 text-sm font-semibold text-bad hover:bg-bad-tint active:bg-bad-tint disabled:opacity-50 max-sm:col-start-3 max-sm:row-start-1 max-sm:-my-2.5 max-sm:-mr-2.5 max-sm:grid max-sm:h-11 max-sm:w-11 max-sm:place-items-center max-sm:p-0" :disabled="!!working" :aria-label="`${t('settings.security.sessions.signOut')}: ${s.is_current ? t('settings.security.sessions.thisDevice') : name(s)}`" @click="s.is_current ? (leaving = true) : signOut(s)"><LogOut class="h-5 w-5 sm:hidden" aria-hidden /><span class="max-sm:hidden">{{ t('settings.security.sessions.signOut') }}</span></button>
        </li>
      </ul>
      <ul v-else class="mt-3 overflow-hidden rounded-card bg-surface ring-1 ring-sep" aria-busy="true" :aria-label="t('common.loading')"><li v-for="i in 2" :key="i" class="flex items-center gap-3 px-4 py-3.5" :class="i > 1 ? 'border-t border-sep' : ''"><span class="h-10 w-10 shrink-0 animate-pulse rounded-ctl bg-line" /><span class="h-4 w-40 animate-pulse rounded bg-line" /></li></ul>
      <UiPager v-if="sessions" :model-value="list.page.value" :pages="list.pages.value" :per-page="PER_PAGE" :count="sessions.length" :busy="list.turning.value" @update:model-value="turn" />
    </section>

    <SettingsCloseAccount />
    <AuthSignOutDialog v-model:open="leaving" />
  </div>
</template>
