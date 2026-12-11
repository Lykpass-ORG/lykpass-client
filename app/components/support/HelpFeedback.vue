<script setup lang="ts">
import { ThumbsDown, ThumbsUp } from 'lucide-vue-next'
import type { HelpReason } from '~/utils/api'

/*
 * "Did this help?" under one help article. A "No" is saved straight away (it counts even if the reader
 * goes no further), then asks what went wrong; the reason and comment are sent as a change to that vote.
 */
const props = defineProps<{ article: string; reasons: HelpReason[] }>()
const emit = defineEmits<{ boris: []; agent: [] }>()
const { t } = useI18n()
const { votes, vote } = useHelpVotes()

const step = ref<'ask' | 'why' | 'done'>('ask')
const reason = ref<HelpReason | null>(null)
const comment = ref('')
const busy = ref(false)
const failed = ref(false)
const id = computed(() => `hf-${props.article}`)
const mine = computed(() => votes.value[props.article])

// A returning reader sees the answer they gave before, and can change it.
watch(mine, (v) => { if (v && step.value === 'ask') step.value = 'done' }, { immediate: true })

const send = async (helpful: boolean, details: { reason?: HelpReason | null; comment?: string | null } = {}) => {
  busy.value = true
  failed.value = false
  try { await vote(props.article, helpful, details); return true }
  catch { failed.value = true; return false }
  finally { busy.value = false }
}
const yes = async () => { if (await send(true)) step.value = 'done' }
const no = async () => { if (await send(false)) { reason.value = null; comment.value = ''; step.value = 'why' } }
const explain = async () => { if (await send(false, { reason: reason.value, comment: comment.value })) step.value = 'done' }
const change = () => { step.value = 'ask' }
</script>

<template>
  <div class="mt-4 text-sm">
    <div v-if="step === 'ask'" class="flex flex-wrap items-center gap-3">
      <span :id="`${id}-q`" class="text-mute">{{ t('support.helpful.ask') }}</span>
      <div role="group" :aria-labelledby="`${id}-q`" class="flex flex-wrap gap-2">
        <button type="button" class="inline-flex items-center gap-1.5 rounded-tag bg-tint px-3.5 py-1.5 font-semibold hover:bg-tint-2 active:bg-tint-2 disabled:opacity-60 max-sm:min-h-10 max-sm:px-4" :aria-pressed="mine?.helpful === true" :disabled="busy" @click="yes"><ThumbsUp class="h-3.5 w-3.5" aria-hidden /> {{ t('support.helpful.yes') }}</button>
        <button type="button" class="inline-flex items-center gap-1.5 rounded-tag bg-tint px-3.5 py-1.5 font-semibold hover:bg-tint-2 active:bg-tint-2 disabled:opacity-60 max-sm:min-h-10 max-sm:px-4" :aria-pressed="mine?.helpful === false" :disabled="busy" @click="no"><ThumbsDown class="h-3.5 w-3.5" aria-hidden /> {{ t('support.helpful.no') }}</button>
      </div>
    </div>

    <form v-else-if="step === 'why'" class="max-w-prose rounded-card bg-tint p-4" @submit.prevent="explain">
      <fieldset>
        <legend class="font-medium">{{ t('support.helpful.why') }}</legend>
        <div class="mt-3 flex flex-wrap gap-2">
          <label v-for="r in props.reasons" :key="r" class="cursor-pointer rounded-tag px-3 py-1.5 ring-1 transition-colors duration-150 max-sm:inline-flex max-sm:min-h-10 max-sm:items-center has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand" :class="reason === r ? 'bg-pick text-on-pick ring-pick' : 'bg-surface ring-line hover:bg-tint-2'">
            <input v-model="reason" type="radio" :name="`${id}-r`" :value="r" class="sr-only" />{{ t(`support.helpful.reasons.${r}`) }}
          </label>
        </div>
      </fieldset>
      <label :for="`${id}-c`" class="mt-4 block font-medium">{{ t('support.helpful.commentLabel') }}</label>
      <textarea :id="`${id}-c`" v-model="comment" rows="3" maxlength="1000" class="mt-1.5 w-full rounded-card border border-line bg-paper px-4 py-3 field-draw focus:outline-none" :aria-describedby="`${id}-h`" />
      <p :id="`${id}-h`" class="mt-1 text-xs text-mute">{{ t('support.helpful.commentHint') }}</p>
      <div class="mt-3 flex flex-wrap items-center gap-3">
        <button type="submit" class="min-h-10 rounded-ctl bg-pick px-4 py-2 font-semibold text-on-pick disabled:opacity-60" :disabled="busy || (!reason && !comment.trim())">{{ t('support.helpful.send') }}</button>
        <button type="button" class="inline-flex min-h-10 items-center font-medium text-mute underline-offset-4 hover:underline" :disabled="busy" @click="step = 'done'">{{ t('support.helpful.skip') }}</button>
      </div>
    </form>

    <div v-else class="flex flex-wrap items-center gap-x-3 gap-y-2" role="status">
      <span v-if="mine?.helpful !== false" class="text-ok">{{ t('support.helpful.glad') }}</span>
      <i18n-t v-else keypath="support.helpful.sorry" tag="span" scope="global" class="flex flex-wrap items-center gap-2 text-mute"><template #boris><button type="button" class="font-medium text-brand-ink underline underline-offset-4" @click="emit('boris')">{{ t('support.helpful.askBoris') }}</button></template><template #agent><button type="button" class="font-medium text-brand-ink underline underline-offset-4" @click="emit('agent')">{{ t('support.helpful.chatAgent') }}</button></template></i18n-t>
      <button type="button" class="inline-flex items-center text-xs font-medium text-mute underline-offset-4 hover:underline max-sm:min-h-10 max-sm:text-sm" @click="change">{{ t('support.helpful.change') }}</button>
    </div>

    <p v-if="failed" class="mt-2 text-bad" role="alert">{{ t('support.helpful.failed') }}</p>
  </div>
</template>
