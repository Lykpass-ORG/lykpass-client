import type { TierPreset } from '~/types'

export interface PresetDef { key: TierPreset; name: string; groupSize: number; hint: string; perks: string[]; sizeEditable?: boolean }

/** General tier names organizers can pick from. "Custom" lets them name tiers and set group size and capacity freely. */
export const tierPresets: PresetDef[] = [
  { key: 'individual', name: 'Individual', groupSize: 1, hint: 'One person, one entry', perks: ['Entry'] },
  { key: 'duo', name: 'Duo', groupSize: 2, hint: 'Two people, one booking', perks: ['2 entries'] },
  { key: 'trio', name: 'Trio', groupSize: 3, hint: 'Three people, one booking', perks: ['3 entries'] },
  { key: 'group-5', name: 'Group of 5', groupSize: 5, hint: 'Five people, one booking', perks: ['5 entries'] },
  { key: 'table', name: 'Table', groupSize: 8, hint: 'A reserved table, set the seats', perks: ['Reserved table'], sizeEditable: true },
  { key: 'vip', name: 'VIP access', groupSize: 1, hint: 'Premium entry for one', perks: ['Priority entry', 'VIP area'] },
]

export const presetFor = (k: TierPreset) => tierPresets.find((p) => p.key === k)
export const admitsLabel = (n: number) => (n === 1 ? 'Admits 1' : `Admits ${n}`)
