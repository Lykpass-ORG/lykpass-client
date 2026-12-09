// Draws LykPass's own avatars into public/avatars/<key>.svg: five men (m1-m5), five women (f1-f5)
// and six cartoon characters (c1-c6). Run `node scripts/make-avatars.mjs` after changing one.
// The keys are the ones the API stores (lykpass-api: app/modules/users/avatars.py).
import { mkdirSync, writeFileSync } from 'node:fs'

const INK = '#16211e'
const svg = (bg, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="${bg}"/>${body}</svg>\n`

/* ---- people: one face, drawn back to front ---- */
const FRINGE = 'M28 39c0-15 9-22 20-22s20 7 20 22c-6-7-13-9-20-9s-14 2-20 9z'
const person = ({ bg, skin, shade, hair, shirt, back = '', front = '', extra = '', lips = '', cheeks = false, mouth = INK }) => svg(bg, [
  back,
  `<path d="M10 96c0-16 17-25 38-25s38 9 38 25z" fill="${shirt}"/>`,
  `<path d="M41 58h14v12a7 7 0 0 1-14 0z" fill="${shade}"/>`,
  `<circle cx="27.5" cy="45" r="5" fill="${skin}"/><circle cx="68.5" cy="45" r="5" fill="${skin}"/>`,
  `<rect x="28" y="19" width="40" height="47" rx="20" fill="${skin}"/>`,
  cheeks ? `<circle cx="36" cy="52" r="3.6" fill="#ff6b6b" opacity=".28"/><circle cx="60" cy="52" r="3.6" fill="#ff6b6b" opacity=".28"/>` : '',
  `<circle cx="40" cy="45" r="2.5" fill="${INK}"/><circle cx="56" cy="45" r="2.5" fill="${INK}"/>`,
  `<path d="M36 39.5q4-2.5 8 0M52 39.5q4-2.5 8 0" stroke="${hair === 'none' ? INK : hair}" stroke-width="2" stroke-linecap="round" fill="none"/>`,
  lips ? `<path d="M42 54q6 6.5 12 0z" fill="${lips}"/>` : `<path d="M42 54.5q6 5 12 0" stroke="${mouth}" stroke-width="2.3" stroke-linecap="round" fill="none"/>`,
  front, extra,
].join(''))
const earrings = (c) => `<circle cx="27" cy="53" r="2.6" fill="${c}"/><circle cx="69" cy="53" r="2.6" fill="${c}"/>`

const people = {
  // short afro
  m1: { bg: '#ffc94d', skin: '#8d5a3b', shade: '#754a30', hair: '#1d1512', shirt: '#0e2622', back: '<circle cx="48" cy="31" r="24" fill="#1d1512"/>', front: `<path d="${FRINGE}" fill="#1d1512"/>` },
  // flat top
  m2: { bg: '#8fd3ff', skin: '#c98a5e', shade: '#ad744c', hair: '#2a1a12', shirt: '#ff5709', front: '<path d="M28.500 38V21q0-6 6-6h27q6 0 6 6v17c-5-6-12-8-19.500-8s-14.500 2-19.500 8z" fill="#2a1a12"/>' },
  // locs
  m3: { bg: '#b9f0c8', skin: '#6f4530', shade: '#5a3726', hair: '#17110e', shirt: '#f6e7d8', back: '<rect x="22" y="15" width="52" height="56" rx="22" fill="#17110e"/>', front: `<path d="${FRINGE}" fill="#17110e"/><path d="M25 44v20M71 44v20M30 22v6M66 22v6" stroke="#3a2a22" stroke-width="1.6" stroke-linecap="round"/>` },
  // bald, full beard
  m4: { bg: '#ffb199', skin: '#f0c19c', shade: '#d9a682', hair: '#5a3a22', shirt: '#1f4d44', front: '<path d="M28 45v7c0 10 9 16 20 16s20-6 20-16v-7c-2 10-9 15-20 15s-18-5-20-15z" fill="#5a3a22"/>' },
  // side part and glasses
  m5: { bg: '#c9bbff', skin: '#e0a878', shade: '#c79062', hair: '#3b2416', shirt: '#16211e', front: '<path d="M27 41c-2-17 8-25 22-25 12 0 21 7 20 23-4-8-9-11-16-12-9-1-18 3-26 14z" fill="#3b2416"/>', extra: `<g fill="none" stroke="${INK}" stroke-width="1.8"><circle cx="40" cy="45" r="6.500"/><circle cx="56" cy="45" r="6.500"/><path d="M46.500 45h3"/></g>` },

  // afro puffs
  f1: { bg: '#ff9eb5', skin: '#8d5a3b', shade: '#754a30', hair: '#1d1512', shirt: '#f6e7d8', lips: '#b5374a', cheeks: true, back: '<circle cx="24" cy="22" r="14" fill="#1d1512"/><circle cx="72" cy="22" r="14" fill="#1d1512"/>', front: `<path d="${FRINGE}" fill="#1d1512"/>`, extra: earrings('#ffc94d') },
  // long braids
  f2: { bg: '#ffd9a0', skin: '#6f4530', shade: '#5a3726', hair: '#17110e', shirt: '#ff5709', lips: '#a32f45', cheeks: true, back: '<path d="M22 42c0-17 11-26 26-26s26 9 26 26v46H22z" fill="#17110e"/>', front: `<path d="${FRINGE}" fill="#17110e"/><path d="M25 48v36M71 48v36" stroke="#3a2a22" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="3 3"/>`, extra: earrings('#ffffff') },
  // bob
  f3: { bg: '#9be3d6', skin: '#f0c19c', shade: '#d9a682', hair: '#7a3b1e', shirt: '#0e2622', lips: '#c2455a', cheeks: true, back: '<rect x="21" y="16" width="54" height="50" rx="24" fill="#7a3b1e"/>', front: '<path d="M27 42c-2-17 8-26 22-26 12 0 21 7 20 24-4-8-9-11-16-12-9-1-18 3-26 14z" fill="#7a3b1e"/>' },
  // headwrap
  f4: { bg: '#0e2622', skin: '#a56a43', shade: '#8a5636', hair: '#1d1512', shirt: '#ffc94d', lips: '#b5374a', cheeks: true, front: '<path d="M25 38c0-15 10-24 23-24s23 9 23 24c-7-5-15-7-23-7s-16 2-23 7z" fill="#ff5709"/><path d="M37 16c-3-8 6-13 11-6 5-7 14-2 11 6-6-3-16-3-22 0z" fill="#ff7a3a"/><path d="M30 31q18-9 36 0" stroke="#ffc94d" stroke-width="2" fill="none" stroke-linecap="round"/>', extra: earrings('#ffc94d') },
  // top bun
  f5: { bg: '#ffe17a', skin: '#e0a878', shade: '#c79062', hair: '#241812', shirt: '#7c5cff', lips: '#c2455a', cheeks: true, back: '<circle cx="48" cy="12" r="10.500" fill="#241812"/><path d="M26 44c0-17 9-27 22-27s22 10 22 27v10H26z" fill="#241812"/>', front: `<path d="${FRINGE}" fill="#241812"/>`, extra: earrings('#ff5709') },
}

/* ---- characters ---- */
const eyes = (y = 50, dx = 10, r = 3.2) => `<circle cx="${48 - dx}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${48 + dx}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${48 - dx + 1}" cy="${y - 1.1}" r="1" fill="#fff"/><circle cx="${48 + dx + 1}" cy="${y - 1.1}" r="1" fill="#fff"/>`
const characters = {
  // cat
  c1: svg('#0e2622', `<path d="M22 44 20 16l20 13zM74 44l2-28-20 13z" fill="#ff8a3d"/><path d="M26 36 25 24l9 6zM70 36l1-12-9 6z" fill="#ffd0b0"/><ellipse cx="48" cy="54" rx="29" ry="26" fill="#ff8a3d"/><ellipse cx="48" cy="63" rx="14" ry="10" fill="#fff3e6"/>${eyes(50, 11)}<path d="M45 58h6l-3 3.500z" fill="#e2566b"/><path d="M48 61.500v3q-4 4-7 1M48 64.500q4 4 7 1" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M22 58h-9M22 63l-8 3M74 58h9M74 63l8 3" stroke="#fff3e6" stroke-width="1.6" stroke-linecap="round"/>`),
  // panda
  c2: svg('#9be3d6', `<circle cx="25" cy="29" r="11" fill="${INK}"/><circle cx="71" cy="29" r="11" fill="${INK}"/><ellipse cx="48" cy="54" rx="30" ry="27" fill="#fff"/><ellipse cx="36" cy="51" rx="7.500" ry="9.500" transform="rotate(18 36 51)" fill="${INK}"/><ellipse cx="60" cy="51" rx="7.500" ry="9.500" transform="rotate(-18 60 51)" fill="${INK}"/><circle cx="37" cy="50" r="2.600" fill="#fff"/><circle cx="59" cy="50" r="2.600" fill="#fff"/><ellipse cx="48" cy="61" rx="4" ry="2.800" fill="${INK}"/><path d="M48 64v2.500q-3.500 3.500-7 .5M48 66.500q3.500 3.500 7 .5" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle cx="30" cy="63" r="3.500" fill="#ff9eb5" opacity=".7"/><circle cx="66" cy="63" r="3.500" fill="#ff9eb5" opacity=".7"/>`),
  // fox
  c3: svg('#ffe17a', `<path d="M18 46 16 14l24 16zM78 46l2-32-24 16z" fill="#ff5709"/><path d="M23 36 22 22l11 8zM73 36l1-14-11 8z" fill="${INK}"/><path d="M18 44c0-12 14-20 30-20s30 8 30 20c0 16-16 36-30 36S18 60 18 44z" fill="#ff5709"/><path d="M18 50c6 2 14 8 20 20 4 6 6 10 10 10s6-4 10-10c6-12 14-18 20-20-2 16-16 30-30 30S20 66 18 50z" fill="#fff3e6"/>${eyes(48, 11, 3)}<ellipse cx="48" cy="69" rx="4" ry="3" fill="${INK}"/>`),
  // robot
  c4: svg('#c9bbff', `<path d="M48 22V12" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><circle cx="48" cy="10" r="4.500" fill="#ff5709"/><rect x="12" y="44" width="8" height="18" rx="4" fill="#5b6b7a"/><rect x="76" y="44" width="8" height="18" rx="4" fill="#5b6b7a"/><rect x="19" y="22" width="58" height="56" rx="16" fill="#e8eef3"/><rect x="27" y="34" width="42" height="22" rx="11" fill="${INK}"/><circle cx="38" cy="45" r="4.500" fill="#4dffd2"/><circle cx="58" cy="45" r="4.500" fill="#4dffd2"/><path d="M37 67h22" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 5"/><circle cx="27" cy="68" r="2.500" fill="#ff9eb5"/><circle cx="69" cy="68" r="2.500" fill="#ff9eb5"/>`),
  // alien
  c5: svg('#16211e', `<path d="M33 24 27 10M63 24l6-14" stroke="#7be36b" stroke-width="3" stroke-linecap="round"/><circle cx="26.500" cy="9" r="4" fill="#ffc94d"/><circle cx="69.500" cy="9" r="4" fill="#ffc94d"/><path d="M18 46c0-16 13-27 30-27s30 11 30 27c0 20-16 36-30 36S18 66 18 46z" fill="#7be36b"/><ellipse cx="35" cy="47" rx="8" ry="11" transform="rotate(20 35 47)" fill="${INK}"/><ellipse cx="61" cy="47" rx="8" ry="11" transform="rotate(-20 61 47)" fill="${INK}"/><circle cx="37" cy="43" r="2.400" fill="#fff"/><circle cx="59" cy="43" r="2.400" fill="#fff"/><path d="M42 67q6 5 12 0" stroke="${INK}" stroke-width="2.400" fill="none" stroke-linecap="round"/>`),
  // frog
  c6: svg('#ff9eb5', `<circle cx="30" cy="30" r="13" fill="#3fbf6f"/><circle cx="66" cy="30" r="13" fill="#3fbf6f"/><ellipse cx="48" cy="56" rx="33" ry="25" fill="#3fbf6f"/><circle cx="30" cy="29" r="8" fill="#fff"/><circle cx="66" cy="29" r="8" fill="#fff"/><circle cx="31" cy="30" r="4" fill="${INK}"/><circle cx="65" cy="30" r="4" fill="${INK}"/><path d="M28 58q20 16 40 0" stroke="${INK}" stroke-width="2.600" fill="none" stroke-linecap="round"/><circle cx="26" cy="60" r="4" fill="#ff6b8a" opacity=".55"/><circle cx="70" cy="60" r="4" fill="#ff6b8a" opacity=".55"/>`),
}

const out = new URL('../public/avatars/', import.meta.url)
mkdirSync(out, { recursive: true })
for (const [key, spec] of Object.entries(people)) writeFileSync(new URL(`${key}.svg`, out), person(spec))
for (const [key, file] of Object.entries(characters)) writeFileSync(new URL(`${key}.svg`, out), file)
console.log(`${Object.keys(people).length + Object.keys(characters).length} avatars written`)
