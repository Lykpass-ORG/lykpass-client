<script setup lang="ts">
/**
 * Addresses from before organizers were named in the URL ("/organizer/events/x") are sent on to the
 * same page of the organizer being worked in by the route middleware (auth.global.ts). Anything that
 * still lands here is not a page.
 */
definePageMeta({ layout: false })
throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
</script>

<template>
  <div />
</template>
