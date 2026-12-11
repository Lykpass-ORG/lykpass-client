/** ISO 3166-1 alpha-2 codes accepted by the API (lykpass-api: app/core/countries.py). Names come from Intl, in the active language. */
export const COUNTRY_CODES = (
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS ' +
  'BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE ' +
  'EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM ' +
  'HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC ' +
  'LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA ' +
  'NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW ' +
  'SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO ' +
  'TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'
).split(' ')

export interface CountryOption { code: string; name: string }

/** Every country, named and sorted in `locale`. */
export function countryOptions(locale: string): CountryOption[] {
  const names = new Intl.DisplayNames([locale], { type: 'region' })
  const collator = new Intl.Collator(locale)
  return COUNTRY_CODES.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) => collator.compare(a.name, b.name))
}

// The time zone says where someone is far better than their language does ("en-US" is the default everywhere).
const ZONES: Record<string, string> = {
  'Africa/Lagos': 'NG', 'Africa/Accra': 'GH', 'Africa/Nairobi': 'KE', 'Africa/Johannesburg': 'ZA', 'Africa/Kampala': 'UG', 'Africa/Dar_es_Salaam': 'TZ',
  'Africa/Kigali': 'RW', 'Africa/Abidjan': 'CI', 'Africa/Dakar': 'SN', 'Africa/Douala': 'CM', 'Africa/Cairo': 'EG', 'Africa/Casablanca': 'MA',
  'Europe/London': 'GB', 'Europe/Paris': 'FR', 'Europe/Berlin': 'DE', 'Europe/Madrid': 'ES', 'Europe/Dublin': 'IE', 'Europe/Amsterdam': 'NL',
  'Europe/Brussels': 'BE', 'Europe/Zurich': 'CH', 'Europe/Vienna': 'AT', 'Europe/Rome': 'IT', 'Europe/Lisbon': 'PT',
  'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Mexico_City': 'MX', 'America/Bogota': 'CO', 'America/Argentina/Buenos_Aires': 'AR',
  'Asia/Dubai': 'AE', 'Asia/Kolkata': 'IN',
}
/**
 * The time zone of countries that have one (or where nearly everyone lives in one): picking the country
 * of an event sets its time zone. Countries with several (US, CA, AU, BR, MX…) are left out on purpose.
 */
const COUNTRY_ZONE: Record<string, string> = {
  NG: 'Africa/Lagos', GH: 'Africa/Accra', KE: 'Africa/Nairobi', ZA: 'Africa/Johannesburg', UG: 'Africa/Kampala', TZ: 'Africa/Dar_es_Salaam', RW: 'Africa/Kigali',
  CI: 'Africa/Abidjan', SN: 'Africa/Dakar', CM: 'Africa/Douala', EG: 'Africa/Cairo', MA: 'Africa/Casablanca', ET: 'Africa/Addis_Ababa', ZM: 'Africa/Lusaka',
  ZW: 'Africa/Harare', BW: 'Africa/Gaborone', NA: 'Africa/Windhoek', BJ: 'Africa/Porto-Novo', TG: 'Africa/Lome', SL: 'Africa/Freetown', LR: 'Africa/Monrovia', GM: 'Africa/Banjul',
  GB: 'Europe/London', IE: 'Europe/Dublin', FR: 'Europe/Paris', DE: 'Europe/Berlin', ES: 'Europe/Madrid', PT: 'Europe/Lisbon', NL: 'Europe/Amsterdam', BE: 'Europe/Brussels',
  CH: 'Europe/Zurich', AT: 'Europe/Vienna', IT: 'Europe/Rome', LU: 'Europe/Luxembourg', DK: 'Europe/Copenhagen', SE: 'Europe/Stockholm', NO: 'Europe/Oslo', FI: 'Europe/Helsinki',
  PL: 'Europe/Warsaw', CZ: 'Europe/Prague', GR: 'Europe/Athens', MY: 'Asia/Kuala_Lumpur', SG: 'Asia/Singapore', AE: 'Asia/Dubai', IN: 'Asia/Kolkata', JP: 'Asia/Tokyo',
  PH: 'Asia/Manila', TH: 'Asia/Bangkok', VN: 'Asia/Ho_Chi_Minh', CO: 'America/Bogota', PE: 'America/Lima', JM: 'America/Jamaica', TT: 'America/Port_of_Spain',
}
/** The time zone an event in `country` is almost certainly in, or '' when the country has several. */
export const zoneOfCountry = (country: string) => COUNTRY_ZONE[country.toUpperCase()] ?? ''

/** A best guess at the visitor's country, or '' when there is nothing to go on. Always confirmed by the user. */
export function guessCountry(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (ZONES[zone]) return ZONES[zone]
    if (zone.startsWith('America/') && /^(New_York|Chicago|Denver|Los_Angeles|Phoenix|Detroit|Anchorage)$/.test(zone.slice(8))) return 'US'
    const region = new Intl.Locale(navigator.language).region
    return region && region !== 'US' && COUNTRY_CODES.includes(region) ? region : ''
  } catch { return '' }
}
