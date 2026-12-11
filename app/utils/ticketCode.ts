import QRCode from 'qrcode'

/**
 * The LykPass ticket code, drawn as one SVG: the same look as the code in the confirmation email and the
 * PDF receipt (lykpass-api `app/modules/orders/receipts/code.py`). It holds exactly `LYK1:<code>`, so
 * any scanner reads it like a plain QR. What makes it ours:
 *  - data cells join into each other in ink and round only where a corner stands free (separate dots
 *    leave gaps, and jsQR, the door's scanner, then misreads about one code in five);
 *  - the three finders are rounded frames with an orange eye (the deep orange: still dark to a scanner);
 *  - the brand's P sits on an ink tile in the middle, inside a ring of white. The code is made at the
 *    highest error correction (H, 30 %); the tile and its ring cover far less;
 *  - the standard's four-module quiet zone is kept: jsQR needs all of it.
 */
const QUIET = 4
const R = 0.5 // radius of a free corner, in modules
const OVERLAP = 0.02 // joined cells overlap a hair, so no seam shows between them
const INK = '#0e2622'
const EYE = '#e84a00'
const BRAND = '#ff5709'
/** The P of the wordmark, 100 × 74 units, body then counter (even-odd fill leaves the counter open). */
const MARK = { w: 100, h: 74, d: 'M81.6 53.1 27.6 53.1 23.5 74.0 0.0 74.0 14.8 0.0 89.1 0.0 89.5 0.0 89.8 0.0 90.2 0.0 90.5 0.1 90.9 0.1 91.2 0.2 91.5 0.3 91.9 0.3 92.2 0.4 92.5 0.5 92.8 0.7 93.1 0.8 93.5 0.9 93.8 1.1 94.1 1.2 94.4 1.4 94.7 1.5 95.0 1.7 95.2 1.9 95.5 2.1 95.8 2.3 96.1 2.5 96.3 2.8 96.5 3.0 96.8 3.2 97.0 3.5 97.2 3.7 97.5 4.0 97.7 4.3 97.9 4.5 98.1 4.8 98.2 5.1 98.4 5.4 98.6 5.7 98.7 5.9 98.9 6.2 99.0 6.5 99.1 6.9 99.3 7.2 99.4 7.5 99.5 7.8 99.6 8.1 99.7 8.5 99.8 8.8 99.8 9.1 99.9 9.5 99.9 9.8 100.0 10.2 100.0 10.5 100.0 10.9 100.0 11.2 100.0 11.6 99.9 11.9 99.9 12.3 99.8 12.6 99.8 13.0 93.8 43.1 93.6 43.7 93.5 44.3 93.3 44.9 93.1 45.5 92.8 46.0 92.5 46.6 92.2 47.1 91.9 47.6 91.6 48.1 91.2 48.6 90.8 49.0 90.4 49.5 89.9 49.9 89.4 50.3 88.9 50.7 88.4 51.0 87.9 51.4 87.4 51.7 86.9 51.9 86.3 52.2 85.8 52.4 85.2 52.6 84.6 52.7 84.1 52.8 83.5 52.9 82.8 53.0 82.2 53.0 81.6 53.1ZM31.1 35.7 71.0 35.7 71.4 35.7 71.6 35.7 71.8 35.6 72.0 35.5 72.2 35.4 72.4 35.3 72.6 35.1 72.8 35.0 72.9 34.8 73.0 34.6 73.2 34.4 73.2 34.2 73.3 33.9 76.1 20.2 76.1 19.9 76.1 19.5 76.1 19.3 76.0 19.0 75.9 18.7 75.8 18.4 75.6 18.2 75.4 17.9 75.1 17.7 74.9 17.5 74.6 17.4 74.3 17.3 74.0 17.2 73.7 17.2 21.7 17.2 34.0 20.9 31.1 35.7Z' }

const f = (n: number) => +n.toFixed(3)

/** The finished SVG, white background and quiet zone included, or '' if the text can't be encoded. */
export function ticketCodeSvg(text: string, label = ''): string {
  let qr: ReturnType<typeof QRCode.create>
  try { qr = QRCode.create(text, { errorCorrectionLevel: 'H' }) } catch { return '' }
  const n = qr.modules.size
  const finders: [number, number][] = [[0, 0], [n - 7, 0], [0, n - 7]]
  const side = Math.max(5, Math.round(n * 0.18) | 1) // odd, so the tile sits on the grid
  const start = (n - side - (n - side) % 2) / 2
  const inFinder = (x: number, y: number) => finders.some(([fx, fy]) => x >= fx && x < fx + 7 && y >= fy && y < fy + 7)
  const inBadge = (x: number, y: number) => x >= start - 1 && x < start + side + 1 && y >= start - 1 && y < start + side + 1
  const dark = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && !!qr.modules.get(y, x) && !inFinder(x, y) && !inBadge(x, y)

  let cells = ''
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!dark(x, y)) continue
      const up = dark(x, y - 1), down = dark(x, y + 1), left = dark(x - 1, y), right = dark(x + 1, y)
      const tl = !up && !left, tr = !up && !right, br = !down && !right, bl = !down && !left
      const x0 = x + QUIET, y0 = y + QUIET
      const x1 = x0 + 1 + (right ? OVERLAP : 0), y1 = y0 + 1 + (down ? OVERLAP : 0)
      const arc = (ex: number, ey: number) => `A${R} ${R} 0 0 1 ${f(ex)} ${f(ey)}`
      cells += `M${f(x0 + (tl ? R : 0))} ${y0}H${f(x1 - (tr ? R : 0))}${tr ? arc(x1, y0 + R) : ''}`
        + `V${f(y1 - (br ? R : 0))}${br ? arc(x1 - R, y1) : ''}`
        + `H${f(x0 + (bl ? R : 0))}${bl ? arc(x0, y1 - R) : ''}`
        + `V${f(y0 + (tl ? R : 0))}${tl ? arc(x0 + R, y0) : ''}Z`
    }
  }
  const box = (x: number, y: number, s: number, r: number, fill: string) =>
    `<rect x="${f(x + QUIET)}" y="${f(y + QUIET)}" width="${s}" height="${s}" rx="${r}" fill="${fill}"/>`
  const eyes = finders.map(([x, y]) => box(x, y, 7, 2.1, INK) + box(x + 1, y + 1, 5, 1.35, '#fff') + box(x + 2, y + 2, 3, 0.95, EYE)).join('')
  const fit = (side * 0.58) / MARK.w
  const mx = start + QUIET + (side - MARK.w * fit) / 2 + side * 0.02
  const my = start + QUIET + (side - MARK.h * fit) / 2
  const total = n + 2 * QUIET
  const title = label ? `<title>${label.replace(/[<&>]/g, '')}</title>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="geometricPrecision">${title}`
    + `<rect width="${total}" height="${total}" fill="#fff"/><path d="${cells}" fill="${INK}"/>${eyes}`
    + box(start, start, side, f(side * 0.27), INK)
    + `<path d="${MARK.d}" fill="${BRAND}" fill-rule="evenodd" transform="translate(${f(mx)} ${f(my)}) scale(${f(fit)})"/></svg>`
}
