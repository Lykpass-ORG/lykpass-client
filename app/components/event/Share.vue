<script setup lang="ts">
import { Check, Link as LinkIcon, Share2 } from 'lucide-vue-next'
// Ways to pass an event on: the device's own share sheet where there is one, a copied link, and three networks.
const props = defineProps<{ title: string; url: string }>()
const { t } = useI18n()
const toast = useToast()
const canShare = ref(false)
onMounted(() => { canShare.value = typeof navigator.share === 'function' })
const share = async () => { try { await navigator.share({ title: props.title, url: props.url }) } catch { /* the sheet was closed */ } }
const copied = ref(false)
const copy = async () => {
  try { await navigator.clipboard.writeText(props.url); copied.value = true; setTimeout(() => { copied.value = false }, 2500) }
  catch { toast.push(t('event.share.copyFailed'), { tone: 'bad' }) }
}
const enc = encodeURIComponent
const networks = computed(() => [
  { name: 'WhatsApp', href: `https://wa.me/?text=${enc(`${props.title} ${props.url}`)}` },
  { name: 'X', href: `https://x.com/intent/post?text=${enc(props.title)}&url=${enc(props.url)}` },
  { name: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${enc(props.url)}` },
])
const pill = 'inline-flex min-h-11 items-center gap-2 rounded-ctl border border-ink/25 px-4 py-2 text-sm font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-tint'
</script>

<template>
  <section aria-labelledby="share-h">
    <h2 id="share-h" class="font-display text-3xl font-semibold">{{ t('event.share.title') }}</h2>
    <ul class="mt-4 flex flex-wrap gap-2">
      <li v-if="canShare"><button type="button" :class="pill" @click="share"><Share2 class="h-4 w-4" :stroke-width="1.5" aria-hidden /> {{ t('event.share.native') }}</button></li>
      <li><button type="button" :class="pill" @click="copy"><component :is="copied ? Check : LinkIcon" class="h-4 w-4" :class="copied ? 'text-ok' : ''" :stroke-width="1.5" aria-hidden /> <span aria-live="polite">{{ copied ? t('event.share.copied') : t('event.share.copy') }}</span></button></li>
      <li v-for="n in networks" :key="n.name"><a :href="n.href" target="_blank" rel="noopener noreferrer" :class="pill" :aria-label="t('event.share.on', { network: n.name })">{{ n.name }}</a></li>
    </ul>
  </section>
</template>
