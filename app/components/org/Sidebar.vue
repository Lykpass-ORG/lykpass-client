<script setup lang="ts">
import { ChevronDown, ExternalLink, PanelLeft, X } from 'lucide-vue-next'
const props = withDefaults(defineProps<{ sections?: NavSection[]; help?: OrgLink; chip?: string; role?: string }>(), { chip: '' })
const drawer = useState('org-drawer', () => false)
const secs = computed(() => (props.sections ?? orgSections).map((s) => ({ ...s, links: s.links.filter((l) => !props.role || roleAllows(l, props.role)) })).filter((s) => s.links.length))
const helpLink = computed(() => props.help ?? orgHelp)
const route = useRoute()
const minimized = ref(false)
const collapsed = ref<string[]>([])
onMounted(() => {
  try { minimized.value = localStorage.getItem('org:sidebar-min') === '1'; collapsed.value = JSON.parse(localStorage.getItem('org:sidebar-sections') ?? '[]') } catch { /* private mode */ }
})
const toggleMin = () => { minimized.value = !minimized.value; tip.value = null; try { localStorage.setItem('org:sidebar-min', minimized.value ? '1' : '0') } catch { /* private mode */ } }
const toggleSection = (t: string) => {
  collapsed.value = collapsed.value.includes(t) ? collapsed.value.filter((x) => x !== t) : [...collapsed.value, t]
  try { localStorage.setItem('org:sidebar-sections', JSON.stringify(collapsed.value)) } catch { /* private mode */ }
}
watch(() => route.fullPath, () => (drawer.value = false))
onMounted(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') drawer.value = false }; document.addEventListener('keydown', k); onBeforeUnmount(() => document.removeEventListener('keydown', k)) })

// One shared tooltip for the icon rail (a portal, so the scrolling nav can't clip it).
const tip = ref<{ text: string; y: number } | null>(null)
const showTip = (e: MouseEvent | FocusEvent, text: string) => {
  if (!minimized.value || !window.matchMedia('(min-width: 1024px)').matches) return
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  tip.value = { text, y: r.top + r.height / 2 }
}
</script>

<template>
  <div>
    <div class="fixed inset-0 z-30 bg-night/35 backdrop-blur-[2px] transition-opacity duration-300 lg:hidden" :class="drawer ? 'opacity-100' : 'pointer-events-none opacity-0'" aria-hidden="true" @click="drawer = false" />
    <aside class="fixed inset-y-0 left-0 z-40 flex h-dvh w-[264px] shrink-0 flex-col border-r border-sep bg-sidebar transition-[transform,width,box-shadow] duration-300 ease-expo lg:static lg:translate-x-0 lg:shadow-none"
      :class="[drawer ? 'translate-x-0 shadow-lift' : '-translate-x-full', minimized ? 'lg:w-[72px]' : '']" aria-label="Organizer navigation" :data-minimized="minimized || undefined">
      <div class="flex h-14 shrink-0 items-center justify-between px-3.5">
        <NuxtLink to="/" class="flex min-w-0 items-center overflow-hidden rounded-lg" aria-label="Lykpass attendee site">
          <span v-if="minimized" class="hidden lg:block"><svg viewBox="0 0 32 32" class="h-7 w-7" aria-hidden="true"><path d="M6 5h20a3 3 0 0 1 3 3v4.2a3.8 3.8 0 0 0 0 7.6V24a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-4.2a3.8 3.8 0 0 0 0-7.6V8a3 3 0 0 1 3-3Z" fill="#ff5709" /><path d="m13.2 10.4 1.25 3.35 3.35 1.25-3.35 1.25-1.25 3.35-1.25-3.35L8.6 15l3.35-1.25 1.25-3.35Z" fill="#0e2622" /></svg></span>
          <span class="flex items-center gap-2" :class="minimized ? 'lg:hidden' : ''"><BrandLogo /><span v-if="chip" class="rounded-full bg-night px-2 py-0.5 text-[0.65rem] font-semibold text-white">{{ chip }}</span></span>
        </NuxtLink>
        <button type="button" class="hidden h-8 w-8 shrink-0 place-items-center rounded-lg text-mute transition-colors hover:bg-tint hover:text-ink lg:grid" :class="minimized ? 'lg:absolute lg:right-[-14px] lg:top-4 lg:z-10 lg:h-7 lg:w-7 lg:rounded-full lg:bg-surface lg:shadow-soft lg:ring-1 lg:ring-sep' : ''" :aria-label="minimized ? 'Expand sidebar' : 'Collapse sidebar'" :aria-expanded="!minimized" @click="toggleMin"><PanelLeft class="h-[1.05rem] w-[1.05rem]" aria-hidden /></button>
        <button type="button" class="grid h-8 w-8 place-items-center rounded-lg text-mute hover:bg-tint lg:hidden" aria-label="Close menu" @click="drawer = false"><X class="h-5 w-5" aria-hidden /></button>
      </div>

      <nav class="min-h-0 flex-1 overflow-y-auto px-2.5 pb-3 pt-1" aria-label="Sections">
        <section v-for="(s, i) in secs" :key="s.title" :class="i ? (minimized ? 'mt-2 border-t border-sep pt-2' : 'mt-3.5') : ''">
          <button type="button" class="group flex h-[26px] w-full items-center justify-between rounded-md pl-3.5 pr-2 text-xs font-semibold text-mute transition-all" :class="minimized ? 'lg:pointer-events-none lg:h-0 lg:overflow-hidden lg:opacity-0' : ''" :aria-expanded="!collapsed.includes(s.title)" @click="toggleSection(s.title)">
            {{ s.title }}<ChevronDown class="h-3.5 w-3.5 opacity-0 transition-[opacity,transform] duration-200 group-hover:opacity-100 group-focus-visible:opacity-100" :class="collapsed.includes(s.title) ? '-rotate-90 opacity-100' : ''" aria-hidden />
          </button>
          <div class="grid transition-[grid-template-rows,opacity] duration-300 ease-expo" :class="collapsed.includes(s.title) && !minimized ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr]'">
            <ul class="min-h-0 overflow-hidden">
              <li v-for="l in s.links" :key="l.href">
                <NuxtLink :to="l.href" class="relative mb-px flex h-[34px] items-center gap-[11px] whitespace-nowrap rounded-lg pl-3.5 pr-2.5 text-[0.9rem] tracking-tight transition-[background-color,transform] duration-150 active:scale-[0.98]"
                  :class="orgLinkActive(l, route.path) ? 'bg-brand font-medium text-on-brand' : 'hover:bg-tint'" :aria-current="orgLinkActive(l, route.path) ? 'page' : undefined" :aria-label="minimized ? l.name : undefined"
                  @mouseenter="showTip($event, l.name)" @mouseleave="tip = null" @focus="showTip($event, l.name)" @blur="tip = null">
                  <component :is="l.icon" class="h-[1.15rem] w-[1.15rem] shrink-0" :class="orgLinkActive(l, route.path) ? '' : 'text-brand-ink'" :stroke-width="1.8" aria-hidden />
                  <span class="overflow-hidden text-ellipsis transition-opacity duration-200" :class="minimized ? 'lg:opacity-0' : ''">{{ l.name }}</span>
                </NuxtLink>
              </li>
            </ul>
          </div>
        </section>
      </nav>

      <div class="shrink-0 space-y-px border-t border-sep p-2.5 text-[0.9rem]">
        <NuxtLink :to="helpLink.href" class="flex h-[34px] items-center gap-[11px] whitespace-nowrap rounded-lg pl-3.5 pr-2.5 hover:bg-tint" :aria-label="minimized ? helpLink.name : undefined" @mouseenter="showTip($event, helpLink.name)" @mouseleave="tip = null"><component :is="helpLink.icon" class="h-[1.15rem] w-[1.15rem] shrink-0 text-brand-ink" :stroke-width="1.8" aria-hidden /><span :class="minimized ? 'lg:opacity-0' : ''" class="transition-opacity duration-200">{{ helpLink.name }}</span></NuxtLink>
        <NuxtLink to="/" class="flex h-[34px] items-center gap-[11px] whitespace-nowrap rounded-lg pl-3.5 pr-2.5 hover:bg-tint" :aria-label="minimized ? 'View attendee site' : undefined" @mouseenter="showTip($event, 'View attendee site')" @mouseleave="tip = null"><ExternalLink class="h-[1.15rem] w-[1.15rem] shrink-0 text-brand-ink" :stroke-width="1.8" aria-hidden /><span :class="minimized ? 'lg:opacity-0' : ''" class="transition-opacity duration-200">View attendee site</span></NuxtLink>
      </div>
    </aside>
    <Teleport to="body"><Transition name="tip"><span v-if="tip" class="pointer-events-none fixed z-[95] -translate-y-1/2 rounded-lg bg-night px-2.5 py-1.5 text-xs font-medium text-white shadow-lift" :style="{ left: '80px', top: tip.y + 'px' }" role="tooltip">{{ tip.text }}</span></Transition></Teleport>
  </div>
</template>
