<script setup lang="ts">
import { Camera, X } from 'lucide-vue-next'
import { NETWORK_ERROR } from '~/utils/api'
/**
 * The picture of one person in the line-up. Choose any image, frame it in a square (the same frame as
 * the organizer logo), and it is cropped to 512 px, sent straight to storage and published; what comes
 * back is the `key` saved with the person and the address it is shown from. It needs no event, so it
 * works in the wizard before the draft exists. Nothing on the event changes until the form is saved,
 * so removing a picture here asks nothing.
 */
const photoKey = defineModel<string | null | undefined>('photoKey', { required: true })
const photoUrl = defineModel<string | null | undefined>('photoUrl', { required: true })
const props = defineProps<{ /** Whose picture it is: named in the buttons, and its initial stands in. */ name: string; disabled?: boolean }>()
const { t } = useI18n()
const store = useMyEvents()
const toast = useToast()

const MAX_INPUT_MB = 20 // what we accept from the device; what we upload is a ~50 KB square
const MIN_SIDE = 96
const input = ref<HTMLInputElement | null>(null)
const image = ref<HTMLImageElement | null>(null)
const cropping = ref(false)
const busy = ref(false)
const progress = ref(0)
const error = ref('')
let abort: AbortController | null = null
const who = computed(() => props.name.trim() || t('orgEvents.extras.lineup.one'))

const choose = () => { if (!busy.value && !props.disabled) input.value?.click() }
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
  if (Math.min(w, h) < MIN_SIDE) { URL.revokeObjectURL(img.src); toast.push(t('settings.org.logo.err.tooSmall', { px: MIN_SIDE }), { tone: 'bad' }); return }
  free()
  image.value = img
  error.value = ''
  progress.value = 0
  cropping.value = true
}
const picked = (e: Event) => { const el = e.target as HTMLInputElement; void take(el.files?.[0]); el.value = '' }

// The API's own words (already in the reader's language) for anything it refused: too large, not a
// picture, uploads switched off. Ours only when it said nothing or couldn't be reached.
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
    const saved = await store.uploadLineupPhoto(blob, (p) => { progress.value = p }, abort.signal)
    photoKey.value = saved.key
    photoUrl.value = saved.url
    busy.value = false
    cropping.value = false
  } catch (e) {
    if (!(isApiError(e) && e.code === UPLOAD_ABORTED)) error.value = explain(e)
  } finally {
    busy.value = false
    abort = null
  }
}
const remove = () => { photoKey.value = null; photoUrl.value = null }
</script>

<template>
  <div class="relative shrink-0">
    <button type="button" class="group relative block rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:opacity-60" :disabled="disabled || busy"
      :aria-label="photoUrl ? t('orgEvents.extras.lineup.photoReplace', { name: who }) : t('orgEvents.extras.lineup.photoAdd', { name: who })" :title="photoUrl ? t('orgEvents.extras.lineup.photoReplaceShort') : t('orgEvents.extras.lineup.photoAddShort')" @click="choose">
      <UiOrgMark v-if="photoUrl" :src="photoUrl" :name="name" class="h-14 w-14 rounded-full font-display text-xl" />
      <span v-else class="grid h-14 w-14 place-items-center rounded-full border-2 border-dashed border-line bg-grp font-display text-xl font-semibold text-mute transition-colors group-hover:border-brand group-hover:text-brand-ink" aria-hidden="true">{{ name.trim().charAt(0).toUpperCase() }}<Camera v-if="!name.trim()" class="h-5 w-5" /></span>
      <span class="absolute -bottom-0.5 -right-0.5 grid h-6 w-6 place-items-center rounded-full bg-surface text-ink shadow-soft ring-1 ring-sep transition-colors group-hover:bg-night group-hover:text-white" aria-hidden="true"><Camera class="h-3 w-3" /></span>
    </button>
    <button v-if="photoUrl && !disabled" type="button" class="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-surface text-mute shadow-soft ring-1 ring-sep before:absolute before:-inset-2 before:content-[''] hover:bg-bad-tint hover:text-bad" :aria-label="t('orgEvents.extras.lineup.photoRemove', { name: who })" :title="t('orgEvents.extras.lineup.photoRemoveShort')" @click="remove"><X class="h-3 w-3" aria-hidden /></button>
    <input ref="input" type="file" accept="image/png,image/jpeg,image/webp,image/*" class="sr-only" tabindex="-1" aria-hidden="true" @change="picked">
    <SettingsLogoCropper v-model:open="cropping" :image="image" :name="who" :busy="busy" :progress="progress" :error="error" round
      :title="t('orgEvents.extras.lineup.cropTitle')" :sub="t('orgEvents.extras.lineup.cropSub')" :use-label="t('orgEvents.extras.lineup.cropUse')" :fit-label="t('orgEvents.extras.lineup.cropFit')" :frame-label="t('orgEvents.extras.lineup.cropFrame')" :preview-hint="t('orgEvents.extras.lineup.cropPreview')" />
  </div>
</template>
