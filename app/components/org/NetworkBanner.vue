<script setup lang="ts">
import { CloudOff, Wifi } from 'lucide-vue-next'
const { t } = useI18n()
const { online, recovered } = useOnline()
</script>

<template>
  <Transition name="pop">
    <div v-if="!online || recovered" class="pop-panel sticky top-0 z-50 flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold" :class="online ? 'bg-ok text-white' : 'bg-night text-white'" role="status" aria-live="polite">
      <component :is="online ? Wifi : CloudOff" class="h-4 w-4" aria-hidden />
      {{ online ? t('org.network.back') : t('org.network.offline') }}
    </div>
  </Transition>
</template>
