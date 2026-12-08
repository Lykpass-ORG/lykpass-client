import type { TierPreset } from '~/types'

export interface PresetDef { key: TierPreset; name: string; groupSize: number; hint: string; perks: string[]; sizeEditable?: boolean }

// Text is read through getters so it follows the active language. Once copied into an organizer's tier it is their content.
const preset = (key: TierPreset, hintKey: string, groupSize: number, perks: () => string[], sizeEditable?: boolean): PresetDef => ({
  key, groupSize, ...(sizeEditable ? { sizeEditable } : {}),
  get name() { return presetLabel(key) },
  get hint() { return tr(`builder.presets.hints.${hintKey}`) },
  get perks() { return perks() },
})
const entries = (n: number) => tr('builder.presets.perks.entries', { n })

/** General tier names organizers can pick from. "Custom" lets them name tiers and set group size and capacity freely. */
export const tierPresets: PresetDef[] = [
  preset('individual', 'individual', 1, () => [tr('builder.presets.perks.entry')]),
  preset('duo', 'duo', 2, () => [entries(2)]),
  preset('trio', 'trio', 3, () => [entries(3)]),
  preset('group-5', 'group5', 5, () => [entries(5)]),
  preset('table', 'table', 8, () => [tr('builder.presets.perks.reservedTable')], true),
  preset('vip', 'vip', 1, () => [tr('builder.presets.perks.priorityEntry'), tr('builder.presets.perks.vipArea')]),
]

export const presetFor = (k: TierPreset) => tierPresets.find((p) => p.key === k)
export const admitsLabel = (n: number) => trn('builder.presets.admits', n)
