<script setup lang="ts">
/**
 * Addresses from before organizers were named in the URL ("/organizer/events/x", "/organizer/payouts/accounts")
 * are sent on to the same page of the organizer being worked in by the route middleware (auth.global.ts).
 * That middleware runs in the browser only (it needs the stored session), so the server must not fail
 * here: it answers 404 with an empty shell, and the browser either redirects or shows "not found".
 */
definePageMeta({ layout: false })
if (import.meta.server) {
  const event = useRequestEvent()
  if (event) setResponseStatus(event, 404)
} else {
  // Still here in the browser: the middleware had nowhere to send this address.
  throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
}
</script>

<template>
  <div />
</template>
