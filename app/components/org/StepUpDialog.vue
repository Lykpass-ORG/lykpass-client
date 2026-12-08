<script setup lang="ts">
import { ShieldCheck } from 'lucide-vue-next'
const { t } = useI18n()
const localePath = useLocalePath()
const { st, done } = useStepUp()
const acct = computed(() => useAccount(st.value.scope).value)
const open = computed({ get: () => st.value.open, set: (v) => { if (!v) done(false) } })
const code = ref('')
const err = ref('')
const panel = ref<HTMLElement | null>(null)
useFocusTrap(panel, open)
watch(open, (v) => { if (v) { code.value = ''; err.value = '' } })
const submit = () => { if (!isValidCode(code.value.trim())) { err.value = code.value.trim() === '000000' ? t('org.stepUp.wrong') : t('org.stepUp.enterDigits'); return } done(true) }
const settingsHref = computed(() => localePath('/organizer/settings'))
</script>

<template>
  <Teleport to="body">
    <Transition name="pop">
      <div v-if="open" class="fixed inset-0 z-[120] grid place-items-end sm:place-items-center sm:p-6" role="alertdialog" aria-modal="true" aria-labelledby="su-h" @keydown.esc="done(false)">
        <div class="absolute inset-0 bg-night/55 backdrop-blur-sm" aria-hidden="true" @click="done(false)" />
        <div ref="panel" class="pop-panel relative w-full max-w-md rounded-t-[28px] bg-surface p-6 shadow-lift sm:rounded-[28px]" tabindex="-1">
          <span class="grid h-11 w-11 place-items-center rounded-full bg-tint text-brand-ink"><ShieldCheck class="h-5 w-5" aria-hidden /></span>
          <h2 id="su-h" class="mt-3 font-display text-2xl font-bold">{{ t('org.stepUp.title') }}</h2>
          <p class="mt-1 text-sm text-mute">{{ t('org.stepUp.reason', { action: st.reason }) }}</p>
          <template v-if="!acct.twoFa.enabled">
            <p class="mt-4 rounded-2xl bg-warn-tint p-3.5 text-sm text-warn">{{ t('org.stepUp.no2fa') }}</p>
            <div class="mt-5 flex gap-3"><UiAppButton variant="soft" block @click="done(false)">{{ t('common.cancel') }}</UiAppButton><UiAppButton block :to="settingsHref" @click="done(false)">{{ t('org.stepUp.openSettings') }}</UiAppButton></div>
          </template>
          <form v-else class="mt-4" @submit.prevent="submit">
            <label for="su-c" class="text-sm font-semibold">{{ t('org.stepUp.codeLabel') }}</label>
            <input id="su-c" v-model="code" data-autofocus inputmode="numeric" autocomplete="one-time-code" maxlength="6" class="tabular mt-1.5 w-full rounded-[14px] border border-line bg-paper px-4 py-3 text-center text-2xl tracking-[0.5em] focus:border-brand focus:outline-none" placeholder="······" />
            <p v-if="err" class="mt-1.5 text-sm text-bad" role="alert">{{ err }}</p>
            <p class="mt-2 text-xs text-mute">{{ t('org.stepUp.hint') }}</p>
            <div class="mt-5 flex gap-3"><UiAppButton variant="soft" block @click="done(false)">{{ t('common.cancel') }}</UiAppButton><UiAppButton type="submit" block>{{ t('org.stepUp.confirm') }}</UiAppButton></div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
