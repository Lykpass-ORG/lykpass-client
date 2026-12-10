import index from './bank-logos.json'

// Nigerian bank logos, hosted by Lykpass in public/banks/ng (refreshed with scripts/bank-logos.ps1).
// Found by Central Bank code (the code Paystack uses), else by the bank's name.
const logos = index as { codes: Record<string, string>; names: Record<string, string> }
const key = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')
// Names as banks are often written differently: "Guaranty Trust Bank Plc" ~ "guarantytrustbank".
const loose = (name: string) => key(name.toLowerCase().replace(/\b(plc|ltd|limited|nigeria|nig)\b/g, ''))

export function bankLogo(code?: string | null, name?: string | null): string | null {
  const slug = (code && logos.codes[code]) || (name && (logos.names[key(name)] || logos.names[loose(name)]))
  return slug ? `/banks/ng/${slug}.png` : null
}
