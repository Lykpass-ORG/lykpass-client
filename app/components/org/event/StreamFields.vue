<script setup lang="ts">
import type { EventForm } from '~/utils/eventForm'
/** How an online or hybrid event is watched: on Lykluk Live, or somewhere else by a link only ticket holders see. */
const f = defineModel<EventForm>({ required: true })
const props = defineProps<{ errors?: Record<string, string> }>()
const { t } = useI18n()
const id = useId()
const org = useOrganizer()
const dark = 'mt-1.5 w-full min-w-0 rounded-card border border-white/20 bg-white/10 px-4 py-3 text-white field-draw focus:outline-none'
</script>

<template>
  <section class="min-w-0 rounded-panel bg-night p-5 text-white" :aria-labelledby="`${id}-h`">
    <h3 :id="`${id}-h`" class="flex items-center gap-1.5 font-display text-xl font-semibold">{{ t('builder.stream.title') }}<UiHint dark :text="t('orgEvents.hints.stream')" :label="t('builder.stream.title')" /></h3>
    <div class="mt-3 space-y-2">
      <label class="flex cursor-pointer gap-3 rounded-card bg-white/10 p-3 has-[:checked]:ring-2 has-[:checked]:ring-white"><input v-model="f.streamSource" type="radio" :name="`${id}-src`" value="lykluk" class="mt-1 shrink-0 accent-[var(--brand)]"><span class="min-w-0"><span class="block font-semibold">{{ t('builder.stream.lykluk') }}</span><span class="block text-sm text-mute-on-ink">{{ t('builder.stream.lyklukBody') }} {{ org.lyklukLinked ? t('builder.stream.linked') : t('builder.stream.notLinked') }}</span></span></label>
      <label class="flex cursor-pointer gap-3 rounded-card bg-white/10 p-3 has-[:checked]:ring-2 has-[:checked]:ring-white"><input v-model="f.streamSource" type="radio" :name="`${id}-src`" value="external" class="mt-1 shrink-0 accent-[var(--brand)]"><span class="min-w-0"><span class="block font-semibold">{{ t('builder.stream.external') }}</span><span class="block text-sm text-mute-on-ink">{{ t('builder.stream.externalBody') }}</span></span></label>
    </div>
    <div v-if="f.streamSource === 'external'" class="mt-3">
      <label :for="`${id}-url`" class="text-sm font-medium">{{ t('builder.stream.link') }}</label>
      <input :id="`${id}-url`" v-model="f.onlineUrl" type="url" inputmode="url" autocomplete="off" :maxlength="EVENT_LIMITS.url" :class="dark" placeholder="https://" :aria-invalid="props.errors?.online_url ? 'true' : undefined">
      <p v-if="props.errors?.online_url" class="mt-1 text-sm text-white" role="alert">{{ props.errors.online_url }}</p>
    </div>
    <div class="mt-3 grid gap-3 sm:grid-cols-2">
      <div class="min-w-0"><div class="flex items-center gap-1.5"><label :for="`${id}-jo`" class="text-sm font-medium">{{ t('builder.stream.joinOpens') }}</label><UiHint dark :text="t('orgEvents.hints.joinOpens')" :label="t('builder.stream.joinOpens')" /></div><input :id="`${id}-jo`" v-model.number="f.joinOpens" type="number" inputmode="numeric" min="0" max="1440" :class="dark"></div>
      <div class="min-w-0"><div class="flex items-center gap-1.5"><label :for="`${id}-rp`" class="text-sm font-medium">{{ t('builder.stream.replay') }}</label><UiHint dark :text="t('orgEvents.hints.replay')" :label="t('builder.stream.replay')" /></div><input :id="`${id}-rp`" v-model.number="f.replayDays" type="number" inputmode="numeric" min="0" max="90" :class="dark"></div>
    </div>
  </section>
</template>
