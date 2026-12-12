<script setup lang="ts" generic="T extends string">
/**
 * The one switch between a few views or choices, drawn as a strip of ticket stubs: paper, a tear line between
 * them, and the chosen one filled in. Every option is always in full view, so it never scrolls sideways: up to three
 * share a row on a phone, four make two rows of two, five a row of three and one of two. From `sm` up it is one row.
 * Icons need room: on a phone they show with two in a row, not three.
 *
 * `kind="tabs"` (default) switches the panel named by `panel`; its tabs get the ids `<name>-<id>` for the panel's
 * aria-labelledby. `kind="choice"` is an answer in a form, read out as radio buttons.
 * `block` keeps it as wide as its parent on every screen; `size="sm"` is for menus.
 */
const props = withDefaults(defineProps<{
  items: { id: T; label: string; icon?: Component; count?: number | string | null; alert?: boolean }[]
  label: string
  name: string
  panel?: string
  kind?: 'tabs' | 'choice'
  size?: 'md' | 'sm'
  block?: boolean
}>(), { panel: undefined, kind: 'tabs', size: 'md' })
const model = defineModel<T>({ required: true })

/** Stubs in a row on a phone: one fewer where the words, in this language and at this width, would not fit. */
const tight = ref(false)
const across = computed(() => Math.max(1, (props.items.length <= 3 ? props.items.length : props.items.length === 4 ? 2 : 3) - (tight.value ? 1 : 0)))
/** The grid is cut finer when the last row is shorter than the others, so that its stubs fill the row too. */
const rest = computed(() => props.items.length % across.value)
const columns = computed(() => (rest.value ? across.value * rest.value : across.value))
const span = (i: number) => (rest.value ? (i >= props.items.length - rest.value ? across.value : rest.value) : 1)
const tears = (i: number) => [i % across.value ? 'tear' : i ? 'tear-wide' : '', i >= across.value ? 'tear-row' : '']

// The filled stub slides to the next one. Until it has been measured (and on the server) the stub itself is filled.
const list = ref<HTMLElement | null>(null)
const at = ref<{ x: number; y: number; w: number; h: number } | null>(null)
const slides = ref(false)
let width = 0
const measure = () => {
  const el = list.value
  if (!el) return
  if (el.clientWidth !== width) { width = el.clientWidth; if (tight.value) { tight.value = false; void nextTick(measure); return } }
  if (!tight.value && el.scrollWidth > el.clientWidth + 1) { tight.value = true; void nextTick(measure); return }
  const on = el.querySelector<HTMLElement>('[data-on=true]')
  at.value = on?.offsetWidth ? { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight } : null
}
let ro: ResizeObserver | undefined
onMounted(() => {
  measure()
  ro = new ResizeObserver(() => { slides.value = false; measure() })
  ro.observe(list.value!)
})
onBeforeUnmount(() => ro?.disconnect())
watch(model, () => { slides.value = true; measure() }, { flush: 'post' })
// A label or number that changes width moves its neighbours.
watch(() => props.items, () => { slides.value = false; measure() }, { flush: 'post', deep: 1 })

/** Arrows, Home and End move between them, as a screen reader says they do. */
const onKey = (e: KeyboardEvent) => {
  const n = props.items.length
  const i = props.items.findIndex((x) => x.id === model.value)
  const to = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null
  if (to === null) return
  e.preventDefault()
  const next = props.items[(to + n) % n]!.id
  model.value = next
  document.getElementById(`${props.name}-${next}`)?.focus()
}
const aria = (on: boolean) => (props.kind === 'tabs' ? { role: 'tab', 'aria-selected': on, 'aria-controls': props.panel } : { role: 'radio', 'aria-checked': on })
</script>

<template>
  <div
    ref="list" :role="kind === 'tabs' ? 'tablist' : 'radiogroup'" :aria-label="label"
    class="stubs relative grid min-w-0 max-w-full gap-2 rounded-card bg-surface p-1 ring-1 ring-line" :class="block ? 'sm:flex' : 'sm:inline-flex'"
    :style="{ gridTemplateColumns: `repeat(${columns}, minmax(min-content, 1fr))` }" @keydown="onKey"
  >
    <span
      v-if="at" class="pointer-events-none absolute left-0 top-0 rounded-ctl bg-pick" :class="slides ? 'transition-[transform,width,height] duration-300 ease-expo motion-reduce:transition-none' : ''"
      :style="{ transform: `translate(${at.x}px, ${at.y}px)`, width: `${at.w}px`, height: `${at.h}px` }" aria-hidden="true"
    />
    <button
      v-for="(x, i) in items" :id="`${name}-${x.id}`" :key="x.id" type="button" v-bind="aria(x.id === model)" :data-on="x.id === model" :tabindex="x.id === model ? 0 : -1"
      class="relative flex min-w-0 items-center justify-center gap-1.5 rounded-ctl font-semibold leading-tight transition-colors duration-200"
      :class="[
        size === 'sm' ? 'min-h-11 px-2 text-sm lg:min-h-9 lg:text-xs' : 'min-h-11 px-2.5 py-1.5 text-sm max-[22rem]:px-1.5 max-[22rem]:text-[0.8125rem] sm:px-4 pointer-fine:sm:min-h-10',
        block ? 'sm:flex-1' : 'sm:whitespace-nowrap', tears(i),
        x.id === model ? ['text-on-pick', at ? '' : 'bg-pick'] : 'text-mute hover:text-ink active:bg-tint',
      ]"
      :style="{ gridColumn: `span ${span(i)}` }" @click="model = x.id"
    >
      <component :is="x.icon" v-if="x.icon" class="h-4 w-4 shrink-0" :class="[x.id === model ? 'stub-icon' : '', across > 2 ? 'max-sm:hidden' : '']" :stroke-width="1.75" aria-hidden />
      <span class="text-balance text-center">{{ x.label }}</span>
      <span v-if="x.count != null" class="tabular shrink-0 text-xs" :class="x.alert ? 'rounded-tag bg-bad px-1.5 py-0.5 font-semibold leading-none text-white' : 'font-medium'">{{ x.count }}</span>
    </button>
  </div>
</template>

<style scoped>
/* The tear lines sit in the middle of the gap between two stubs. */
.tear::before,
.tear-wide::before {
  content: '';
  position: absolute;
  inset-block: 0.5rem;
  left: calc(-0.25rem - 1px);
  border-left: 1.5px dashed var(--line);
}
.tear-wide::before { display: none; }
.tear-row::after {
  content: '';
  position: absolute;
  inset-inline: 0.5rem;
  top: calc(-0.25rem - 1px);
  border-top: 1.5px dashed var(--line);
}
@media (min-width: 40rem) {
  .tear-wide::before { display: block; }
  .tear-row::after { display: none; }
}
/* Orange on the dark stub; at night the stub is light, where orange would be too faint. */
.stub-icon { color: var(--brand); }
:root[data-theme="dark"] .stub-icon { color: inherit; }
</style>
