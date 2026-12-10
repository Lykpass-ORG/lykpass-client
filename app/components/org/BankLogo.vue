<script setup lang="ts">
// A bank's logo on a small white tile (bank logos are drawn for white, so they read in dark mode too).
// Without a logo, or when it fails to load, the bank's initials stand in. Always decorative: the name sits beside it.
const props = withDefaults(defineProps<{ name: string; logo?: string | null; size?: 'sm' | 'md' }>(), { logo: null, size: 'sm' })
const broken = ref(false)
watch(() => props.logo, () => { broken.value = false })
// "Guaranty Trust Bank" → GT; "Access Bank" → AB. Generic words don't count.
const SKIP = new Set(['bank', 'plc', 'ltd', 'limited', 'of', 'the', 'nigeria', 'and', 'microfinance', 'mfb'])
const initials = computed(() => {
  const words = props.name.split(/[\s.&()-]+/).filter(Boolean)
  const kept = words.filter((w) => !SKIP.has(w.toLowerCase()))
  return (kept.length ? kept : words).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')
})
// A steady colour per bank, so the same bank always looks the same.
const hue = computed(() => [...props.name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7))
const box = computed(() => (props.size === 'md' ? 'h-9 w-9 text-xs' : 'h-7 w-7 text-[0.62rem]'))
</script>

<template>
  <span class="grid shrink-0 place-items-center overflow-hidden rounded-[0.55rem] ring-1 ring-ink/10" :class="[box, logo && !broken ? 'bg-white' : '']"
    :style="logo && !broken ? undefined : { backgroundColor: `hsl(${hue} 55% 92%)`, color: `hsl(${hue} 50% 28%)` }" aria-hidden="true">
    <img v-if="logo && !broken" :src="logo" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" class="h-[78%] w-[78%] object-contain" @error="broken = true">
    <span v-else class="font-bold tracking-tight">{{ initials }}</span>
  </span>
</template>
