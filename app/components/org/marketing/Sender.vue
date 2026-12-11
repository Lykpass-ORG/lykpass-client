<script setup lang="ts">
import { Building2, Pencil } from 'lucide-vue-next'
import type { ApiMarketingSender } from '~/utils/api'

/** Who the emails come from. The law wants a real reply address and postal address in each one, so both are needed before the first. */
const props = defineProps<{ sender: ApiMarketingSender }>()
const emit = defineEmits<{ saved: [ApiMarketingSender] }>()
const { t } = useI18n()
const api = useMarketingApi()
const auth = useAuth()
const toast = useToast()
const { confirm } = useConfirm()
const { fields, form: formError, reset, fail } = useFormErrors()
const editing = ref(!props.sender.complete)
const replyTo = ref('')
const address = ref('')
const fill = () => { reset(); replyTo.value = props.sender.reply_to ?? auth.state.value.user?.email ?? ''; address.value = props.sender.postal_address ?? '' }
fill()
watch(() => props.sender, (s) => { editing.value = !s.complete; fill() })
const tried = ref(false)
const replyErr = computed(() => fields.value.reply_to ?? (tried.value && !isEmail(replyTo.value) ? t('auth.err.email') : ''))
const addressErr = computed(() => fields.value.postal_address ?? (tried.value && address.value.trim().length < 10 ? t('mkt.sender.addressErr') : ''))
const busy = ref(false)
const id = useId()
const save = async () => {
  tried.value = true
  reset()
  if (!isEmail(replyTo.value) || address.value.trim().length < 10) return
  if (!(await confirm({ icon: Building2, tone: 'neutral', title: t('mkt.sender.confirmTitle'), body: t('mkt.sender.confirmBody'), confirmLabel: t('common.save') }))) return
  busy.value = true
  try {
    emit('saved', await api.saveSender({ reply_to: replyTo.value.trim().toLowerCase(), postal_address: address.value.trim() }))
    editing.value = false
    tried.value = false
    toast.push(t('mkt.sender.saved'))
  } catch (e) { fail(e) } finally { busy.value = false }
}
</script>

<template>
  <section :aria-labelledby="`${id}-h`">
    <div class="flex items-start justify-between gap-3">
      <h2 :id="`${id}-h`" class="font-display text-2xl font-semibold">{{ t('mkt.sender.title') }}</h2>
      <button v-if="!editing" type="button" class="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-ctl px-3 max-sm:-mr-3 max-sm:-mt-1.5 text-sm font-medium text-mute hover:bg-tint hover:text-ink" @click="fill(); editing = true"><Pencil class="h-4 w-4" :stroke-width="1.5" aria-hidden /> {{ t('mkt.sender.edit') }}</button>
    </div>
    <p class="mt-1 text-sm text-mute">{{ t('mkt.sender.note') }}</p>
    <dl v-if="!editing" class="mt-4 divide-y divide-sep rounded-card bg-surface text-sm ring-1 ring-sep">
      <div class="grid gap-x-4 px-4 py-3 sm:grid-cols-[9rem_minmax(0,1fr)]"><dt class="text-mute">{{ t('mkt.sender.from') }}</dt><dd class="font-medium [overflow-wrap:anywhere]">{{ sender.from_name }}</dd></div>
      <div class="grid gap-x-4 px-4 py-3 sm:grid-cols-[9rem_minmax(0,1fr)]"><dt class="text-mute">{{ t('mkt.sender.replyTo') }}</dt><dd class="font-medium [overflow-wrap:anywhere]">{{ sender.reply_to }}</dd></div>
      <div class="grid gap-x-4 px-4 py-3 sm:grid-cols-[9rem_minmax(0,1fr)]"><dt class="text-mute">{{ t('mkt.sender.address') }}</dt><dd class="whitespace-pre-line font-medium [overflow-wrap:anywhere]">{{ sender.legal_name }}<br>{{ sender.postal_address }}</dd></div>
    </dl>
    <form v-else class="mt-4 space-y-4 rounded-card bg-surface p-4 ring-1 ring-sep sm:p-5" novalidate @submit.prevent="save">
      <UiAppField v-model="replyTo" :label="t('mkt.sender.replyTo')" type="email" inputmode="email" autocomplete="email" :hint="t('mkt.sender.replyHint')" :error="replyErr" />
      <div>
        <label :for="`${id}-a`" class="text-sm font-medium">{{ t('mkt.sender.address') }}</label>
        <textarea :id="`${id}-a`" v-model="address" rows="3" maxlength="300" autocomplete="street-address" :aria-invalid="!!addressErr" :aria-describedby="`${id}-an`" class="mt-1.5 w-full rounded-ctl border bg-surface px-3.5 py-3 field-draw focus:outline-none" :class="addressErr ? 'border-bad' : 'border-line hover:border-mute/40'" />
        <p :id="`${id}-an`" class="mt-1 text-[0.82rem]" :class="addressErr ? 'text-bad' : 'text-mute'">{{ addressErr || t('mkt.sender.addressHint') }}</p>
      </div>
      <p v-if="formError" class="rounded-card bg-bad-tint p-3 text-sm text-bad" role="alert">{{ formError }}</p>
      <div class="flex flex-wrap gap-2"><UiAppButton type="submit" variant="night" :disabled="busy">{{ busy ? t('auth.working') : t('common.save') }}</UiAppButton><UiAppButton v-if="sender.complete" variant="ghost" :disabled="busy" @click="editing = false">{{ t('common.cancel') }}</UiAppButton></div>
    </form>
  </section>
</template>
