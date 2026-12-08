<script setup lang="ts">
import { ChevronDown, Sparkles } from 'lucide-vue-next'
/** A suggestion block the user can hide. The choice is remembered per `id` on this device. */
const props = withDefaults(defineProps<{ id: string; title: string; hint?: string; defaultOpen?: boolean; ai?: boolean }>(), { defaultOpen: true })
const open = useState<boolean>(`collapse:${props.id}`, () => props.defaultOpen)
onMounted(() => { try { const v = localStorage.getItem(`lyk-collapse:${props.id}`); if (v !== null) open.value = v === '1' } catch { /* private mode */ } })
watch(open, (v) => { try { localStorage.setItem(`lyk-collapse:${props.id}`, v ? '1' : '0') } catch { /* private mode */ } })
const bodyId = `c-${props.id}`
const { t } = useI18n()
</script>

<template>
  <section class="rounded-[18px] bg-tint/70 ring-1 ring-line">
    <button type="button" class="flex w-full items-center justify-between gap-3 rounded-[18px] px-4 py-3 text-left" :aria-expanded="open" :aria-controls="bodyId" @click="open = !open">
      <span class="flex min-w-0 items-center gap-2 text-sm font-semibold"><Sparkles v-if="ai" class="h-4 w-4 shrink-0 text-brand-ink" aria-hidden />{{ title }}<span v-if="hint && !open" class="truncate font-normal text-mute">· {{ hint }}</span></span>
      <span class="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-mute">{{ open ? t('ui.collapse.hide') : t('ui.collapse.show') }}<ChevronDown class="h-4 w-4 transition-transform duration-300" :class="open ? 'rotate-180' : ''" aria-hidden /></span>
    </button>
    <div :id="bodyId" class="grid transition-[grid-template-rows] duration-300 ease-expo" :class="open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'">
      <div class="overflow-hidden" :inert="!open"><div class="px-4 pb-4"><slot /></div></div>
    </div>
  </section>
</template>
