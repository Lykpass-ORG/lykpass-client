<script setup lang="ts">
/**
 * "Continue with Google" (Google Identity Services). Google draws the button itself; we only receive the
 * ID token and hand it to the API. Renders nothing until NUXT_PUBLIC_GOOGLE_CLIENT_ID is set, so the
 * forms work without it.
 */
const emit = defineEmits<{ credential: [idToken: string] }>()
defineProps<{ divider: string }>()
interface Gsi { accounts: { id: { initialize: (o: Record<string, unknown>) => void; renderButton: (el: HTMLElement, o: Record<string, unknown>) => void } } }
const clientId = String(useRuntimeConfig().public.googleClientId ?? '')
const { locale } = useI18n()
const mode = useColorMode()
const host = ref<HTMLElement | null>(null)
const ready = ref(false)

const SRC = 'https://accounts.google.com/gsi/client'
const load = () => new Promise<Gsi | null>((resolve) => {
  const g = () => (window as unknown as { google?: Gsi }).google ?? null
  if (g()) return resolve(g())
  const existing = document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`)
  const s = existing ?? Object.assign(document.createElement('script'), { src: SRC, async: true, defer: true })
  s.addEventListener('load', () => resolve(g()))
  s.addEventListener('error', () => resolve(null))
  if (!existing) document.head.appendChild(s)
})
const draw = async () => {
  if (!clientId || !host.value) return
  const google = await load()
  if (!google || !host.value) return
  google.accounts.id.initialize({ client_id: clientId, callback: (r: { credential?: string }) => { if (r.credential) emit('credential', r.credential) }, ux_mode: 'popup' })
  host.value.replaceChildren()
  google.accounts.id.renderButton(host.value, {
    type: 'standard', shape: 'pill', size: 'large', text: 'continue_with', logo_alignment: 'center',
    theme: mode.value === 'dark' ? 'filled_black' : 'outline', locale: locale.value, width: Math.min(400, Math.round(host.value.clientWidth)),
  })
  ready.value = true
}
onMounted(draw)
watch([locale, () => mode.value], draw)
</script>

<template>
  <div v-if="clientId">
    <div ref="host" class="flex min-h-11 justify-center [color-scheme:light]" />
    <p v-show="ready" class="my-5 flex items-center gap-3 text-[0.82rem] text-mute"><span class="h-px flex-1 bg-line" />{{ divider }}<span class="h-px flex-1 bg-line" /></p>
  </div>
</template>
