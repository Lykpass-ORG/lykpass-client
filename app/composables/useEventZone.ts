import type { EventForm } from '~/utils/eventForm'

/** Where an event was, and its zone, when it was last saved. */
type SavedPlace = Pick<EventForm, 'country' | 'format' | 'timezone'>

/**
 * Keeps an event form's time zone that of the place it is held in, as the API requires
 * (lykpass-api: app/core/timezones.py). A country with one time (Nigeria, Germany) settles it. In one with
 * several (the US, Spain) the venue picked from the suggestions does, because Google knows its zone; for a
 * venue typed by hand the organizer picks one of the country's. An online event starts on its country's
 * time and can be moved to any. The clock times typed stay as they are: 19:00 is 19:00 at the venue.
 *
 * `auto` is the zone last taken from the country: while it is still the one in the form, the country may set
 * it again.
 */
export function useEventZone(f: EventForm, saved: () => SavedPlace | null = () => null) {
  const { countries } = useCountries()
  const zones = computed(() => countries.value?.find((c) => c.code === f.country)?.timezones ?? [])
  const auto = ref(f.timezone)
  const has = (zone: string) => !!zone && zones.value.some((z) => sameClock(z, zone))
  const set = (zone: string) => {
    if (!isTimeZone(zone)) return
    f.timezone = zone
    auto.value = zone
  }
  watch([() => f.country, () => f.format, () => f.placeZone, zones], () => {
    const [usual] = zones.value
    if (!usual) return
    const was = saved()
    // An event that exists keeps its zone until it moves.
    if (was && !f.placeZone && was.country === f.country && was.format === f.format) {
      if (f.timezone !== was.timezone && !has(f.timezone)) set(was.timezone)
      return
    }
    const mine = browserTimeZone()
    const likely = zones.value.length > 1 && has(mine) ? mine : usual
    if (f.format === 'online') { if (!was && f.timezone === auto.value) set(likely) }
    else if (zones.value.length === 1) set(usual)
    else if (has(f.placeZone)) { set(f.placeZone); auto.value = '' } // stays when the address is then edited by hand
    else if (!has(f.timezone) || f.timezone === auto.value) set(likely)
  }, { immediate: true })
  return { auto, zones }
}
