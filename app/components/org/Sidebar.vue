<script setup lang="ts">
import { ChevronDown, ExternalLink, PanelLeftClose, PanelLeftOpen, X, Ticket } from 'lucide-vue-next'
const props = withDefaults(defineProps<{ sections?: NavSection[]; help?: OrgLink; chip?: string; role?: string }>(), { chip: '' })
const { t } = useI18n()
const orgPath = useOrgPath()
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
const toggleSection = (k: string) => {
  collapsed.value = collapsed.value.includes(k) ? collapsed.value.filter((x) => x !== k) : [...collapsed.value, k]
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
    <aside class="fixed inset-y-0 left-0 z-40 pl-[env(safe-area-inset-left)] flex h-dvh w-[264px] shrink-0 flex-col border-r border-sep bg-sidebar transition-[transform,width,box-shadow] duration-300 ease-expo lg:static lg:translate-x-0 lg:shadow-none"
      :class="[drawer ? 'translate-x-0 shadow-lift' : '-translate-x-full', minimized ? 'lg:w-[72px]' : '']" :aria-label="t('org.sidebar.label')" :data-minimized="minimized || undefined">
      <!-- Collapsed, the logo and the toggle stack inside the rail, so the toggle is never cut off by its edge. -->
      <div class="flex h-14 shrink-0 items-center justify-between px-3.5" :class="minimized ? 'lg:h-auto lg:flex-col lg:justify-start lg:gap-2 lg:px-0 lg:pb-2 lg:pt-3.5' : ''">
        <NuxtLink :to="orgPath('/')" class="flex min-w-0 items-center overflow-hidden rounded-lg" :aria-label="t('org.sidebar.siteHome')">
          <span v-if="minimized" class="hidden lg:block"><img src="/icon.svg" alt="" class="h-7 w-7 rounded-md"></span>
          <span class="flex items-center gap-2" :class="minimized ? 'lg:hidden' : ''"><BrandLogo /><span v-if="chip" class="rounded-tag bg-tint px-1.5 py-0.5 text-[0.7rem] font-medium text-ink-2">{{ chip }}</span></span>
        </NuxtLink>
        <button type="button" class="hidden h-8 w-8 shrink-0 place-items-center rounded-lg text-mute transition-colors hover:bg-tint hover:text-ink lg:grid" :class="minimized ? 'lg:h-10 lg:w-10' : ''" :aria-label="minimized ? t('org.sidebar.expand') : t('org.sidebar.collapse')" :aria-expanded="!minimized" @mouseenter="showTip($event, t('org.sidebar.expand'))" @mouseleave="tip = null" @focus="showTip($event, t('org.sidebar.expand'))" @blur="tip = null" @click="toggleMin"><component :is="minimized ? PanelLeftOpen : PanelLeftClose" class="h-[1.15rem] w-[1.15rem]" aria-hidden /></button>
        <button type="button" class="-mr-1 grid h-10 w-10 place-items-center rounded-lg text-mute hover:bg-tint active:bg-tint lg:hidden" :aria-label="t('org.sidebar.closeMenu')" @click="drawer = false"><X class="h-5 w-5" aria-hidden /></button>
      </div>

      <nav class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 pb-3 pt-1" :aria-label="t('org.sidebar.sections')">
        <section v-for="(s, i) in secs" :key="s.title" :class="i ? (minimized ? 'mt-2 border-t border-sep pt-2' : 'mt-6') : ''">
          <button type="button" class="group mb-1 flex h-6 w-full items-center max-lg:h-9 justify-between rounded-md pl-3.5 pr-2 text-xs font-medium text-mute transition-[color,background-color,border-color,opacity,transform]" :class="minimized ? 'lg:pointer-events-none lg:h-0 lg:overflow-hidden lg:opacity-0' : ''" :aria-expanded="!collapsed.includes(s.title)" @click="toggleSection(s.title)">
            {{ t(s.title) }}<ChevronDown class="h-3.5 w-3.5 opacity-0 transition-[opacity,transform] duration-200 group-hover:opacity-100 group-focus-visible:opacity-100" :class="collapsed.includes(s.title) ? '-rotate-90 opacity-100' : ''" aria-hidden />
          </button>
          <div class="grid transition-[grid-template-rows,opacity] duration-300 ease-expo" :class="collapsed.includes(s.title) && !minimized ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr]'">
            <ul class="min-h-0 overflow-hidden">
              <li v-for="l in s.links" :key="l.href">
                <NuxtLink :to="orgPath(l.href)" class="relative mb-0.5 flex h-9 items-center gap-2.5 whitespace-nowrap rounded-lg pl-3.5 pr-2.5 text-[0.9rem] max-lg:h-11 max-lg:text-[0.95rem] transition-[background-color,transform] duration-150 active:scale-[0.98]"
                  :class="orgLinkActive(l, route.path) ? 'bg-tint font-medium text-ink shadow-[inset_2px_0_0_var(--brand)]' : 'text-ink-2 hover:bg-tint'" :aria-current="orgLinkActive(l, route.path) ? 'page' : undefined" :aria-label="minimized ? t(l.name) : undefined"
                  @mouseenter="showTip($event, t(l.name))" @mouseleave="tip = null" @focus="showTip($event, t(l.name))" @blur="tip = null">
                  <component :is="l.icon" class="h-[1.15rem] w-[1.15rem] shrink-0" :class="orgLinkActive(l, route.path) ? 'text-ink' : 'text-mute'" :stroke-width="1.5" aria-hidden />
                  <span class="overflow-hidden text-ellipsis transition-opacity duration-200" :class="minimized ? 'lg:opacity-0' : ''">{{ t(l.name) }}</span>
                </NuxtLink>
              </li>
            </ul>
          </div>
        </section>
      </nav>

      <div class="shrink-0 space-y-px border-t border-sep p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] text-[0.9rem]">
        <NuxtLink :to="orgPath(helpLink.href)" class="flex h-9 items-center max-lg:h-11 active:bg-tint gap-2.5 whitespace-nowrap rounded-lg pl-3.5 pr-2.5 text-ink-2 hover:bg-tint" :aria-label="minimized ? t(helpLink.name) : undefined" @mouseenter="showTip($event, t(helpLink.name))" @mouseleave="tip = null"><component :is="helpLink.icon" class="h-[1.15rem] w-[1.15rem] shrink-0 text-mute" :stroke-width="1.5" aria-hidden /><span :class="minimized ? 'lg:opacity-0' : ''" class="transition-opacity duration-200">{{ t(helpLink.name) }}</span></NuxtLink>
        <NuxtLink :to="orgPath('/account')" class="flex h-9 items-center max-lg:h-11 active:bg-tint gap-2.5 whitespace-nowrap rounded-lg pl-3.5 pr-2.5 text-ink-2 hover:bg-tint" :aria-label="minimized ? t('me.org.buyerSide') : undefined" @mouseenter="showTip($event, t('me.org.buyerSide'))" @mouseleave="tip = null"><Ticket class="h-[1.15rem] w-[1.15rem] shrink-0 text-mute" :stroke-width="1.5" aria-hidden /><span :class="minimized ? 'lg:opacity-0' : ''" class="transition-opacity duration-200">{{ t('me.org.buyerSide') }}</span></NuxtLink>
        <NuxtLink :to="orgPath('/')" class="flex h-9 items-center max-lg:h-11 active:bg-tint gap-2.5 whitespace-nowrap rounded-lg pl-3.5 pr-2.5 text-ink-2 hover:bg-tint" :aria-label="minimized ? t('org.nav.viewSite') : undefined" @mouseenter="showTip($event, t('org.nav.viewSite'))" @mouseleave="tip = null"><ExternalLink class="h-[1.15rem] w-[1.15rem] shrink-0 text-mute" :stroke-width="1.5" aria-hidden /><span :class="minimized ? 'lg:opacity-0' : ''" class="transition-opacity duration-200">{{ t('org.nav.viewSite') }}</span></NuxtLink>
      </div>
    </aside>
    <Teleport to="body"><Transition name="tip"><span v-if="tip" class="pointer-events-none fixed z-[95] -translate-y-1/2 rounded-lg bg-night px-2.5 py-1.5 text-xs font-medium text-white shadow-lift" :style="{ left: '80px', top: tip.y + 'px' }" role="tooltip">{{ tip.text }}</span></Transition></Teleport>
  </div>
</template>
