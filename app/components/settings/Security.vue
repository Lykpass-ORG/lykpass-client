<script setup lang="ts">
import { Check, Circle, Copy, Download, Eye, EyeOff, Laptop, ShieldAlert, ShieldCheck, Smartphone, X } from 'lucide-vue-next'
import type { AccountScope } from '~/composables/useAccount'
const props = defineProps<{ scope: AccountScope }>()
const a = useAccount(props.scope)
const toast = useToast()
const { t, te } = useI18n()
/** Session fields hold i18n keys; older saved sessions may hold plain text. */
const tx = (v: string) => (te(v) ? t(v) : v)

/* ---- password ---- */
const pw = reactive({ cur: '', next: '', again: '' })
const show = ref(false)
const touchedPw = ref(false)
const common = ['password', 'password123', 'qwerty123', '123456789', 'letmein', 'welcome1', 'lykpass', 'iloveyou']
const local = computed(() => a.value.email.split('@')[0]?.toLowerCase() ?? '')
const rules = computed(() => [
  { ok: pw.next.length >= 12, label: t('settings.security.rules.length') },
  { ok: /[a-z]/.test(pw.next) && /[A-Z]/.test(pw.next), label: t('settings.security.rules.case') },
  { ok: /\d/.test(pw.next) || /[^A-Za-z0-9]/.test(pw.next), label: t('settings.security.rules.numSym') },
  { ok: !!pw.next && pw.next !== pw.cur && !common.some((c) => pw.next.toLowerCase().includes(c)) && (!local.value || local.value.length < 4 || !pw.next.toLowerCase().includes(local.value)), label: t('settings.security.rules.notCommon') },
])
const strength = computed(() => { if (pw.next.length < 8) return 0; const n = rules.value.filter((r) => r.ok).length + (pw.next.length >= 16 ? 1 : 0); return Math.min(4, n) })
const strengthLabel = computed(() => t(`settings.security.strength.${['tooWeak', 'weak', 'okay', 'good', 'strong'][strength.value]}`))
const strengthColor = computed(() => ['var(--sys-red)', 'var(--sys-red)', 'var(--sys-orange)', 'var(--sys-yellow)', 'var(--sys-green)'][strength.value])
const pwErr = computed(() => (pw.cur.length < 8 ? t('settings.security.pwErr.current') : rules.value.some((r) => !r.ok) ? t('settings.security.pwErr.rules') : pw.next !== pw.again ? t('settings.security.pwErr.mismatch') : ''))
const changePw = () => {
  touchedPw.value = true
  if (pwErr.value) return
  a.value.passwordChangedAt = Date.now()
  a.value.sessions = a.value.sessions.filter((s) => s.current)
  Object.assign(pw, { cur: '', next: '', again: '' }); touchedPw.value = false
  toast.push(t('settings.security.toast.pwChanged'))
}

/* ---- two-factor ---- */
type Step = 0 | 1 | 2 | 3
const dlg = ref<'setup' | 'code' | null>(null)
const step = ref<Step>(1)
const secret = ref('')
const code = ref('')
const codeErr = ref('')
const codes = ref<string[]>([])
const saved = ref(false)
const pendingAction = ref<'regen' | 'off' | null>(null)
const rnd = (n: number) => Array.from({ length: n }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('')
const mkCodes = () => Array.from({ length: 8 }, () => `${rnd(4).toLowerCase()}-${rnd(4).toLowerCase()}`)
const startSetup = () => { secret.value = rnd(16); code.value = ''; codeErr.value = ''; codes.value = mkCodes(); saved.value = false; step.value = 1; dlg.value = 'setup' }
const verify = () => { if (!isValidCode(code.value.trim())) { codeErr.value = code.value.trim() === '000000' ? t('settings.security.code.wrong') : t('settings.security.code.enter'); return false } codeErr.value = ''; return true }
const next = () => { if (step.value === 1) step.value = 2; else if (step.value === 2 && verify()) step.value = 3 }
const finish = () => { if (!saved.value) return; a.value.twoFa = { enabled: true, enabledAt: Date.now() }; a.value.recovery = codes.value; dlg.value = null; toast.push(t('settings.security.toast.tfOn')) }
const askCode = (act: 'regen' | 'off') => { pendingAction.value = act; code.value = ''; codeErr.value = ''; dlg.value = 'code' }
const doAction = () => {
  if (!verify()) return
  if (pendingAction.value === 'regen') { codes.value = mkCodes(); a.value.recovery = codes.value; saved.value = false; dlg.value = null; toast.push(t('settings.security.toast.regen')); showCodes.value = true }
  else { a.value.twoFa = { enabled: false }; a.value.recovery = []; dlg.value = null; toast.push(t('settings.security.toast.tfOff'), { tone: 'warn' }) }
}
const showCodes = ref(false)
const copy = async (list: string[]) => { try { await navigator.clipboard.writeText(list.join('\n')); toast.push(t('settings.security.toast.copied')) } catch { toast.push(t('settings.security.toast.copyBlocked'), { tone: 'warn' }) } }
const download = (list: string[]) => { const x = document.createElement('a'); x.href = URL.createObjectURL(new Blob([`${t('settings.security.file.title')}\n${t('settings.security.file.note')}\n\n${list.join('\n')}\n`], { type: 'text/plain' })); x.download = 'lykpass-recovery-codes.txt'; x.click(); URL.revokeObjectURL(x.href) }
const panel = ref<HTMLElement | null>(null)
const dlgOpen = computed(() => dlg.value !== null)
useFocusTrap(panel, dlgOpen)

/* ---- sessions ---- */
const signOut = (id: string) => { a.value.sessions = a.value.sessions.filter((s) => s.id !== id); toast.push(t('settings.security.toast.signedOutOne')) }
const signOutOthers = () => { a.value.sessions = a.value.sessions.filter((s) => s.current); toast.push(t('settings.security.toast.signedOutOthers')) }
const ago = (ts: number | null) => (ts ? fmtDate(ts, { day: 'numeric', month: 'long', year: 'numeric' }) : t('settings.security.pw.never'))
const inputCls = 'mt-1.5 w-full rounded-card border border-line bg-paper px-4 py-3 field-draw focus:outline-none'
</script>

<template>
  <div class="space-y-8">

    <section aria-labelledby="pw-h"><h3 id="pw-h" class="font-display text-xl font-semibold">{{ t('settings.security.pw.title') }}</h3><p class="mt-0.5 text-sm text-mute">{{ t('settings.security.pw.lastChanged', { date: ago(a.passwordChangedAt) }) }}</p>
      <form class="mt-4 max-w-md space-y-4" novalidate @submit.prevent="changePw">
        <div class="relative"><label for="pw-c" class="text-sm font-medium">{{ t('settings.security.pw.current') }}</label><input id="pw-c" v-model="pw.cur" :type="show ? 'text' : 'password'" autocomplete="current-password" :class="inputCls" /></div>
        <div><label for="pw-n" class="text-sm font-medium">{{ t('settings.security.pw.new') }}</label><div class="relative"><input id="pw-n" v-model="pw.next" :type="show ? 'text' : 'password'" autocomplete="new-password" :class="[inputCls, 'pr-12']" /><button type="button" class="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-mute before:absolute before:-inset-1 before:content-[''] hover:bg-tint active:bg-tint" :aria-label="show ? t('settings.security.pw.hide') : t('settings.security.pw.show')" @click="show = !show"><component :is="show ? EyeOff : Eye" class="h-4 w-4" aria-hidden /></button></div>
          <div v-if="pw.next" class="mt-2"><div class="flex gap-1" aria-hidden="true"><span v-for="i in 4" :key="i" class="h-1.5 flex-1 rounded-full transition-colors" :style="{ background: i <= strength ? strengthColor : 'var(--sep)' }" /></div><p class="mt-1 text-xs font-semibold" :style="{ color: strengthColor }">{{ strengthLabel }}</p></div>
          <ul class="mt-2 space-y-1 text-xs"><li v-for="r in rules" :key="r.label" class="flex items-center gap-2" :class="r.ok ? 'text-ok' : 'text-mute'"><Check v-if="r.ok" class="h-3.5 w-3.5" aria-hidden /><Circle v-else class="h-3.5 w-3.5" aria-hidden />{{ r.label }}</li></ul></div>
        <div><label for="pw-a" class="text-sm font-medium">{{ t('settings.security.pw.confirm') }}</label><input id="pw-a" v-model="pw.again" :type="show ? 'text' : 'password'" autocomplete="new-password" :class="inputCls" /></div>
        <p v-if="touchedPw && pwErr" class="text-sm text-bad" role="alert">{{ pwErr }}</p>
        <UiAppButton type="submit" class="w-full sm:w-auto">{{ t('settings.security.pw.change') }}</UiAppButton>
      </form>
    </section>

    <section aria-labelledby="tf-h"><h3 id="tf-h" class="font-display text-xl font-semibold">{{ t('settings.security.tf.title') }}</h3>
      <div class="mt-3 rounded-card bg-surface ring-1 ring-sep p-5">
        <div class="flex flex-wrap items-center justify-between gap-3"><div class="flex min-w-0 items-start gap-3"><span class="grid h-10 w-10 shrink-0 place-items-center rounded-ctl" :class="a.twoFa.enabled ? 'bg-ok-tint text-ok' : 'bg-warn-tint text-warn'"><component :is="a.twoFa.enabled ? ShieldCheck : ShieldAlert" class="h-5 w-5" aria-hidden /></span><div><p class="font-semibold">{{ t('settings.security.tf.app') }}</p><p class="text-sm text-mute">{{ a.twoFa.enabled ? t('settings.security.tf.onSince', { date: ago(a.twoFa.enabledAt ?? null) }) : t('settings.security.tf.off') }}</p></div></div>
          <UiAppButton v-if="!a.twoFa.enabled" class="w-full sm:w-auto" @click="startSetup">{{ t('settings.security.tf.setUp') }}</UiAppButton>
        </div>
        <div v-if="a.twoFa.enabled" class="mt-4 flex flex-wrap gap-2 border-t border-sep pt-4"><UiAppButton variant="outline" class="max-sm:w-full max-sm:whitespace-normal" @click="showCodes = !showCodes">{{ showCodes ? t('settings.security.tf.hideCodes') : t('settings.security.tf.viewCodes') }}</UiAppButton><UiAppButton variant="outline" class="max-sm:w-full max-sm:whitespace-normal" @click="askCode('regen')">{{ t('settings.security.tf.newCodes') }}</UiAppButton><UiAppButton variant="outline" class="!text-bad max-sm:w-full max-sm:whitespace-normal" @click="askCode('off')">{{ t('settings.security.tf.turnOff') }}</UiAppButton></div>
        <div v-if="a.twoFa.enabled && showCodes" class="mt-4 rounded-card bg-tint p-4"><p class="text-sm text-mute">{{ t('settings.security.tf.codesNote') }}</p><ul class="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-sm [overflow-wrap:anywhere] sm:gap-x-6"><li v-for="c in a.recovery" :key="c">{{ c }}</li></ul><div class="mt-3 flex flex-wrap gap-2"><UiAppButton variant="soft" @click="copy(a.recovery)"><Copy class="h-4 w-4" aria-hidden /> {{ t('common.copy') }}</UiAppButton><UiAppButton variant="soft" @click="download(a.recovery)"><Download class="h-4 w-4" aria-hidden /> {{ t('settings.security.download') }}</UiAppButton></div></div>
      </div>
    </section>

    <section aria-labelledby="se-h"><div class="flex flex-wrap items-baseline justify-between gap-2"><h3 id="se-h" class="font-display text-xl font-semibold">{{ t('settings.security.sessions.title') }}</h3><button v-if="a.sessions.length > 1" type="button" class="text-sm font-medium text-brand-ink underline-offset-4 hover:underline max-sm:inline-flex max-sm:min-h-10 max-sm:items-center" @click="signOutOthers">{{ t('settings.security.sessions.signOutOthers') }}</button></div>
      <ul class="mt-3 overflow-hidden rounded-card bg-surface ring-1 ring-sep"><li v-for="(s, i) in a.sessions" :key="s.id" class="flex items-center gap-3 px-4 py-3.5" :class="i ? 'border-t border-sep' : ''"><span class="grid h-10 w-10 shrink-0 place-items-center rounded-ctl bg-surface text-mute ring-1 ring-sep"><component :is="/iphone/i.test(s.device) ? Smartphone : Laptop" class="h-5 w-5" aria-hidden /></span><div class="min-w-0 flex-1"><p class="font-semibold">{{ tx(s.device) }}<span v-if="s.current" class="ml-2 rounded-tag bg-ok-tint px-2 py-0.5 text-xs font-semibold text-ok">{{ t('settings.security.sessions.thisDevice') }}</span></p><p class="text-sm text-mute">{{ tx(s.place) }} · {{ tx(s.last) }}</p></div><button v-if="!s.current" type="button" class="-mr-1.5 shrink-0 rounded-tag px-3 py-1.5 text-sm font-semibold text-bad hover:bg-bad-tint active:bg-bad-tint max-sm:min-h-10" @click="signOut(s.id)">{{ t('settings.security.sessions.signOut') }}</button></li></ul>
    </section>

    <Teleport to="body"><Transition name="pop"><div v-if="dlg" class="fixed inset-0 z-[110] grid place-items-end sm:place-items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="tfd-h">
      <div class="absolute inset-0 bg-night/55 backdrop-blur-sm" aria-hidden="true" @click="dlg = null" />
      <div ref="panel" class="pop-panel relative max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-panel bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-lift sm:rounded-panel sm:p-6" tabindex="-1">
        <button type="button" class="absolute right-3 top-3 z-[1] grid h-10 w-10 place-items-center rounded-full bg-tint hover:bg-tint-2 active:bg-tint-2 sm:right-4 sm:top-4 sm:h-9 sm:w-9" :aria-label="t('common.close')" @click="dlg = null"><X class="h-4 w-4" aria-hidden /></button>
        <template v-if="dlg === 'setup'">
          <p class="pr-11 text-xs font-semibold text-mute">{{ t('settings.security.setup.step', { n: Math.min(step, 3), total: 3 }) }}</p>
          <template v-if="step === 1"><h2 id="tfd-h" class="mt-1 pr-11 font-display text-2xl font-semibold">{{ t('settings.security.setup.scanTitle') }}</h2><p class="mt-1 text-sm text-mute">{{ t('settings.security.setup.scanBody') }}</p><div class="mx-auto mt-4 h-44 w-44 rounded-card bg-white p-2 ring-1 ring-line"><TicketQr :seed="secret" /></div><p class="mt-3 text-center font-mono text-sm tracking-wider [overflow-wrap:anywhere]">{{ secret.match(/.{1,4}/g)?.join(' ') }}</p><p class="mt-1 text-center text-xs text-mute">{{ t('settings.security.setup.sample') }}</p></template>
          <template v-else-if="step === 2"><h2 id="tfd-h" class="mt-1 pr-11 font-display text-2xl font-semibold">{{ t('settings.security.setup.codeTitle') }}</h2><p class="mt-1 text-sm text-mute">{{ t('settings.security.setup.codeBody') }}</p><input v-model="code" data-autofocus inputmode="numeric" autocomplete="one-time-code" maxlength="6" class="tabular mt-4 w-full rounded-card border border-line bg-paper px-4 py-3 text-center text-2xl tracking-[0.5em] field-draw focus:outline-none" placeholder="······" :aria-label="t('settings.security.setup.codeLabel')" @keydown.enter.prevent="next" /><p v-if="codeErr" class="mt-1.5 text-sm text-bad" role="alert">{{ codeErr }}</p><p class="mt-2 text-xs text-mute">{{ t('settings.security.setup.protoNote') }}</p></template>
          <template v-else><h2 id="tfd-h" class="mt-1 pr-11 font-display text-2xl font-semibold">{{ t('settings.security.setup.saveTitle') }}</h2><p class="mt-1 text-sm text-mute">{{ t('settings.security.setup.saveBody') }}</p><ul class="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-card bg-grp p-4 font-mono text-sm [overflow-wrap:anywhere] sm:gap-x-6"><li v-for="c in codes" :key="c">{{ c }}</li></ul><div class="mt-3 flex flex-wrap gap-2"><UiAppButton variant="soft" @click="copy(codes)"><Copy class="h-4 w-4" aria-hidden /> {{ t('common.copy') }}</UiAppButton><UiAppButton variant="soft" @click="download(codes)"><Download class="h-4 w-4" aria-hidden /> {{ t('settings.security.download') }}</UiAppButton></div><label class="mt-4 flex min-h-10 items-center gap-3 text-sm"><input v-model="saved" type="checkbox" class="h-5 w-5 shrink-0 accent-[var(--brand)]" /> {{ t('settings.security.setup.saved') }}</label></template>
          <div class="mt-6 flex gap-3"><UiAppButton variant="soft" block @click="dlg = null">{{ t('common.cancel') }}</UiAppButton><UiAppButton v-if="step < 3" block @click="next">{{ t('common.continue') }}</UiAppButton><UiAppButton v-else block :disabled="!saved" @click="finish">{{ t('settings.security.setup.turnOn') }}</UiAppButton></div>
        </template>
        <template v-else>
          <h2 id="tfd-h" class="pr-11 font-display text-2xl font-semibold">{{ pendingAction === 'off' ? t('settings.security.confirm.offTitle') : t('settings.security.confirm.regenTitle') }}</h2><p class="mt-1 text-sm text-mute">{{ pendingAction === 'off' ? t('settings.security.confirm.offBody') : t('settings.security.confirm.regenBody') }} {{ t('settings.security.confirm.enterCode') }}</p>
          <input v-model="code" data-autofocus inputmode="numeric" autocomplete="one-time-code" maxlength="6" class="tabular mt-4 w-full rounded-card border border-line bg-paper px-4 py-3 text-center text-2xl tracking-[0.5em] field-draw focus:outline-none" placeholder="······" :aria-label="t('settings.security.setup.codeLabel')" @keydown.enter.prevent="doAction" /><p v-if="codeErr" class="mt-1.5 text-sm text-bad" role="alert">{{ codeErr }}</p>
          <div class="mt-5 flex gap-3"><UiAppButton variant="soft" block @click="dlg = null">{{ t('common.cancel') }}</UiAppButton><UiAppButton block :class="pendingAction === 'off' ? '!bg-bad !text-white' : ''" @click="doAction">{{ pendingAction === 'off' ? t('settings.security.tf.turnOff') : t('settings.security.confirm.create') }}</UiAppButton></div>
        </template>
      </div></div></Transition></Teleport>
  </div>
</template>
