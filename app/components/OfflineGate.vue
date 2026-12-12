<script setup lang="ts">
import { CloudOff } from 'lucide-vue-next'

/**
 * Losing the connection on the public site covers the page with the offline screen until it is back,
 * then lets go of it where it was. "Keep this page open" (or Escape) leaves the page readable with a
 * small "Offline" tag that brings the screen back; it comes back by itself on the next page too.
 *
 * Some pages stay readable without asking: tickets and orders (a ticket may be shown at the door with
 * poor signal), and the organizer app, which carries its own offline bar and keeps working.
 */
const { t, locale } = useI18n()
const route = useRoute()
const conn = useConnection()
const open = ref(false)
const rest = computed(() => route.path.replace(/^\/[a-z]{2}(?=\/|$)/, ''))
const readable = computed(() => /^\/(?:tickets|orders)(?:\/|$)/.test(rest.value))
const auth = useAuth()
/** The buyer's pages have a bar along the bottom up to wide screens: the tag sits above it. */
const lifted = computed(() => auth.signedIn.value && !!meLinkAt(rest.value))
const own = computed(() => /^\/organizer(?:\/|$)/.test(rest.value))

watch(() => conn.offline.value, (off) => {
  if (off) open.value = !readable.value && !own.value
})
watch(() => route.path, () => {
  if (!conn.offline.value) return
  open.value = !readable.value && !own.value
})
const keep = () => { open.value = false }
const done = () => { open.value = false }
const tag = computed(() => conn.offline.value && !open.value && !own.value)

const panel = ref<HTMLElement | null>(null)
useFocusTrap(panel, open)
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && open.value && conn.offline.value) keep() }
watch(open, (v) => { document.documentElement.style.overflow = v ? 'hidden' : '' })
onMounted(() => addEventListener('keydown', onKey))
onBeforeUnmount(() => { removeEventListener('keydown', onKey); document.documentElement.style.overflow = '' })
</script>

<template>
  <Transition name="status-gate">
    <div v-if="open" ref="panel" class="fixed inset-0 z-[200] overflow-y-auto overscroll-contain bg-paper" role="dialog" aria-modal="true" aria-labelledby="offline-title">
      <StatusShell :lang="locale" overlay>
        <StatusOffline :lang="locale" :conn="conn" dismissable @dismiss="keep" @restored="done" />
      </StatusShell>
    </div>
  </Transition>
  <Transition name="pop">
    <button
      v-if="tag" type="button" :class="lifted ? 'bottom-20 lg:bottom-4' : 'bottom-4'"
      class="pop-panel fixed left-1/2 z-[150] flex -translate-x-1/2 items-center gap-2 rounded-full bg-night py-2 pl-3 pr-4 text-sm font-medium text-white shadow-lift ring-1 ring-white/10 transition-colors hover:bg-night-2"
      :aria-label="t('status.offline.tag')" @click="open = true"
    >
      <CloudOff class="h-4 w-4 text-brand" aria-hidden />{{ t('status.offline.tag') }}
    </button>
  </Transition>
</template>

<style scoped>
.status-gate-enter-active, .status-gate-leave-active { transition: opacity 0.35s var(--ease-out-expo); }
.status-gate-enter-from, .status-gate-leave-to { opacity: 0; }
</style>
