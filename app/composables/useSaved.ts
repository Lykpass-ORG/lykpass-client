/** Events a person has saved. They feed "Picked for you" and organizers' "saved this event" audiences. */
export const useSaved = () => useState<string[]>('saved', () => [])
export function useToggleSaved() {
  const saved = useSaved()
  return (slug: string) => { saved.value = saved.value.includes(slug) ? saved.value.filter((s) => s !== slug) : [...saved.value, slug] }
}
