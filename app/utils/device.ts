/** A readable name for a signed-in device, from its user agent. Deliberately coarse: browser and system only. */
export interface DeviceInfo { browser: string; os: string; mobile: boolean }
const has = (s: string, ...needles: string[]) => needles.some((n) => s.includes(n))
export function describeDevice(ua: string | null | undefined): DeviceInfo {
  const s = ua ?? ''
  const browser = has(s, 'Edg/') ? 'Edge' : has(s, 'OPR/', 'Opera') ? 'Opera' : has(s, 'SamsungBrowser') ? 'Samsung Internet' : has(s, 'Firefox/', 'FxiOS') ? 'Firefox'
    : has(s, 'Chrome/', 'CriOS') ? 'Chrome' : has(s, 'Safari/') ? 'Safari' : ''
  const os = has(s, 'iPhone', 'iPod') ? 'iPhone' : has(s, 'iPad') ? 'iPad' : has(s, 'Android') ? 'Android' : has(s, 'Windows') ? 'Windows'
    : has(s, 'Mac OS X', 'Macintosh') ? 'macOS' : has(s, 'CrOS') ? 'ChromeOS' : has(s, 'Linux') ? 'Linux' : ''
  return { browser, os, mobile: has(s, 'iPhone', 'iPod', 'Mobile') }
}
