<script setup lang="ts">
import { Check, Circle, Copy, Download, Eye, EyeOff, Laptop, ShieldAlert, ShieldCheck, Smartphone, X } from 'lucide-vue-next'
import type { AccountScope } from '~/composables/useAccount'
const props = defineProps<{ scope: AccountScope }>()
const a = useAccount(props.scope)
const toast = useToast()

/* ---- password ---- */
const pw = reactive({ cur: '', next: '', again: '' })
const show = ref(false)
const touchedPw = ref(false)
const common = ['password', 'password123', 'qwerty123', '123456789', 'letmein', 'welcome1', 'lykpass', 'iloveyou']
const local = computed(() => a.value.email.split('@')[0]?.toLowerCase() ?? '')
const rules = computed(() => [
  { ok: pw.next.length >= 12, label: 'At least 12 characters' },
  { ok: /[a-z]/.test(pw.next) && /[A-Z]/.test(pw.next), label: 'Upper and lower case letters' },
  { ok: /\d/.test(pw.next) || /[^A-Za-z0-9]/.test(pw.next), label: 'A number or a symbol' },
  { ok: !!pw.next && pw.next !== pw.cur && !common.some((c) => pw.next.toLowerCase().includes(c)) && (!local.value || local.value.length < 4 || !pw.next.toLowerCase().includes(local.value)), label: "Not your current, a common, or an email-based password" },
])
const strength = computed(() => { if (pw.next.length < 8) return 0; const n = rules.value.filter((r) => r.ok).length + (pw.next.length >= 16 ? 1 : 0); return Math.min(4, n) })
const strengthLabel = computed(() => ['Too weak', 'Weak', 'Okay', 'Good', 'Strong'][strength.value])
const strengthColor = computed(() => ['var(--sys-red)', 'var(--sys-red)', 'var(--sys-orange)', 'var(--sys-yellow)', 'var(--sys-green)'][strength.value])
const pwErr = computed(() => (pw.cur.length < 8 ? 'Enter your current password' : rules.value.some((r) => !r.ok) ? 'The new password doesn\'t meet every rule yet' : pw.next !== pw.again ? "The two new passwords don't match" : ''))
const changePw = () => {
  touchedPw.value = true
  if (pwErr.value) return
  a.value.passwordChangedAt = Date.now()
  a.value.sessions = a.value.sessions.filter((s) => s.current)
  Object.assign(pw, { cur: '', next: '', again: '' }); touchedPw.value = false
  toast.push('Password changed. You were signed out of your other devices.')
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
const verify = () => { if (!isValidCode(code.value.trim())) { codeErr.value = code.value.trim() === '000000' ? "That code isn't right. Check the clock on your phone and try again." : 'Enter the 6 digits from your authenticator app.'; return false } codeErr.value = ''; return true }
const next = () => { if (step.value === 1) step.value = 2; else if (step.value === 2 && verify()) step.value = 3 }
const finish = () => { if (!saved.value) return; a.value.twoFa = { enabled: true, enabledAt: Date.now() }; a.value.recovery = codes.value; dlg.value = null; toast.push('Two-factor is on. Keep your recovery codes somewhere safe.') }
const askCode = (act: 'regen' | 'off') => { pendingAction.value = act; code.value = ''; codeErr.value = ''; dlg.value = 'code' }
const doAction = () => {
  if (!verify()) return
  if (pendingAction.value === 'regen') { codes.value = mkCodes(); a.value.recovery = codes.value; saved.value = false; dlg.value = null; toast.push('New recovery codes created. The old ones no longer work.'); showCodes.value = true }
  else { a.value.twoFa = { enabled: false }; a.value.recovery = []; dlg.value = null; toast.push('Two-factor turned off.', { tone: 'warn' }) }
}
const showCodes = ref(false)
const copy = async (list: string[]) => { try { await navigator.clipboard.writeText(list.join('\n')); toast.push('Recovery codes copied.') } catch { toast.push('Copy blocked by the browser. Download them instead.', { tone: 'warn' }) } }
const download = (list: string[]) => { const x = document.createElement('a'); x.href = URL.createObjectURL(new Blob([`Lykpass recovery codes\nEach works once.\n\n${list.join('\n')}\n`], { type: 'text/plain' })); x.download = 'lykpass-recovery-codes.txt'; x.click(); URL.revokeObjectURL(x.href) }
const panel = ref<HTMLElement | null>(null)
const dlgOpen = computed(() => dlg.value !== null)
useFocusTrap(panel, dlgOpen)

/* ---- sessions ---- */
const signOut = (id: string) => { a.value.sessions = a.value.sessions.filter((s) => s.id !== id); toast.push('Signed out of that device.') }
const signOutOthers = () => { a.value.sessions = a.value.sessions.filter((s) => s.current); toast.push('Signed out everywhere else.') }
const ago = (t: number | null) => (t ? new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(t)) : 'never changed here')
const inputCls = 'mt-1.5 w-full rounded-[14px] border border-line bg-paper px-4 py-3 focus:border-brand focus:outline-none'
</script>

<template>
  <div class="space-y-8">

    <section aria-labelledby="pw-h"><h3 id="pw-h" class="font-display text-xl font-bold">Password</h3><p class="mt-0.5 text-sm text-mute">Last changed: {{ ago(a.passwordChangedAt) }}.</p>
      <form class="mt-4 max-w-md space-y-4" novalidate @submit.prevent="changePw">
        <div class="relative"><label for="pw-c" class="text-sm font-semibold">Current password</label><input id="pw-c" v-model="pw.cur" :type="show ? 'text' : 'password'" autocomplete="current-password" :class="inputCls" /></div>
        <div><label for="pw-n" class="text-sm font-semibold">New password</label><div class="relative"><input id="pw-n" v-model="pw.next" :type="show ? 'text' : 'password'" autocomplete="new-password" :class="[inputCls, 'pr-12']" /><button type="button" class="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-mute hover:bg-tint" :aria-label="show ? 'Hide passwords' : 'Show passwords'" @click="show = !show"><component :is="show ? EyeOff : Eye" class="h-4 w-4" aria-hidden /></button></div>
          <div v-if="pw.next" class="mt-2"><div class="flex gap-1" aria-hidden="true"><span v-for="i in 4" :key="i" class="h-1.5 flex-1 rounded-full transition-colors" :style="{ background: i <= strength ? strengthColor : 'var(--sep)' }" /></div><p class="mt-1 text-xs font-semibold" :style="{ color: strengthColor }">{{ strengthLabel }}</p></div>
          <ul class="mt-2 space-y-1 text-xs"><li v-for="r in rules" :key="r.label" class="flex items-center gap-2" :class="r.ok ? 'text-ok' : 'text-mute'"><Check v-if="r.ok" class="h-3.5 w-3.5" aria-hidden /><Circle v-else class="h-3.5 w-3.5" aria-hidden />{{ r.label }}</li></ul></div>
        <div><label for="pw-a" class="text-sm font-semibold">Confirm new password</label><input id="pw-a" v-model="pw.again" :type="show ? 'text' : 'password'" autocomplete="new-password" :class="inputCls" /></div>
        <p v-if="touchedPw && pwErr" class="text-sm text-bad" role="alert">{{ pwErr }}</p>
        <UiAppButton type="submit">Change password</UiAppButton>
      </form>
    </section>

    <section aria-labelledby="tf-h"><h3 id="tf-h" class="font-display text-xl font-bold">Two-factor authentication</h3>
      <div class="mt-3 rounded-[20px] bg-grp p-5">
        <div class="flex flex-wrap items-center justify-between gap-3"><div class="flex items-start gap-3"><span class="grid h-10 w-10 shrink-0 place-items-center rounded-[11px]" :class="a.twoFa.enabled ? 'bg-ok-tint text-ok' : 'bg-warn-tint text-warn'"><component :is="a.twoFa.enabled ? ShieldCheck : ShieldAlert" class="h-5 w-5" aria-hidden /></span><div><p class="font-semibold">Authenticator app</p><p class="text-sm text-mute">{{ a.twoFa.enabled ? `On since ${ago(a.twoFa.enabledAt ?? null)}.` : 'Off. Use an app like Google Authenticator or 1Password for a code at sign-in and for sensitive actions.' }}</p></div></div>
          <UiAppButton v-if="!a.twoFa.enabled" @click="startSetup">Set up</UiAppButton>
        </div>
        <div v-if="a.twoFa.enabled" class="mt-4 flex flex-wrap gap-2 border-t border-sep pt-4"><UiAppButton variant="outline" @click="showCodes = !showCodes">{{ showCodes ? 'Hide' : 'View' }} recovery codes</UiAppButton><UiAppButton variant="outline" @click="askCode('regen')">Create new codes</UiAppButton><UiAppButton variant="outline" class="!text-bad" @click="askCode('off')">Turn off</UiAppButton></div>
        <div v-if="a.twoFa.enabled && showCodes" class="mt-4 rounded-2xl bg-surface p-4"><p class="text-sm text-mute">Each code works once if you lose your phone.</p><ul class="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 font-mono text-sm"><li v-for="c in a.recovery" :key="c">{{ c }}</li></ul><div class="mt-3 flex gap-2"><UiAppButton variant="soft" @click="copy(a.recovery)"><Copy class="h-4 w-4" aria-hidden /> Copy</UiAppButton><UiAppButton variant="soft" @click="download(a.recovery)"><Download class="h-4 w-4" aria-hidden /> Download</UiAppButton></div></div>
      </div>
    </section>

    <section aria-labelledby="se-h"><div class="flex flex-wrap items-baseline justify-between gap-2"><h3 id="se-h" class="font-display text-xl font-bold">Where you're signed in</h3><button v-if="a.sessions.length > 1" type="button" class="text-sm font-semibold text-brand-ink hover:underline" @click="signOutOthers">Sign out everywhere else</button></div>
      <ul class="mt-3 overflow-hidden rounded-[20px] bg-grp"><li v-for="(s, i) in a.sessions" :key="s.id" class="flex items-center gap-3 px-4 py-3.5" :class="i ? 'border-t border-sep' : ''"><span class="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-surface text-mute ring-1 ring-sep"><component :is="/iPhone/.test(s.device) ? Smartphone : Laptop" class="h-5 w-5" aria-hidden /></span><div class="min-w-0 flex-1"><p class="font-semibold">{{ s.device }}<span v-if="s.current" class="ml-2 rounded-full bg-ok-tint px-2 py-0.5 text-xs font-semibold text-ok">This device</span></p><p class="text-sm text-mute">{{ s.place }} · {{ s.last }}</p></div><button v-if="!s.current" type="button" class="rounded-full px-3 py-1.5 text-sm font-semibold text-bad hover:bg-bad-tint" @click="signOut(s.id)">Sign out</button></li></ul>
    </section>

    <Teleport to="body"><Transition name="pop"><div v-if="dlg" class="fixed inset-0 z-[110] grid place-items-end sm:place-items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="tfd-h">
      <div class="absolute inset-0 bg-night/55 backdrop-blur-sm" aria-hidden="true" @click="dlg = null" />
      <div ref="panel" class="pop-panel relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-surface p-6 shadow-lift sm:rounded-[28px]" tabindex="-1">
        <button type="button" class="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-tint hover:bg-tint-2" aria-label="Close" @click="dlg = null"><X class="h-4 w-4" aria-hidden /></button>
        <template v-if="dlg === 'setup'">
          <p class="text-xs font-semibold uppercase tracking-wide text-mute">Step {{ Math.min(step, 3) }} of 3</p>
          <template v-if="step === 1"><h2 id="tfd-h" class="mt-1 font-display text-2xl font-bold">Scan this code</h2><p class="mt-1 text-sm text-mute">Open your authenticator app and scan it, or type the key.</p><div class="mx-auto mt-4 h-44 w-44 rounded-2xl bg-white p-2 ring-1 ring-line"><TicketQr :seed="secret" /></div><p class="mt-3 text-center font-mono text-sm tracking-wider">{{ secret.match(/.{1,4}/g)?.join(' ') }}</p><p class="mt-1 text-center text-xs text-mute">Sample code in this prototype.</p></template>
          <template v-else-if="step === 2"><h2 id="tfd-h" class="mt-1 font-display text-2xl font-bold">Enter the 6-digit code</h2><p class="mt-1 text-sm text-mute">From your authenticator app. It changes every 30 seconds.</p><input v-model="code" data-autofocus inputmode="numeric" autocomplete="one-time-code" maxlength="6" class="tabular mt-4 w-full rounded-[14px] border border-line bg-paper px-4 py-3 text-center text-2xl tracking-[0.5em] focus:border-brand focus:outline-none" placeholder="······" aria-label="6-digit code" @keydown.enter.prevent="next" /><p v-if="codeErr" class="mt-1.5 text-sm text-bad" role="alert">{{ codeErr }}</p><p class="mt-2 text-xs text-mute">Prototype: any 6 digits work except 000000.</p></template>
          <template v-else><h2 id="tfd-h" class="mt-1 font-display text-2xl font-bold">Save your recovery codes</h2><p class="mt-1 text-sm text-mute">If you lose your phone, each code lets you in once. Store them somewhere safe, away from your phone.</p><ul class="mt-4 grid grid-cols-2 gap-x-6 gap-y-1.5 rounded-2xl bg-grp p-4 font-mono text-sm"><li v-for="c in codes" :key="c">{{ c }}</li></ul><div class="mt-3 flex gap-2"><UiAppButton variant="soft" @click="copy(codes)"><Copy class="h-4 w-4" aria-hidden /> Copy</UiAppButton><UiAppButton variant="soft" @click="download(codes)"><Download class="h-4 w-4" aria-hidden /> Download</UiAppButton></div><label class="mt-4 flex items-start gap-3 text-sm"><input v-model="saved" type="checkbox" class="mt-0.5 h-5 w-5 accent-[var(--brand)]" /> I've saved these codes.</label></template>
          <div class="mt-6 flex gap-3"><UiAppButton variant="soft" block @click="dlg = null">Cancel</UiAppButton><UiAppButton v-if="step < 3" block @click="next">Continue</UiAppButton><UiAppButton v-else block :disabled="!saved" @click="finish">Turn on two-factor</UiAppButton></div>
        </template>
        <template v-else>
          <h2 id="tfd-h" class="font-display text-2xl font-bold">{{ pendingAction === 'off' ? 'Turn off two-factor?' : 'Create new recovery codes?' }}</h2><p class="mt-1 text-sm text-mute">{{ pendingAction === 'off' ? 'Your account will be less safe, and admin actions will be blocked.' : 'Your old codes stop working.' }} Enter a code to confirm.</p>
          <input v-model="code" data-autofocus inputmode="numeric" autocomplete="one-time-code" maxlength="6" class="tabular mt-4 w-full rounded-[14px] border border-line bg-paper px-4 py-3 text-center text-2xl tracking-[0.5em] focus:border-brand focus:outline-none" placeholder="······" aria-label="6-digit code" @keydown.enter.prevent="doAction" /><p v-if="codeErr" class="mt-1.5 text-sm text-bad" role="alert">{{ codeErr }}</p>
          <div class="mt-5 flex gap-3"><UiAppButton variant="soft" block @click="dlg = null">Cancel</UiAppButton><UiAppButton block :class="pendingAction === 'off' ? '!bg-bad !text-white' : ''" @click="doAction">{{ pendingAction === 'off' ? 'Turn off' : 'Create codes' }}</UiAppButton></div>
        </template>
      </div></div></Transition></Teleport>
  </div>
</template>
