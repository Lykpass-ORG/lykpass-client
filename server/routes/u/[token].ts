/** The one-click address in every marketing email (`server/utils/oneClick.ts`). */
export default defineEventHandler((event) => oneClick(event, '/email/unsubscribe', '/marketing/unsubscribe/one-click'))
