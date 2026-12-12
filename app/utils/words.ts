const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’‘]/g, "'").toLowerCase()

/**
 * The API's search rule, for the few lists that ship with the app (its own menu): case and accents never
 * matter, and every word typed must be found, in any order. Our data is searched by the API (useApiSearch).
 */
export function hasWords(q: string, ...texts: (string | undefined)[]): boolean {
  const text = plain(texts.filter(Boolean).join(' '))
  return plain(q).split(/\s+/).every((w) => text.includes(w))
}
