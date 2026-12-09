<script setup lang="ts">
/** A person's avatar: one of ours when they have one, their initial otherwise. Size it with a class (h-9 w-9...). */
const props = defineProps<{ avatar?: string | null; name?: string | null }>()
const src = computed(() => avatarSrc(props.avatar))
const initial = computed(() => (props.name ?? '').trim().charAt(0).toUpperCase() || 'L')
</script>

<template>
  <span class="grid shrink-0 place-items-center overflow-hidden rounded-full bg-brand ring-1 ring-line font-display font-extrabold text-on-brand" aria-hidden="true">
    <img v-if="src" :src="src" alt="" class="h-full w-full object-cover" draggable="false">
    <template v-else>{{ initial }}</template>
  </span>
</template>
