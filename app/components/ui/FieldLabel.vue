<script setup lang="ts">
/**
 * A field's label with, when the field needs explaining, a hint button beside it (see UiHint). The
 * button sits next to the <label>, not in it, so tapping it never moves focus into the field.
 * `small` is the size used in dense rows (ticket tiers, line-up, agenda).
 */
defineProps<{ for?: string; label: string; hint?: string; small?: boolean; /** Greyed words after the label, e.g. "(optional)". */ note?: string }>()
</script>

<template>
  <div class="flex min-w-0 items-center gap-1.5">
    <label :for="$props.for" class="min-w-0 [overflow-wrap:anywhere]" :class="small ? 'text-xs font-medium text-mute' : 'text-sm font-medium'">{{ label }}<span v-if="note" class="ml-1 font-normal text-mute">{{ note }}</span></label>
    <UiHint v-if="hint" :text="hint" :label="label" />
    <slot />
  </div>
</template>
