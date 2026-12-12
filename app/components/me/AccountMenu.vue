<script setup lang="ts">
import { Activity, Compass, LogOut, MessageCircleQuestionMark, Plus, X } from 'lucide-vue-next'
/*
 * The person's menu on the public site, one for everyone with an account: their own places first (Home,
 * My tickets, Saved, Settings), then the organizers they run or work for, each one press from its dashboard.
 * A popover; on phones a bottom sheet with the language and the theme as well. Below wide screens it is the only
 * menu someone signed in has, so the way to the catalogue is in it too. The organizer dashboard has its
 * own (<OrgAccountMenu>), which leads back here.
 */
const emit = defineEmits<{ signOut: [] }>()
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const auth = useAuth()
const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ minWidth: 300, estHeight: 520, maxHeight: 680 })
const user = computed(() => auth.state.value.user)
const name = computed(() => user.value?.full_name || user.value?.email || '')
const here = computed(() => meLinkAt(stripLocale(route.path)))
const { state, load } = useOverview()
const count = computed(() => state.value.data?.upcoming_count ?? 0)
const { list, unread, start } = useMyOrganizers()
watch(open, (v) => { if (v) void load() })
watch(() => route.fullPath, () => close())

const items = () => [...(panel.value?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])].filter((el) => el.offsetParent !== null)
const onKeys = (e: KeyboardEvent) => {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
  const all = items()
  if (!all.length) return
  e.preventDefault()
  const i = all.indexOf(document.activeElement as HTMLElement)
  all[e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : e.key === 'ArrowDown' ? (i + 1) % all.length : i <= 0 ? all.length - 1 : i - 1]?.focus()
}
// Opened from the keyboard, the arrows should work at once.
const onTrigger = async (e: MouseEvent) => { toggle(); if (open.value && e.detail === 0) { await nextTick(); items()[0]?.focus() } }

// Phones: drag the sheet down by its top to close it.
const drag = ref(0)
let from: { y: number; t: number } | null = null
const dragStart = (e: PointerEvent) => { if (!sheet.value || (e.target as HTMLElement).closest('button')) return; from = { y: e.clientY, t: e.timeStamp }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) }
const dragMove = (e: PointerEvent) => { if (from) drag.value = Math.max(0, e.clientY - from.y) }
const dragEnd = (e: PointerEvent) => {
  if (!from) return
  const fast = drag.value / Math.max(1, e.timeStamp - from.t) > 0.6
  from = null
  if (drag.value > 110 || (fast && drag.value > 30)) close(true)
  else drag.value = 0
}
watch(open, (v) => { if (v) drag.value = 0 })

// The header asks first and signs out: this menu is gone the moment there is no session.
const askSignOut = () => { close(); emit('signOut') }
// One look for both shapes: bigger rows under a thumb.
const item = computed(() => ['flex w-full items-center gap-3 rounded-ctl px-3 text-left transition-colors duration-150 hover:bg-tint focus-visible:bg-tint focus-visible:outline-none active:bg-tint', sheet.value ? 'min-h-12 text-base' : 'min-h-10 text-sm'])
const icon = computed(() => (sheet.value ? 'h-5 w-5 shrink-0' : 'h-[1.15rem] w-[1.15rem] shrink-0'))
</script>

<template>
  <div class="shrink-0">
    <button ref="trigger" type="button" class="relative grid h-11 w-11 place-items-center rounded-full" :aria-label="unread ? `${t('me.menu.open')}. ${t('me.menu.unread', { n: unread }, unread)}` : t('me.menu.open')" aria-haspopup="menu" :aria-expanded="open" @click="onTrigger">
      <UiAvatar :avatar="user?.avatar" :name="name" class="h-9 w-9 text-sm ring-2 ring-transparent transition-shadow md:h-10 md:w-10" :class="open ? '!ring-ink/30' : here === 'settings' ? 'lg:!ring-transparent !ring-ink' : ''" />
      <!-- News for one of their organizers: the bell here is only their own. -->
      <span v-if="unread" class="absolute right-0.5 top-0.5 h-3 w-3 rounded-full bg-brand ring-2 ring-paper" aria-hidden="true" />
    </button>
    <Teleport to="body">
      <Transition name="pop">
        <div v-if="open" class="fixed inset-0 z-[90] sm:pointer-events-none">
          <div v-if="sheet" class="absolute inset-0 bg-night/45" aria-hidden="true" @click="close()" />
          <div ref="panel" role="menu" :aria-label="t('me.menu.open')" class="pop-panel pointer-events-auto flex flex-col overflow-hidden bg-surface text-ink shadow-lift"
            :class="sheet ? 'absolute inset-x-0 bottom-0 max-h-[min(92dvh,48rem)] rounded-t-panel' : 'rounded-card border border-sep'"
            :style="sheet ? (drag ? { transform: `translateY(${drag}px)`, transition: 'none' } : undefined) : style" @keydown="onKeys">
            <div class="shrink-0 select-none" :class="sheet ? 'touch-none' : ''" @pointerdown="dragStart" @pointermove="dragMove" @pointerup="dragEnd" @pointercancel="dragEnd">
              <div v-if="sheet" class="mx-auto mt-2 h-1.5 w-10 rounded-full bg-line" aria-hidden="true" />
              <div class="flex items-center gap-3 px-4 pb-3 pt-3.5">
                <UiAvatar :avatar="user?.avatar" :name="name" :class="sheet ? 'h-11 w-11' : 'h-10 w-10'" />
                <span class="min-w-0 flex-1"><span class="block truncate font-semibold">{{ name }}</span><span v-if="user?.full_name" class="block truncate text-sm text-mute">{{ user.email }}</span></span>
                <button v-if="sheet" type="button" class="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-tint" :aria-label="t('common.close')" @click="close(true)"><X class="h-5 w-5" aria-hidden /></button>
              </div>
            </div>

            <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <div class="border-t border-sep p-1.5">
                <NuxtLink :to="localePath('/events')" role="menuitem" :class="[item, 'xl:hidden']" @click="close()"><Compass :class="[icon, 'text-mute']" :stroke-width="1.75" aria-hidden /><span class="min-w-0 truncate">{{ t('me.home.browse') }}</span></NuxtLink>
                <NuxtLink v-for="l in ME_LINKS" :key="l.id" :to="localePath(l.to)" role="menuitem" :class="[item, here === l.id ? 'bg-tint font-semibold' : '']" :aria-current="here === l.id ? 'page' : undefined" @click="close()">
                  <component :is="l.icon" :class="[icon, 'text-mute']" :stroke-width="1.75" aria-hidden /><span class="min-w-0 flex-1 truncate">{{ t(`me.nav.${l.id}`) }}</span>
                  <span v-if="l.id === 'tickets' && count" class="tabular text-sm font-medium text-mute"><span aria-hidden="true">{{ count }}</span><span class="sr-only">{{ t('me.nav.waiting', { n: count }, count) }}</span></span>
                </NuxtLink>
              </div>
              <div class="border-t border-sep p-1.5" role="group" :aria-label="t('me.org.title')">
                <p class="px-3 pb-1 pt-1.5 text-xs font-semibold text-mute" aria-hidden="true">{{ t('me.org.title') }}</p>
                <NuxtLink v-for="o in list" :key="o.id" :to="o.to" role="menuitem" :class="[item, '!py-1.5']" :aria-label="t('me.org.open', { org: o.name, role: o.role })" @click="close()">
                  <UiOrgMark :src="o.logo" :name="o.name" class="h-8 w-8 rounded-lg text-xs" />
                  <span class="min-w-0 flex-1"><span class="block truncate font-medium">{{ o.name }}</span><span class="block truncate text-xs text-mute">{{ o.role }}</span></span>
                  <span v-if="o.unread" class="min-w-5 shrink-0 rounded-full bg-brand px-1.5 py-px text-center text-[0.7rem] font-semibold tabular-nums leading-[1.125rem] text-on-brand">{{ o.unread }}</span>
                </NuxtLink>
                <NuxtLink v-if="!list.length" :to="start.to" role="menuitem" :class="[item, '!py-1.5']" @click="close()">
                  <Plus :class="[icon, 'text-mute']" :stroke-width="1.75" aria-hidden /><span class="min-w-0"><span class="block">{{ start.label }}</span><span class="block text-xs text-mute">{{ start.hint }}</span></span>
                </NuxtLink>
              </div>
              <div class="flex items-center gap-2 border-t border-sep px-4 py-3 md:hidden" role="group" :aria-label="t('org.workspace.display')"><LanguageSwitcher inline class="min-w-0 flex-1" /><ThemeToggle /></div>
            </div>

            <div class="shrink-0 border-t border-sep p-1.5" :class="sheet ? 'pb-[max(0.75rem,env(safe-area-inset-bottom))]' : ''">
              <NuxtLink v-if="auth.isAdmin.value" :to="localePath('/admin/activity')" role="menuitem" :class="item" @click="close()"><Activity :class="[icon, 'text-mute']" :stroke-width="1.75" aria-hidden /><span class="min-w-0 truncate">{{ t('site.nav.admin') }}</span></NuxtLink>
              <NuxtLink :to="localePath('/support')" role="menuitem" :class="item" @click="close()"><MessageCircleQuestionMark :class="[icon, 'text-mute']" :stroke-width="1.75" aria-hidden /><span class="min-w-0 truncate">{{ t('site.nav.help') }}</span></NuxtLink>
              <button type="button" role="menuitem" :class="[item, 'text-bad hover:!bg-bad-tint focus-visible:!bg-bad-tint']" aria-haspopup="dialog" @click="askSignOut"><LogOut :class="icon" :stroke-width="1.75" aria-hidden /> {{ t('org.account.signOut') }}</button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
