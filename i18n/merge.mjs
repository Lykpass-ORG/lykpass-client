// Merges i18n/parts/*.<locale>.json into i18n/locales/<locale>.json and checks every locale has the same keys.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
const dir = new URL('./parts/', import.meta.url)
const locales = ['en', 'fr', 'de', 'es']
const deepMerge = (a, b, path = '') => {
  for (const [k, v] of Object.entries(b)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) a[k] = deepMerge(a[k] ?? {}, v, `${path}${k}.`)
    else { if (k in a) throw new Error(`Duplicate key ${path}${k}`); a[k] = v }
  }
  return a
}
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, `${p}${k}.`) : [`${p}${k}`]))
const out = {}
for (const l of locales) {
  out[l] = {}
  for (const f of readdirSync(dir).filter((f) => f.endsWith(`.${l}.json`)).sort()) deepMerge(out[l], JSON.parse(readFileSync(new URL(f, dir), 'utf8')))
}
const ref = new Set(flat(out.en))
let bad = 0
for (const l of locales.slice(1)) {
  const keys = new Set(flat(out[l]))
  for (const k of ref) if (!keys.has(k)) { console.error(`${l}: missing ${k}`); bad++ }
  for (const k of keys) if (!ref.has(k)) { console.error(`${l}: extra ${k}`); bad++ }
}
for (const l of locales) writeFileSync(new URL(`./locales/${l}.json`, import.meta.url), JSON.stringify(out[l], null, 2) + '\n')
console.log(`${ref.size} keys per locale${bad ? `, ${bad} mismatches` : ''}`)
process.exit(bad ? 1 : 0)
