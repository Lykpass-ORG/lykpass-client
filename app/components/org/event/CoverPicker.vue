<script setup lang="ts">
import { ImagePlus, Trash2, Upload } from 'lucide-vue-next'
/**
 * The cover: upload your own (resized here to at most 1600 px wide and sent as WebP, or JPEG where the
 * browser can't make WebP) or pick one of our pictures. This only prepares the file and shows it; the
 * page that owns the event sends it (`pick`), because an upload needs a saved event.
 */
const image = defineModel<string>('image', { required: true })
const props = defineProps<{
  /** The organizer's own cover: the uploaded file's address, or a preview of one waiting to be sent. Null: none. */ uploaded: string | null
  uploading?: boolean; /** 0–1 while uploading. */ progress?: number; error?: string
  /** A line under the picture, e.g. that the file is sent when the draft is saved. */ note?: string; disabled?: boolean
}>()
const emit = defineEmits<{ pick: [file: Blob]; removeUpload: [] }>()
const { t } = useI18n()
const id = useId()
const toast = useToast()
const MAX_INPUT_MB = 25 // what we accept from the device; what we upload is far smaller
const MIN_WIDTH = 600
const input = ref<HTMLInputElement | null>(null)
const preparing = ref(false)
const over = ref(false)
const locked = computed(() => !!props.disabled || !!props.uploading || preparing.value)
const shown = computed(() => props.uploaded || image.value || DEFAULT_COVER)
const choose = () => { if (!locked.value) input.value?.click() }

const take = async (file: File | undefined | null) => {
  if (!file || locked.value) return
  if (file.type && !file.type.startsWith('image/')) { toast.push(t('settings.org.logo.err.notImage'), { tone: 'bad' }); return }
  if (file.size > MAX_INPUT_MB * 1024 * 1024) { toast.push(t('settings.org.logo.err.tooBig', { mb: MAX_INPUT_MB }), { tone: 'bad' }); return }
  preparing.value = true
  let img: HTMLImageElement | null = null
  try {
    try { img = await loadImage(file) } catch { toast.push(t('settings.org.logo.err.unreadable'), { tone: 'bad' }); return }
    if (imageSize(img).w < MIN_WIDTH) { toast.push(t('settings.org.logo.err.tooSmall', { px: MIN_WIDTH }), { tone: 'bad' }); return }
    emit('pick', await renderCover(img))
  } catch { toast.push(t('settings.org.logo.err.unreadable'), { tone: 'bad' }) } finally {
    if (img) URL.revokeObjectURL(img.src)
    preparing.value = false
  }
}
const picked = (e: Event) => { const el = e.target as HTMLInputElement; void take(el.files?.[0]); el.value = '' }

/* ---- drag and drop onto the picture ---- */
let depth = 0
const enter = (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) { depth++; over.value = true } }
const leave = () => { depth = Math.max(0, depth - 1); if (!depth) over.value = false }
const drop = (e: DragEvent) => { depth = 0; over.value = false; void take(e.dataTransfer?.files?.[0]) }
</script>

<template>
  <fieldset class="min-w-0">
    <legend class="text-sm font-semibold">{{ t('builder.fields.coverPhoto') }}</legend>
    <div class="mt-2 grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div class="min-w-0">
        <div class="relative aspect-video overflow-hidden rounded-card bg-tint ring-1 ring-line transition-shadow" :class="over ? 'ring-2 ring-brand' : ''" @dragenter.prevent="enter" @dragover.prevent @dragleave="leave" @drop.prevent="drop">
          <img :src="shown" alt="" class="h-full w-full object-cover">
          <div v-if="uploading || preparing" class="absolute inset-0 grid place-items-center bg-night/55 text-white" role="status" aria-live="polite">
            <div class="w-2/3 max-w-xs text-center">
              <p class="text-sm font-semibold">{{ preparing ? t('orgEvents.cover.preparing') : t('orgEvents.cover.uploading', { pct: Math.round((progress ?? 0) * 100) }) }}</p>
              <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-white/25" role="progressbar" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round((progress ?? 0) * 100)" :aria-label="t('orgEvents.cover.progress')"><div class="h-full rounded-full bg-white transition-[width] duration-200" :style="{ width: `${preparing ? 8 : Math.max(8, (progress ?? 0) * 100)}%` }" /></div>
            </div>
          </div>
          <div v-else-if="over" class="pointer-events-none absolute inset-0 grid place-items-center bg-surface/85 backdrop-blur-[2px]" aria-hidden="true"><span class="inline-flex items-center gap-2 font-semibold text-brand-ink"><ImagePlus class="h-5 w-5" />{{ t('orgEvents.cover.drop') }}</span></div>
          <span v-else-if="uploaded" class="absolute left-2 top-2 rounded-tag bg-night/85 px-2 py-1 text-xs font-semibold text-white">{{ t('orgEvents.cover.yours') }}</span>
        </div>
        <div class="mt-3 flex flex-wrap gap-2">
          <UiAppButton variant="soft" :disabled="locked" @click="choose"><Upload class="h-4 w-4" aria-hidden />{{ uploaded ? t('orgEvents.cover.replace') : t('orgEvents.cover.upload') }}</UiAppButton>
          <UiAppButton v-if="uploaded" variant="ghost" class="!text-bad" :disabled="locked" @click="emit('removeUpload')"><Trash2 class="h-4 w-4" aria-hidden />{{ t('orgEvents.cover.remove') }}</UiAppButton>
        </div>
        <p v-if="error" class="mt-2 text-sm text-bad" role="alert">{{ error }}</p>
        <p v-else-if="note" class="mt-2 text-xs text-mute" role="status">{{ note }}</p>
        <p v-else class="mt-2 text-xs text-mute">{{ t('orgEvents.cover.hint') }}</p>
      </div>
      <div class="min-w-0">
        <p :id="`${id}-st`" class="text-sm font-medium">{{ t('orgEvents.cover.stock') }}</p>
        <div class="mt-2 grid grid-cols-4 gap-2" role="radiogroup" :aria-labelledby="`${id}-st`">
          <label v-for="(img, i) in STOCK_COVERS" :key="img" class="overflow-hidden rounded-card ring-1 ring-line has-[:checked]:ring-2 has-[:checked]:ring-ink has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand" :class="uploaded || locked ? 'cursor-not-allowed opacity-45' : 'cursor-pointer'">
            <input v-model="image" type="radio" :name="`${id}-img`" :value="img" class="sr-only" :disabled="!!uploaded || locked" :aria-label="t('orgEvents.cover.stockN', { n: i + 1 })"><img :src="img" alt="" loading="lazy" class="aspect-video w-full object-cover">
          </label>
        </div>
        <p v-if="uploaded" class="mt-2 text-xs text-mute">{{ t('orgEvents.cover.stockLocked') }}</p>
      </div>
    </div>
    <input ref="input" type="file" accept="image/png,image/jpeg,image/webp,image/*" class="sr-only" tabindex="-1" aria-hidden="true" @change="picked">
  </fieldset>
</template>
