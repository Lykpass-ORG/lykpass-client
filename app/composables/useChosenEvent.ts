import type { Ref } from 'vue'
import type { LykEvent } from '~/types'

/**
 * The event an organizer page is about, picked with <OrgEventPicker>. It is kept in the address
 * (`?event=<slug>`), so a reload or a shared link opens the same one. With none named, it is the
 * event on now or next (what an organizer most likely came for), else the one that ended last.
 * The list is read from the API after the page opens: a slug in the address waits for it.
 */
export function useChosenEvent(list: Ref<LykEvent[]>) {
  const route = useRoute()
  const router = useRouter()
  const likely = (all: LykEvent[]) => {
    const coming = all.filter((e) => !isOver(e)).sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    return coming[0] ?? [...all].sort((a, b) => b.startsAt.localeCompare(a.startsAt))[0]
  }
  const slug = ref(String(route.query.event ?? ''))
  // First, so the address names the event shown from the start, also when it was picked for them.
  watch(slug, (s) => { if (s && route.query.event !== s) void router.replace({ query: { ...route.query, event: s } }) })
  watch(list, (now) => {
    if (now.length && !now.some((e) => e.slug === slug.value)) slug.value = likely(now)?.slug ?? ''
  }, { immediate: true })
  const ev = computed(() => list.value.find((e) => e.slug === slug.value))
  return { slug, ev }
}
