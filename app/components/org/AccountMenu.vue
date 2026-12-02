<script setup lang="ts">
import { ExternalLink, LifeBuoy, LogOut, Settings } from 'lucide-vue-next'
const props = withDefaults(defineProps<{ name?: string; sub?: string; initial?: string; roles?: boolean }>(), { name: 'Blue Hour Collective', sub: 'Sample organizer account', initial: 'B' })
const org = useOrganizer()
const roleList = ['owner', 'manager', 'door'] as const
const { open, trigger, panel, sheet, style, toggle, close } = usePopover({ minWidth: 260, estHeight: 260 })
const go = (to: string) => { close(); navigateTo(to) }
</script>

<template>
  <div>
    <button ref="trigger" type="button" class="grid h-9 w-9 place-items-center rounded-full bg-brand font-display text-sm font-extrabold text-on-brand ring-2 ring-transparent transition-shadow hover:ring-brand/30" aria-label="Account menu" aria-haspopup="menu" :aria-expanded="open" @click="toggle">{{ initial }}</button>
    <Teleport to="body">
      <Transition name="pop">
        <div v-if="open" class="fixed inset-0 z-[90] sm:pointer-events-none">
          <div v-if="sheet" class="absolute inset-0 bg-night/40" aria-hidden="true" @click="close()" />
          <div ref="panel" role="menu" aria-label="Account" class="pop-panel pointer-events-auto border border-sep bg-surface/95 p-1.5 shadow-lift backdrop-blur-2xl" :class="sheet ? 'absolute inset-x-0 bottom-0 rounded-t-[28px] pb-6' : 'rounded-[18px]'" :style="sheet ? undefined : style">
            <div class="flex items-center gap-3 px-3 pb-3 pt-2.5"><span class="grid h-10 w-10 place-items-center rounded-full bg-brand font-display font-extrabold text-on-brand">{{ initial }}</span><span class="min-w-0"><span class="block truncate text-sm font-semibold">{{ name }}</span><span class="block text-xs text-mute">{{ sub }}</span></span></div>
            <div v-if="roles" class="border-t border-sep px-3 py-2.5"><p class="text-xs font-semibold text-mute">Preview as (prototype)</p><div class="mt-1.5 flex rounded-full bg-tint p-0.5" role="radiogroup" aria-label="Preview role"><button v-for="r in roleList" :key="r" type="button" role="radio" :aria-checked="org.role === r" class="flex-1 rounded-full px-2 py-1.5 text-xs font-semibold capitalize transition-all" :class="org.role === r ? 'bg-night text-white' : 'text-mute hover:text-ink'" @click="org.role = r">{{ r === 'door' ? 'Door' : r }}</button></div></div>
            <div class="border-t border-sep pt-1.5">
              <button type="button" role="menuitem" class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-tint" @click="go('/organizer/settings')"><Settings class="h-4 w-4 text-mute" aria-hidden /> Profile and settings</button>
              <button type="button" role="menuitem" class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-tint" @click="go('/')"><ExternalLink class="h-4 w-4 text-mute" aria-hidden /> View attendee site</button>
              <button type="button" role="menuitem" class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-tint" @click="go('/support')"><LifeBuoy class="h-4 w-4 text-mute" aria-hidden /> Help and support</button>
              <button type="button" role="menuitem" class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-bad hover:bg-bad-tint" @click="go('/')"><LogOut class="h-4 w-4" aria-hidden /> Sign out</button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
