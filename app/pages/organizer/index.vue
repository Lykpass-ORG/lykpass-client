<script setup lang="ts">
/**
 * "/organizer" names no organizer: the route middleware (auth.global.ts) sends it on to the one being
 * worked in, "/organizer/<id>", before anything renders. This page only gives the address a route.
 */
definePageMeta({ layout: false })
</script>

<template>
  <div />
</template>
