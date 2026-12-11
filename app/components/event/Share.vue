<script setup lang="ts">
import { Check, Link as LinkIcon, Share2 } from 'lucide-vue-next'
// Ways to pass an event on: the device's own share sheet where there is one, a copied link, and four networks.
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
// Official marks (Simple Icons, CC0). A "disc" mark is already a circle and fills the button; a "glyph" sits on its brand colour.
const networks = computed(() => [
  { name: 'WhatsApp', color: '#25D366', disc: false, path: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z', href: `https://wa.me/?text=${enc(`${props.title} ${props.url}`)}` },
  { name: 'X', color: 'var(--ink)', disc: false, path: 'M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z', href: `https://x.com/intent/post?text=${enc(props.title)}&url=${enc(props.url)}` },
  { name: 'Facebook', color: '#0866FF', disc: true, path: 'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z', href: `https://www.facebook.com/sharer/sharer.php?u=${enc(props.url)}` },
  { name: 'Telegram', color: '#26A5E4', disc: true, path: 'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z', href: `https://t.me/share/url?url=${enc(props.url)}&text=${enc(props.title)}` },
])
const pill = 'inline-flex min-h-12 items-center gap-2 rounded-full border border-ink/25 px-5 py-2 text-sm font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-tint'
const mark = 'grid h-12 w-12 place-items-center overflow-hidden rounded-full transition-transform duration-200 ease-out hover:shadow-lift focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 motion-safe:active:scale-95'
</script>

<template>
  <section aria-labelledby="share-h">
    <h2 id="share-h" class="font-display text-3xl font-semibold">{{ t('event.share.title') }}</h2>
    <ul class="mt-4 flex flex-wrap items-center gap-2.5">
      <li v-if="canShare"><button type="button" :class="pill" @click="share"><Share2 class="h-4 w-4" :stroke-width="1.5" aria-hidden /> {{ t('event.share.native') }}</button></li>
      <li><button type="button" :class="pill" @click="copy"><component :is="copied ? Check : LinkIcon" class="h-4 w-4" :class="copied ? 'text-ok' : ''" :stroke-width="1.5" aria-hidden /> <span aria-live="polite">{{ copied ? t('event.share.copied') : t('event.share.copy') }}</span></button></li>
      <li v-for="n in networks" :key="n.name">
        <a :href="n.href" target="_blank" rel="noopener noreferrer" :class="mark" :style="{ background: n.disc ? '#fff' : n.color, color: n.disc ? n.color : n.name === 'X' ? 'var(--paper)' : '#fff' }" :aria-label="t('event.share.on', { network: n.name })" :title="t('event.share.on', { network: n.name })">
          <svg viewBox="0 0 24 24" fill="currentColor" :class="n.disc ? 'h-12 w-12' : 'h-[1.35rem] w-[1.35rem]'" aria-hidden="true"><path :d="n.path" /></svg>
        </a>
      </li>
    </ul>
  </section>
</template>
