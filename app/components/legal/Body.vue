<script setup lang="ts">
import { parseLegalBody, type LegalInline } from '~/utils/legal'

// A section body as paragraphs and lists. Text goes through Vue's escaping; see utils/legal.ts.
const props = defineProps<{ body: string }>()
const blocks = computed(() => parseLegalBody(props.body))
const localePath = useLocalePath()
// "/legal/privacy-policy#rights" → this language's page, with the anchor kept.
const siteHref = (href: string) => {
  if (href.startsWith('#')) return href
  const [path, hash] = href.split('#')
  return `${localePath(path!)}${hash ? `#${hash}` : ''}`
}
const linkCls = 'font-medium text-ink underline decoration-ink/30 underline-offset-[3px] transition-colors duration-150 hover:decoration-brand [overflow-wrap:anywhere]'
const key = (p: LegalInline, i: number) => `${i}-${p.t}`
</script>

<template>
  <div class="space-y-4">
    <template v-for="(b, bi) in blocks" :key="bi">
      <p v-if="b.t === 'p'">
        <template v-for="(p, i) in b.parts" :key="key(p, i)">
          <strong v-if="p.t === 'bold'" class="font-semibold text-ink">{{ p.v }}</strong>
          <NuxtLink v-else-if="p.t === 'link' && p.site" :to="siteHref(p.href)" :class="linkCls">{{ p.v }}</NuxtLink>
          <a v-else-if="p.t === 'link'" :href="p.href" target="_blank" rel="noopener" :class="linkCls">{{ p.v }}</a>
          <template v-else>{{ p.v }}</template>
        </template>
      </p>
      <ul v-else class="space-y-2.5 pl-1">
        <li v-for="(item, ii) in b.items" :key="ii" class="relative pl-5 before:absolute before:left-0 before:top-[0.7em] before:h-1.5 before:w-1.5 before:rounded-full before:bg-brand">
          <template v-for="(p, i) in item" :key="key(p, i)">
            <strong v-if="p.t === 'bold'" class="font-semibold text-ink">{{ p.v }}</strong>
            <NuxtLink v-else-if="p.t === 'link' && p.site" :to="siteHref(p.href)" :class="linkCls">{{ p.v }}</NuxtLink>
            <a v-else-if="p.t === 'link'" :href="p.href" target="_blank" rel="noopener" :class="linkCls">{{ p.v }}</a>
            <template v-else>{{ p.v }}</template>
          </template>
        </li>
      </ul>
    </template>
  </div>
</template>
