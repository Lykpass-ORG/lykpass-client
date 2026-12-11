<script setup lang="ts">
/**
 * "Cancel event": it can't be undone, so the organizer types a word to confirm. Mount it once on a page
 * that offers the action (useEventActions().askCancel opens it).
 */
const { t } = useI18n()
const target = useCancelTarget()
const store = useMyEvents()
const orders = useOrders()
const toast = useToast()
const open = computed(() => !!target.value)
const typed = ref('')
const busy = ref(false)
const panel = ref<HTMLElement | null>(null)
useFocusTrap(panel, open)
const paid = computed(() => orders.value.filter((o) => o.eventSlug === target.value?.slug && o.status === 'paid').length)
const word = computed(() => t('org.event.cancel.confirmWord'))
const matches = computed(() => typed.value.trim().toLocaleUpperCase() === word.value)
const close = () => { if (!busy.value) { target.value = null; typed.value = '' } }
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
watch(open, (v) => { if (v) document.addEventListener('keydown', onKey); else document.removeEventListener('keydown', onKey) })
onBeforeUnmount(() => { document.removeEventListener('keydown', onKey); target.value = null })
const submit = async () => {
  const e = target.value
  if (!e || busy.value || !matches.value) return
  busy.value = true
  try {
    await store.cancel(e.id)
    const n = requestRefundsFor(e.slug, orders.value)
    toast.push(t('org.event.toast.cancelled', { n }, n), { tone: 'warn' })
    target.value = null
    typed.value = ''
  } catch (err) { toast.push(apiMessage(err), { tone: 'bad' }) } finally { busy.value = false }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="target" class="fixed inset-0 z-[120] grid place-items-end bg-night/50 backdrop-blur-sm sm:place-items-center sm:p-6" role="alertdialog" aria-modal="true" aria-labelledby="cancel-ev-h" aria-describedby="cancel-ev-b" @click.self="close">
      <form ref="panel" class="max-h-[92dvh] w-full min-w-0 max-w-md overflow-y-auto overscroll-contain rounded-t-panel bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-lift sm:max-h-full sm:rounded-panel sm:p-6" @submit.prevent="submit">
        <h2 id="cancel-ev-h" class="font-display text-2xl font-semibold text-bad [overflow-wrap:anywhere]">{{ t('org.event.cancel.q', { title: target.title }) }}</h2>
        <p id="cancel-ev-b" class="mt-2 text-sm text-mute">{{ t('org.event.cancel.dlg', { n: paid }, paid) }}</p>
        <label for="cancel-ev-word" class="mt-4 block text-sm font-medium">{{ t('org.event.cancel.type', { word }) }}</label>
        <input id="cancel-ev-word" v-model="typed" data-autofocus autocomplete="off" autocapitalize="characters" autocorrect="off" :spellcheck="false" enterkeyhint="done" :class="fieldCls">
        <div class="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
          <UiAppButton variant="soft" block :disabled="busy" @click="close">{{ t('org.event.cancel.keep') }}</UiAppButton>
          <UiAppButton type="submit" block :disabled="!matches || busy" class="!bg-bad !text-white">{{ busy ? t('auth.working') : t('org.event.cancel.button') }}</UiAppButton>
        </div>
      </form>
    </div>
  </Teleport>
</template>
