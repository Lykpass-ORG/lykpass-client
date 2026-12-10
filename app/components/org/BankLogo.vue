<script setup lang="ts">
// A bank's logo on a small white tile (bank logos are drawn for white, so they read in dark mode too).
// The logos are Lykpass's own copies (public/banks/ng). A mobile money network shows as its name on its
// colour. Without either, or if the logo fails to load, the bank's initials stand in. Always decorative: the
// name sits beside it.
const props = withDefaults(defineProps<{ name: string; code?: string | null; country?: string; size?: 'sm' | 'md' | 'lg' }>(), { code: null, country: 'NG', size: 'sm' })
const logo = computed(() => bankLogo(props.code, props.name, props.country))
// Ghana's mobile money networks (Telecel was Vodafone; AirtelTigo is AT).
const NETWORKS: [RegExp, { bg: string; fg: string; text: string }][] = [
  [/\bmtn\b/i, { bg: '#FFCB05', fg: '#111111', text: 'MTN' }],
  [/telecel|vodafone/i, { bg: '#E4002B', fg: '#FFFFFF', text: 'telecel' }],
  [/airtel|tigo|\bat\b/i, { bg: '#123D8F', fg: '#FFFFFF', text: 'AT' }],
]
const network = computed(() => NETWORKS.find(([re]) => re.test(`${props.name} ${props.code ?? ''}`))?.[1] ?? null)
const broken = ref(false)
watch(logo, () => { broken.value = false })
// "Guaranty Trust Bank" → GT; "Access Bank" → AB. Generic words don't count.
const SKIP = new Set(['bank', 'plc', 'ltd', 'limited', 'of', 'the', 'nigeria', 'ghana', 'and', 'microfinance', 'mfb'])
const initials = computed(() => {
  const words = props.name.split(/[\s.&()-]+/).filter(Boolean)
  const kept = words.filter((w) => !SKIP.has(w.toLowerCase()))
  return (kept.length ? kept : words).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')
})
// A steady colour per bank, so the same bank always looks the same.
const hue = computed(() => [...props.name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7))
const box = { sm: 'h-7 w-7 rounded-[0.5rem] text-[0.62rem]', md: 'h-9 w-9 rounded-[0.6rem] text-xs', lg: 'h-11 w-11 rounded-[0.75rem] text-sm' }
const shown = computed(() => !network.value && !!logo.value && !broken.value)
</script>

<template>
  <span class="grid shrink-0 place-items-center overflow-hidden ring-1 ring-ink/10" :class="[box[size], shown ? 'bg-white' : '']"
    :style="shown ? undefined : network ? { backgroundColor: network.bg, color: network.fg } : { backgroundColor: `hsl(${hue} 55% 92%)`, color: `hsl(${hue} 50% 28%)` }" aria-hidden="true">
    <span v-if="network" class="font-extrabold tracking-tight" :class="network.text.length > 3 ? 'text-[0.52em]' : ''">{{ network.text }}</span>
    <img v-else-if="shown" :src="logo!" alt="" width="72" height="72" loading="lazy" decoding="async" class="h-[80%] w-[80%] object-contain" @error="broken = true">
    <span v-else class="font-bold tracking-tight">{{ initials }}</span>
  </span>
</template>
