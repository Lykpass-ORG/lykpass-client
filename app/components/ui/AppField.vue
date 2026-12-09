<script setup lang="ts">
import { Eye, EyeOff } from 'lucide-vue-next'
/** A labelled text input with its hint and error wired up for screen readers. Passwords get a show/hide toggle. */
const model = defineModel<string>({ required: true })
const props = withDefaults(defineProps<{
  label: string; type?: 'text' | 'email' | 'password' | 'tel' | 'url'; error?: string; hint?: string; optional?: boolean
  autocomplete?: string; placeholder?: string; inputmode?: 'text' | 'email' | 'tel' | 'url' | 'numeric'; autofocus?: boolean; maxlength?: number
}>(), { type: 'text', error: '', hint: '', autocomplete: 'off', placeholder: undefined, inputmode: undefined, maxlength: undefined })
const { t } = useI18n()
const id = useId()
const shown = ref(false)
const input = ref<HTMLInputElement | null>(null)
onMounted(() => { if (props.autofocus) input.value?.focus({ preventScroll: true }) })
defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div>
    <label :for="id" class="text-sm font-semibold">{{ label }} <span v-if="optional" class="font-normal text-mute">{{ t('auth.optional') }}</span></label>
    <div class="relative mt-1.5">
      <input :id="id" ref="input" v-model="model" :type="type === 'password' && shown ? 'text' : type" :autocomplete="autocomplete" :placeholder="placeholder" :inputmode="inputmode" :maxlength="maxlength"
        :aria-required="optional ? undefined : 'true'" :aria-invalid="error ? 'true' : undefined" :aria-describedby="error ? `${id}-e` : hint ? `${id}-h` : undefined" autocapitalize="off" :spellcheck="false"
        class="w-full rounded-[14px] border bg-surface px-4 py-3 transition-[border-color,box-shadow] placeholder:text-mute/70 focus:border-brand focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--brand)_18%,transparent)] focus:outline-none"
        :class="[error ? 'border-bad' : 'border-line hover:border-mute/40', type === 'password' ? 'pr-12' : '']">
      <button v-if="type === 'password'" type="button" class="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-mute hover:bg-tint hover:text-ink" :aria-label="shown ? t('auth.hidePassword') : t('auth.showPassword')" :aria-pressed="shown" @click="shown = !shown">
        <EyeOff v-if="shown" class="h-[1.1rem] w-[1.1rem]" aria-hidden /><Eye v-else class="h-[1.1rem] w-[1.1rem]" aria-hidden />
      </button>
    </div>
    <p v-if="error" :id="`${id}-e`" class="mt-1.5 text-sm text-bad" role="alert">{{ error }}</p>
    <p v-else-if="hint" :id="`${id}-h`" class="mt-1.5 text-[0.82rem] text-mute">{{ hint }}</p>
  </div>
</template>
