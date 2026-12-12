/** The one-click address in a guest's event reminder (`server/utils/oneClick.ts`). */
export default defineEventHandler((event) => oneClick(event, '/email/reminders', '/reminders/stop'))
