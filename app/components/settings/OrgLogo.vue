<script setup lang="ts">
import { Check, ImagePlus, Trash2, Upload } from 'lucide-vue-next'
import { NETWORK_ERROR } from '~/utils/api'
/**
 * The organizer's logo: optional. Pick or drop any image, frame it in a square, and it uploads straight
 * to storage (the API only signs the form and checks the result). Shown in the organizer switcher, on
 * event pages and tickets. Removing it brings back the initial.
 */
const { t } = useI18n()
const auth = useAuth()
const toast = useToast()
const { confirm } = useConfirm()
const profile = computed(() => auth.state.value.organizer)
const name = computed(() => profile.value?.display_name ?? '')
const logo = computed(() => profile.value?.logo_url ?? null)

const MAX_INPUT_MB = 20 // what we accept from the device; what we upload is a ~50 KB square
const MIN_SIDE = 64
const input = ref<HTMLInputElement | null>(null)
const image = ref<HTMLImageElement | null>(null)
const cropping = ref(false)
const busy = ref(false)
const progress = ref(0)
const error = ref('')
const justSaved = ref(false)
const over = ref(false)
let abort: AbortController | null = null

const choose = () => { if (!busy.value) input.value?.click() }
const free = () => { if (image.value) URL.revokeObjectURL(image.value.src); image.value = null }
watch(cropping, (v) => { if (!v && !busy.value) { free(); error.value = '' } })
onBeforeUnmount(() => { abort?.abort(); free() })

const take = async (file: File | undefined | null) => {
  if (!file || busy.value) return
  if (file.type && !file.type.startsWith('image/')) { toast.push(t('settings.org.logo.err.notImage'), { tone: 'bad' }); return }
  if (file.size > MAX_INPUT_MB * 1024 * 1024) { toast.push(t('settings.org.logo.err.tooBig', { mb: MAX_INPUT_MB }), { tone: 'bad' }); return }
  let img: HTMLImageElement
  try { img = await loadImage(file) } catch { toast.push(t('settings.org.logo.err.unreadable'), { tone: 'bad' }); return }
  const { w, h } = imageSize(img)
  if (Math.max(w, h) < MIN_SIDE) { URL.revokeObjectURL(img.src); toast.push(t('settings.org.logo.err.tooSmall', { px: MIN_SIDE }), { tone: 'bad' }); return }
  free()
  image.value = img
  error.value = ''
  progress.value = 0
  cropping.value = true
}
const picked = (e: Event) => { const el = e.target as HTMLInputElement; void take(el.files?.[0]); el.value = '' }

/* ---- drag and drop anywhere on the card ---- */
let depth = 0
const enter = (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) { depth++; over.value = true } }
const leave = () => { depth = Math.max(0, depth - 1); if (!depth) over.value = false }
const drop = (e: DragEvent) => { depth = 0; over.value = false; void take(e.dataTransfer?.files?.[0]) }

const explain = (e: unknown) => {
  if (!isApiError(e)) return t('settings.org.logo.err.generic')
  if (e.code === NETWORK_ERROR) return t('auth.err.network')
  if (e.code === UPLOAD_REJECTED) return t('settings.org.logo.err.rejected')
  return e.message || t('settings.org.logo.err.generic')
}
const use = async (crop: { cx: number; cy: number; half: number }) => {
  if (!image.value) return
  busy.value = true
  error.value = ''
  progress.value = 0
  abort = new AbortController()
  try {
    const blob = await renderSquare(image.value, crop)
    const res = await auth.setOrganizerLogo(blob, (p) => { progress.value = p }, abort.signal)
    busy.value = false
    cropping.value = false
    toast.push(res.message || t('settings.org.logo.saved'))
    justSaved.value = true
    setTimeout(() => { justSaved.value = false }, 1600)
  } catch (e) {
    if (!(isApiError(e) && e.code === UPLOAD_ABORTED)) error.value = explain(e)
  } finally {
    busy.value = false
    abort = null
  }
}

const removing = ref(false)
const remove = async () => {
  if (!(await confirm({ icon: Trash2, tone: 'bad', title: t('settings.org.logo.removeTitle'), body: t('settings.org.logo.removeBody', { org: name.value }), confirmLabel: t('settings.org.logo.remove') }))) return
  removing.value = true
  try { toast.push((await auth.removeOrganizerLogo()).message || t('settings.org.logo.removed')) }
  catch (e) { toast.push(explain(e), { tone: 'bad' }) }
  finally { removing.value = false }
}
</script>

<template>
  <div class="relative rounded-card bg-surface p-4 ring-1 ring-sep transition-[box-shadow,background-color] duration-200" :class="over ? 'bg-brand/5 ring-2 ring-brand' : ''"
    @dragenter.prevent="enter" @dragover.prevent @dragleave="leave" @drop.prevent="drop">
    <div class="flex items-start gap-4 sm:items-center">
      <button type="button" class="group relative shrink-0 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface" :aria-label="logo ? t('settings.org.logo.replace') : t('settings.org.logo.upload')" :disabled="busy" @click="choose">
        <UiOrgMark v-if="logo" :src="logo" :name="name" class="h-16 w-16 rounded-2xl text-2xl sm:h-20 sm:w-20" />
        <span v-else class="grid h-16 w-16 place-items-center rounded-2xl border-2 border-dashed border-line bg-grp text-mute transition-colors group-hover:border-brand group-hover:text-brand-ink sm:h-20 sm:w-20" aria-hidden="true"><ImagePlus class="h-6 w-6" /></span>
        <span class="absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full shadow-soft ring-1 ring-sep transition-colors" :class="justSaved ? 'bg-ok text-white' : 'bg-surface text-ink group-hover:bg-night group-hover:text-white'" aria-hidden="true">
          <Transition name="swap" mode="out-in"><Check v-if="justSaved" key="ok" class="h-3.5 w-3.5" /><Upload v-else key="up" class="h-3.5 w-3.5" /></Transition>
        </span>
      </button>
      <div class="min-w-0 flex-1">
        <p class="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">{{ t('settings.org.logo.title') }}<span class="rounded-tag bg-tint px-2 py-0.5 text-[0.7rem] font-semibold text-mute">{{ t('settings.org.logo.optional') }}</span></p>
        <p class="mt-0.5 text-sm text-mute">{{ t('settings.org.logo.sub') }}</p>
        <div class="mt-3 flex flex-wrap gap-2">
          <UiAppButton variant="soft" :disabled="busy || removing" @click="choose"><Upload class="h-4 w-4" aria-hidden />{{ logo ? t('settings.org.logo.replace') : t('settings.org.logo.upload') }}</UiAppButton>
          <UiAppButton v-if="logo" variant="ghost" class="!text-bad" :disabled="busy || removing" @click="remove"><Trash2 class="h-4 w-4" aria-hidden />{{ removing ? t('auth.working') : t('settings.org.logo.remove') }}</UiAppButton>
        </div>
        <p class="mt-2 hidden text-xs text-mute sm:block">{{ t('settings.org.logo.hint') }}</p>
      </div>
    </div>
    <!-- Dropping a file: say what will happen. -->
    <div v-if="over" class="pointer-events-none absolute inset-0 grid place-items-center rounded-card bg-surface/85 backdrop-blur-[2px]" aria-hidden="true">
      <span class="inline-flex items-center gap-2 font-semibold text-brand-ink"><ImagePlus class="h-5 w-5" />{{ t('settings.org.logo.drop') }}</span>
    </div>
    <input ref="input" type="file" accept="image/*" class="sr-only" tabindex="-1" aria-hidden="true" @change="picked">
    <SettingsLogoCropper v-model:open="cropping" :image="image" :name="name" :busy="busy" :progress="progress" :error="error" @use="use" />
  </div>
</template>

<style scoped>
.swap-enter-active, .swap-leave-active { transition: transform 0.18s var(--ease-out-expo), opacity 0.18s ease; }
.swap-enter-from, .swap-leave-to { transform: scale(0.4); opacity: 0; }
</style>
