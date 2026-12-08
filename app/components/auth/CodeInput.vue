<script setup lang="ts">
/** The 6-digit email code. One real input (so paste and SMS/email autofill just work) drawn as six cells. */
const model = defineModel<string>({ required: true })
const props = defineProps<{ label: string; error?: string; disabled?: boolean }>()
const emit = defineEmits<{ complete: [code: string] }>()
const id = useId()
const input = ref<HTMLInputElement | null>(null)
const focused = ref(false)
const onInput = (e: Event) => {
  const digits = (e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 6)
  model.value = digits
  ;(e.target as HTMLInputElement).value = digits
  if (digits.length === 6) emit('complete', digits)
}
onMounted(() => input.value?.focus({ preventScroll: true }))
defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div>
    <label :for="id" class="text-sm font-semibold">{{ label }}</label>
    <div class="relative mt-2">
      <input :id="id" ref="input" :value="model" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="6" :disabled="disabled"
        :aria-invalid="props.error ? 'true' : undefined" :aria-describedby="props.error ? `${id}-e` : undefined"
        class="field-bare absolute inset-0 h-full w-full cursor-text rounded-[14px] bg-transparent text-transparent caret-transparent" @input="onInput" @focus="focused = true" @blur="focused = false">
      <div class="pointer-events-none grid grid-cols-6 gap-2 sm:gap-2.5" aria-hidden="true">
        <span v-for="i in 6" :key="i" class="tabular grid h-14 place-items-center rounded-[14px] border bg-surface font-display text-2xl font-bold transition-[border-color,box-shadow] sm:h-16"
          :class="[props.error ? 'border-bad' : focused && (i - 1 === model.length || (i === 6 && model.length === 6)) ? 'border-brand shadow-[0_0_0_4px_color-mix(in_srgb,var(--brand)_18%,transparent)]' : 'border-line', disabled ? 'opacity-60' : '']">
          {{ model[i - 1] ?? '' }}<span v-if="focused && i - 1 === model.length" class="type-caret h-6 w-0.5 rounded-full bg-brand" />
        </span>
      </div>
    </div>
    <p v-if="props.error" :id="`${id}-e`" class="mt-2 text-sm text-bad" role="alert">{{ props.error }}</p>
  </div>
</template>
