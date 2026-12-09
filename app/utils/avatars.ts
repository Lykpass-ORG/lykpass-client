/**
 * LykPass's own avatars (drawn by scripts/make-avatars.mjs into public/avatars). The API stores only
 * the key and gives every new account one at random; anyone can pick another in their settings.
 */
export const avatarGroups = [
  { id: 'women', keys: ['f1', 'f2', 'f3', 'f4', 'f5'] },
  { id: 'men', keys: ['m1', 'm2', 'm3', 'm4', 'm5'] },
  { id: 'characters', keys: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'] },
] as const
export const avatarKeys: string[] = avatarGroups.flatMap((g) => [...g.keys])
export const avatarSrc = (key: string | null | undefined) => (key && avatarKeys.includes(key) ? `/avatars/${key}.svg` : null)
