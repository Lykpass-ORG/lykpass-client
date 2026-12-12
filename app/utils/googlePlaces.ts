/**
 * Google Places (New) for venue suggestions, loaded only when someone types in a venue box.
 * The key (NUXT_PUBLIC_GOOGLE_MAPS_KEY) is a website key: public by nature, restricted by referrer
 * in the Google Cloud console. Only the parts we call are typed here, so there is no types package.
 */
export interface PlaceResult {
  displayName?: string | null
  formattedAddress?: string | null
  addressComponents?: { longText: string | null; types: string[] }[]
  /** A LatLng: where the place is on the map. */
  location?: { lat(): number; lng(): number } | null
  /** Its time zone: an IANA name ("America/Chicago"). */
  timeZone?: { id?: string | null } | null
  fetchFields(o: { fields: string[] }): Promise<unknown>
}
export interface PlacePrediction {
  placeId: string
  text: { toString(): string }
  mainText?: { toString(): string } | null
  secondaryText?: { toString(): string } | null
  toPlace(): PlaceResult
}
export interface PlacesLib {
  AutocompleteSessionToken: new () => object
  AutocompleteSuggestion: {
    fetchAutocompleteSuggestions(o: { input: string; sessionToken?: object; language?: string; /** Two-letter country codes: only places there are suggested. */ includedRegionCodes?: string[] }): Promise<{ suggestions: { placePrediction: PlacePrediction | null }[] }>
  }
}

/** What picking a suggestion hands back. The pin and `placeId` are empty when Google gave no location, `timeZone` when it named none. */
export interface PickedPlace { venue: string; address: string; city: string; latitude: number | null; longitude: number | null; placeId: string; timeZone: string }

let loading: Promise<PlacesLib> | null = null

/** Loads the Maps script once. Rejects when it can't load or Google refuses the key. */
export function loadPlaces(key: string, language: string): Promise<PlacesLib> {
  if (loading) return loading
  loading = new Promise<PlacesLib>((resolve, reject) => {
    const w = window as unknown as Record<string, any>
    const fail = () => { loading = null; reject(new Error('google-maps-unavailable')) }
    w.gm_authFailure = fail // Google calls this when the key is wrong or not allowed on this site
    w.__lykMapsReady = () => { w.google.maps.importLibrary('places').then(resolve, fail) }
    const s = document.createElement('script')
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&language=${encodeURIComponent(language)}&callback=__lykMapsReady`
    s.async = true
    s.onerror = fail
    document.head.append(s)
  })
  return loading
}
