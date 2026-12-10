<script setup lang="ts">
// A bank's logo on a small white tile (bank logos are drawn for white, so they read in dark mode too).
// The logos are Lykpass's own copies (public/banks/ng). Without one, or if it fails to load, the bank's
// initials stand in. Always decorative: the name sits beside it.
const props = withDefaults(defineProps<{ name: string; code?: string | null; size?: 'sm' | 'md' | 'lg' }>(), { code: null, size: 'sm' })
const logo = computed(() => bankLogo(props.code, props.name))
const broken = ref(false)
watch(logo, () => { broken.value = false })
// "Guaranty Trust Bank" → GT; "Access Bank" → AB. Generic words don't count.
const SKIP = new Set(['bank', 'plc', 'ltd', 'limited', 'of', 'the', 'nigeria', 'and', 'microfinance', 'mfb'])
const initials = computed(() => {
  const words = props.name.split(/[\s.&()-]+/).filter(Boolean)
  const kept = words.filter((w) => !SKIP.has(w.toLowerCase()))
  return (kept.length ? kept : words).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')
})
// A steady colour per bank, so the same bank always looks the same.
const hue = computed(() => [...props.name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7))
const box = { sm: 'h-7 w-7 rounded-[0.5rem] text-[0.62rem]', md: 'h-9 w-9 rounded-[0.6rem] text-xs', lg: 'h-11 w-11 rounded-[0.75rem] text-sm' }
const shown = computed(() => !!logo.value && !broken.value)
</script>

<template>
  <span class="grid shrink-0 place-items-center overflow-hidden ring-1 ring-ink/10" :class="[box[size], shown ? 'bg-white' : '']"
    :style="shown ? undefined : { backgroundColor: `hsl(${hue} 55% 92%)`, color: `hsl(${hue} 50% 28%)` }" aria-hidden="true">
    <img v-if="shown" :src="logo!" alt="" width="72" height="72" loading="lazy" decoding="async" class="h-[80%] w-[80%] object-contain" @error="broken = true">
    <span v-else class="font-bold tracking-tight">{{ initials }}</span>
  </span>
</template>
