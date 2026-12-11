<script setup lang="ts">
import { Check, Link as LinkIcon, ScanText, ShoppingBag } from 'lucide-vue-next'

/** Nobody has subscribed yet: how people do, and the link to share. Addresses can't be typed in: each person has to agree. */
const { t } = useI18n()
const toast = useToast()
const orgId = useCurrentOrganizerId()
const localePath = useLocalePath()
const link = computed(() => `${window.location.origin}${localePath(`/organizers/${orgId.value}`)}#news`)
const copied = ref(false)
const copy = async () => {
  try { await navigator.clipboard.writeText(link.value); copied.value = true; setTimeout(() => { copied.value = false }, 2500) } catch { toast.push(t('event.share.copyFailed'), { tone: 'bad' }) }
}
</script>

<template>
  <div class="rounded-card bg-surface p-5 ring-1 ring-sep sm:p-6">
    <p class="font-display text-xl font-semibold">{{ t('mkt.grow.title') }}</p>
    <p class="mt-1 text-pretty text-sm text-mute">{{ t('mkt.grow.body') }}</p>
    <ul class="mt-4 space-y-3 text-sm">
      <li class="flex items-start gap-3"><ShoppingBag class="mt-0.5 h-5 w-5 shrink-0 text-brand-ink" :stroke-width="1.5" aria-hidden /><span class="min-w-0">{{ t('mkt.grow.checkout') }}</span></li>
      <li class="flex items-start gap-3"><ScanText class="mt-0.5 h-5 w-5 shrink-0 text-brand-ink" :stroke-width="1.5" aria-hidden /><span class="min-w-0">{{ t('mkt.grow.page') }}</span></li>
    </ul>
    <UiAppButton variant="outline" class="mt-5 max-sm:w-full max-sm:whitespace-normal" @click="copy"><component :is="copied ? Check : LinkIcon" class="h-4 w-4 shrink-0" :class="copied ? 'text-ok' : ''" aria-hidden /> <span aria-live="polite">{{ copied ? t('mkt.grow.copied') : t('mkt.grow.copy') }}</span></UiAppButton>
  </div>
</template>
