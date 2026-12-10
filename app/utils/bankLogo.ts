import index from './bank-logos.json'

// Nigerian bank logos, hosted by Lykpass in public/banks/ng (refreshed with scripts/bank-logos.ps1).
// Found by Central Bank code (the code Paystack uses), else by the bank's name. Elsewhere (Ghana) codes mean
// something else, so only the name is matched, and only for groups that are the same bank across Africa:
// Fidelity Bank Ghana, say, is not Nigeria's Fidelity Bank and must not wear its logo.
const PAN_AFRICAN = /\b(access|ecobank|zenith|guaranty trust|gtbank|united bank for africa|uba|first ?bank|standard chartered|stanbic)\b/i
const logos = index as { codes: Record<string, string>; names: Record<string, string> }
const key = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')
// Names as banks are often written differently: "Guaranty Trust Bank Plc" ~ "guarantytrustbank".
const loose = (name: string) => key(name.toLowerCase().replace(/\b(plc|ltd|limited|nigeria|nig|ghana|gh)\b/g, ''))

export function bankLogo(code?: string | null, name?: string | null, country = 'NG'): string | null {
  if (country !== 'NG' && !(name && PAN_AFRICAN.test(name))) return null
  const slug = (country === 'NG' && code && logos.codes[code]) || (name && (logos.names[key(name)] || logos.names[loose(name)]))
  return slug ? `/banks/ng/${slug}.png` : null
}
