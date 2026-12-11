<script setup lang="ts">
import { FileQuestion, WifiOff } from 'lucide-vue-next'
// A document that doesn't exist (404), or the API being out of reach (with a retry).
defineProps<{ failed?: boolean }>()
const emit = defineEmits<{ retry: [] }>()
const { t } = useI18n()
const localePath = useLocalePath()
</script>

<template>
  <div class="mx-auto max-w-xl px-5 py-24 text-center sm:px-8">
    <component :is="failed ? WifiOff : FileQuestion" class="mx-auto h-10 w-10 text-mute" :stroke-width="1.25" aria-hidden />
    <h1 class="mt-5 font-display text-4xl font-semibold">{{ failed ? t('legal.failed.title') : t('legal.notFound.title') }}</h1>
    <p class="mt-3 text-mute">{{ failed ? t('legal.failed.body') : t('legal.notFound.body') }}</p>
    <div class="mt-8 flex flex-wrap justify-center gap-3">
      <UiAppButton v-if="failed" @click="emit('retry')">{{ t('legal.failed.retry') }}</UiAppButton>
      <UiAppButton :variant="failed ? 'outline' : 'brand'" :to="localePath('/legal')">{{ t('legal.notFound.back') }}</UiAppButton>
    </div>
  </div>
</template>
