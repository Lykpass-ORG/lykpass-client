<script setup lang="ts">
import { CheckCircle2, Info, Wand2 } from 'lucide-vue-next'
definePageMeta({ layout: 'organizer' })
useHead({ title: 'Marketing · Lykpass' })
const list = useOrgEvents()
const slug = ref(list.value[0]?.slug ?? '')
const ev = computed(() => list.value.find((e) => e.slug === slug.value))
const eventOptions = computed(() => list.value.map((e) => ({ value: e.slug, label: e.title, hint: `${fmtDate(e.startsAt)} · ${e.city}` })))
watch(slug, () => (draft.value = null))
const over = computed(() => !!ev.value && (['ended', 'cancelled'].includes(ev.value.status) || new Date(ev.value.endsAt) < new Date()))
const thinking = ref(false)
const draft = ref<{ subjects: string[]; subject: string; body: string; segments: { id: string; label: string; on: boolean }[] } | null>(null)
const confirm = ref(false)
const sent = ref(false)
const gen = () => {
  const e = ev.value
  if (!e) return
  thinking.value = true; sent.value = false
  setTimeout(() => {
    const date = fmtDate(e.startsAt, { weekday: 'long', day: 'numeric', month: 'long' })
    const from = priceFrom(e.tiers)
    const grp = e.tiers.find((t) => t.groupSize > 1)
    const subjects = [`${e.title}: ${date} in ${e.city}`, from !== null ? `Tickets from ${naira(from)}: ${e.title}` : `${e.title} is almost sold out`, grp ? `Bring your crew: ${grp.name} tickets for ${e.title}` : `Save your spot at ${e.title}`]
    draft.value = {
      subjects, subject: subjects[0]!,
      body: `Hi {first_name},\n\n${e.summary}\n\nWhen: ${date}, ${fmtTime(e.startsAt)}\nWhere: ${e.venue}, ${e.city}\n${from !== null ? `Tickets from ${naira(from)}.` : ''}${grp ? ` Booking with friends? ${grp.name} tickets admit ${grp.groupSize}, and you add everyone's name and email at checkout.` : ''}\n\nGet your tickets on Lykpass.\n\nUnsubscribe any time using the link below.`,
      segments: [
        { id: 'past', label: `People who attended ${e.category.toLowerCase()} events with you before`, on: true },
        { id: 'saved', label: 'People who saved this event', on: true },
        { id: 'interest', label: `Fans of ${e.category.toLowerCase()} who opted in to personalized messages`, on: false },
        { id: 'groups', label: 'Past group-ticket buyers', on: !!grp },
      ],
    }
    thinking.value = false
  }, 900)
}
const chosen = computed(() => draft.value?.segments.filter((s) => s.on) ?? [])
const approve = () => { confirm.value = false; sent.value = true }
const inputCls = 'mt-1.5 w-full rounded-2xl border border-line bg-paper px-4 py-3 focus:border-brand focus:outline-none'
</script>

<template>
  <div class="max-w-3xl">
    <h1 class="font-display text-4xl font-extrabold">Marketing</h1>
    <p class="mt-1 text-mute">Boris drafts subject lines, copy and audiences. You edit and approve every send.</p>

    <div class="mt-8 flex flex-wrap items-end gap-3">
      <div class="min-w-0 flex-1"><label for="evs" class="text-sm font-semibold">Event</label><UiAppSelect id="evs" v-model="slug" :options="eventOptions" label="Event" /></div>
      <UiAppButton size="lg" :disabled="thinking || !ev || over" @click="gen"><Wand2 class="h-4 w-4" aria-hidden /> {{ thinking ? 'Drafting…' : 'Draft campaign' }}</UiAppButton>
    </div>

    <p v-if="over" class="mt-4 flex items-start gap-2 rounded-2xl bg-warn-tint p-4 text-sm text-warn" role="status"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> This event has ended or was cancelled, so there is nothing to promote. Pick an upcoming event.</p>
    <section v-if="draft && !over" class="mt-8 space-y-6" aria-label="Campaign draft">
      <p class="flex items-center gap-2"><UiAiLabel /> <span class="text-sm text-mute">Nothing is sent until you approve it below.</span></p>
      <div>
        <p class="mb-2 text-sm font-semibold">Subject line</p>
        <UiCollapse id="mkt-subjects" title="Suggested subject lines" ai :hint="draft.subject">
          <div class="space-y-2"><label v-for="s in draft.subjects" :key="s" class="flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-sm has-[:checked]:border-brand has-[:checked]:bg-tint"><input v-model="draft.subject" type="radio" :value="s" class="accent-[var(--brand)]" /> {{ s }}</label></div>
        </UiCollapse>
        <input v-model="draft.subject" aria-label="Edit subject line" :class="[inputCls, 'mt-3']" />
      </div>
      <div><label for="body" class="text-sm font-semibold">Email copy</label><textarea id="body" v-model="draft.body" rows="11" :class="inputCls" /></div>
      <div>
        <p class="mb-2 text-sm font-semibold">Audience</p>
        <UiCollapse id="mkt-audience" title="Suggested audiences" ai :hint="`${chosen.length} chosen`">
          <p class="mb-2 text-sm text-mute">Only people who agreed to receive messages are emailed, whichever audience you pick.</p>
          <div class="space-y-2"><label v-for="s in draft.segments" :key="s.id" class="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-surface p-3 text-sm has-[:checked]:border-brand has-[:checked]:bg-tint"><input v-model="s.on" type="checkbox" class="mt-0.5 h-5 w-5 accent-[var(--brand)]" /> {{ s.label }}</label></div>
        </UiCollapse>
      </div>
      <p v-if="sent" class="flex items-start gap-3 rounded-2xl bg-ok-tint p-4 text-ok" role="status"><CheckCircle2 class="mt-0.5 h-5 w-5 shrink-0" aria-hidden /> Approved by you. In production this queues the send through Resend to {{ chosen.length }} audience{{ chosen.length === 1 ? '' : 's' }}. This prototype doesn't send anything.</p>
      <div class="flex flex-wrap items-center gap-3"><UiAppButton size="lg" :disabled="!chosen.length || !draft.subject.trim()" @click="confirm = true">Review and approve send</UiAppButton><span v-if="!chosen.length" class="text-sm text-bad">Choose at least one audience.</span></div>
    </section>
    <p v-else class="mt-8 flex items-start gap-2 rounded-2xl bg-tint p-4 text-sm text-mute"><Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> Pick an event and tap Draft campaign.</p>

    <div v-if="confirm && draft" class="fixed inset-0 z-[70] grid place-items-end bg-night/70 backdrop-blur-sm sm:place-items-center sm:p-6" role="alertdialog" aria-modal="true" aria-labelledby="ap-h" @click.self="confirm = false">
      <div class="w-full max-w-md rounded-t-[2rem] bg-surface p-6 shadow-lift sm:rounded-[2rem]">
        <h2 id="ap-h" class="font-display text-2xl font-bold">Approve this send?</h2>
        <p class="mt-2 text-sm text-mute">Subject: <strong class="text-ink">{{ draft.subject }}</strong></p>
        <ul class="mt-2 list-disc pl-5 text-sm text-mute"><li v-for="s in chosen" :key="s.id">{{ s.label }}</li></ul>
        <p class="mt-3 rounded-2xl bg-warn-tint p-3 text-sm text-warn">Bulk sends are always a human decision. Once sent, an email can't be recalled.</p>
        <div class="mt-6 flex gap-3"><UiAppButton variant="soft" block @click="confirm = false">Back</UiAppButton><UiAppButton block @click="approve">Approve and send</UiAppButton></div>
      </div>
    </div>
  </div>
</template>
