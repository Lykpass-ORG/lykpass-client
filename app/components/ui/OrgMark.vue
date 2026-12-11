<script setup lang="ts">
/**
 * An organizer's mark: its logo when it has one, its initial otherwise. Size and rounding come from the
 * class (h-10 w-10 rounded-xl…). `active` paints the initial in the picked colour.
 */
const props = defineProps<{ src?: string | null; name?: string | null; active?: boolean }>()
const broken = ref(false)
watch(() => props.src, () => { broken.value = false })
const show = computed(() => !!props.src && !broken.value)
const initial = computed(() => (props.name ?? '').trim().charAt(0).toUpperCase() || 'L')
</script>

<template>
  <span class="grid shrink-0 place-items-center overflow-hidden font-semibold" :class="show ? 'bg-white ring-1 ring-line' : active ? 'bg-pick text-on-pick' : 'bg-tint-2 text-ink'" aria-hidden="true">
    <img v-if="show" :src="src!" alt="" class="h-full w-full object-cover" loading="lazy" decoding="async" draggable="false" @error="broken = true">
    <template v-else>{{ initial }}</template>
  </span>
</template>
