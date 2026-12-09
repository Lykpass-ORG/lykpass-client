<script setup lang="ts">
import { Pencil } from 'lucide-vue-next'
// The signed-in person's avatar with a way to change it. Everyone starts with a random one of ours.
const { t } = useI18n()
const auth = useAuth()
const toast = useToast()
const user = computed(() => auth.state.value.user)
const picking = ref(false)
const busy = ref(false)
const save = async (key: string) => {
  busy.value = true
  try { await auth.updateUser({ avatar: key }); picking.value = false; toast.push(t('settings.avatar.saved')) }
  catch (e) { toast.push(isApiError(e) && e.message ? e.message : t('auth.err.network'), { tone: 'bad' }) }
  finally { busy.value = false }
}
</script>

<template>
  <div class="flex items-center gap-4 rounded-card bg-surface ring-1 ring-sep p-4">
    <button type="button" class="group relative shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-grp" aria-haspopup="dialog" :aria-label="t('settings.avatar.change')" @click="picking = true">
      <UiAvatar :avatar="user?.avatar" :name="user?.full_name || user?.email" class="h-16 w-16 text-2xl sm:h-[4.5rem] sm:w-[4.5rem]" />
      <span class="absolute -bottom-0.5 -right-0.5 grid h-7 w-7 place-items-center rounded-full bg-surface text-ink shadow-soft ring-1 ring-sep transition-colors group-hover:bg-night group-hover:text-white"><Pencil class="h-3.5 w-3.5" aria-hidden /></span>
    </button>
    <div class="min-w-0 flex-1">
      <p class="font-semibold">{{ t('settings.avatar.title') }}</p>
      <p class="text-sm text-mute">{{ t('settings.avatar.sub') }}</p>
    </div>
    <UiAppButton variant="soft" class="max-sm:hidden" aria-haspopup="dialog" @click="picking = true">{{ t('settings.avatar.change') }}</UiAppButton>
    <SettingsAvatarPicker v-model:open="picking" :current="user?.avatar" :name="user?.full_name || user?.email" :busy="busy" @save="save" />
  </div>
</template>
