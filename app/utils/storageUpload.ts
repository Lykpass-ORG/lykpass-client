import type { ApiUploadTicket } from '~/utils/api'
import { ApiError, NETWORK_ERROR } from '~/utils/api'

/** Google refused the file (too big, wrong type, the form expired): ask the API for a new form and retry. */
export const UPLOAD_REJECTED = 'UPLOAD_REJECTED'
export const UPLOAD_ABORTED = 'UPLOAD_ABORTED'

/**
 * Send a file straight to storage with a signed form from the API. The bytes never pass through our
 * servers. XHR rather than fetch: only XHR reports upload progress.
 */
export function sendToStorage(
  ticket: ApiUploadTicket,
  file: Blob,
  { onProgress, signal }: { onProgress?: (fraction: number) => void; signal?: AbortSignal } = {},
): Promise<void> {
  return new Promise((resolve, reject) => {
    const form = new FormData()
    for (const [k, v] of Object.entries(ticket.fields)) form.append(k, v)
    form.append('file', file) // must come last: storage ignores fields after the file
    const xhr = new XMLHttpRequest()
    xhr.open(ticket.method ?? 'POST', ticket.url)
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(Math.min(1, e.loaded / e.total)) }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) { onProgress?.(1); resolve() } else reject(new ApiError(UPLOAD_REJECTED, '', xhr.status))
    }
    xhr.onerror = () => reject(new ApiError(NETWORK_ERROR, '', 0))
    xhr.onabort = () => reject(new ApiError(UPLOAD_ABORTED, '', 0))
    signal?.addEventListener('abort', () => xhr.abort(), { once: true })
    xhr.send(form)
  })
}

/**
 * Any image the browser can show: PNG, JPEG, WebP, GIF, SVG, AVIF… We re-encode it, so the format barely
 * matters. Its `src` is an object URL the caller frees with `URL.revokeObjectURL(img.src)` when done.
 */
export async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    // An SVG without a size of its own: give it one so it can be drawn sharp.
    if (!img.naturalWidth || !img.naturalHeight) { img.width = 1024; img.height = 1024 }
    return img
  } catch (e) {
    URL.revokeObjectURL(url)
    throw e
  }
}

export const imageSize = (img: HTMLImageElement) => ({ w: img.naturalWidth || img.width, h: img.naturalHeight || img.height })

/**
 * Draw the chosen square of `img` into a `size`×`size` canvas and encode it. WebP keeps transparency and
 * is small; browsers that cannot encode WebP (older Safari) get PNG.
 * `cx`, `cy`: the centre of the crop in image pixels; `half`: half the side of the crop, in image pixels.
 */
export async function renderSquare(img: HTMLImageElement, crop: { cx: number; cy: number; half: number }, size = 512): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  const { w, h } = imageSize(img)
  const k = size / (crop.half * 2)
  ctx.drawImage(img, (crop.half - crop.cx) * k, (crop.half - crop.cy) * k, w * k, h * k)
  const encode = (type: string, quality?: number) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, quality))
  const webp = await encode('image/webp', 0.9)
  if (webp && webp.type === 'image/webp') return webp
  const png = await encode('image/png')
  if (!png) throw new Error('encode')
  return png
}

/** What the API takes for an event cover (MediaPurpose.EVENT_COVER). */
export const COVER_MAX_BYTES = 5 * 1024 * 1024
/**
 * An event cover ready to upload: scaled down to at most `maxWidth` pixels wide (never up), keeping its
 * shape, as WebP; browsers that cannot encode WebP (older Safari) get JPEG on a white ground. The
 * quality steps down until the file fits the API's 5 MB limit.
 */
export async function renderCover(img: HTMLImageElement, maxWidth = 1600): Promise<Blob> {
  const { w, h } = imageSize(img)
  const k = Math.min(1, maxWidth / w)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * k))
  canvas.height = Math.max(1, Math.round(h * k))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  const encode = (type: string, quality: number) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, quality))
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  let type = 'image/webp'
  let blob = await encode(type, 0.86)
  if (!blob || blob.type !== type) {
    type = 'image/jpeg'
    ctx.fillStyle = '#ffffff' // JPEG has no transparency: see-through parts would turn black
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    blob = await encode(type, 0.88)
  }
  for (const quality of [0.75, 0.6, 0.45]) {
    if (blob && blob.size <= COVER_MAX_BYTES) break
    blob = await encode(type, quality)
  }
  if (!blob || blob.size > COVER_MAX_BYTES) throw new Error('encode')
  return blob
}
