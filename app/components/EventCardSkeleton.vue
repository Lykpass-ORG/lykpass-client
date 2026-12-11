<!-- The shape of an EventCard while a list is on its way, so nothing jumps when the events arrive. -->
<template>
  <div class="flex h-full flex-col rounded-card bg-surface ring-1 ring-line" aria-hidden="true">
    <div class="skel aspect-[16/10] rounded-t-card" />
    <div class="grid flex-1 grid-cols-[4rem_minmax(0,1fr)] border-t-[1.5px] border-dashed border-line">
      <div class="flex flex-col items-center gap-2 border-r border-line px-2 py-4"><span class="skel h-3 w-8 rounded-tag" /><span class="skel h-9 w-10 rounded-tag" /><span class="skel h-3 w-8 rounded-tag" /></div>
      <div class="flex flex-col gap-3 p-4"><span class="skel h-6 w-4/5 rounded-tag" /><span class="skel h-4 w-3/5 rounded-tag" /><span class="skel mt-6 h-6 w-2/5 rounded-tag" /></div>
    </div>
  </div>
</template>
