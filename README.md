# lykpass-client

Lykpass web client (Nuxt 4, Tailwind 4, TypeScript). A UI prototype of the AI-native event platform described in the Lykpass AI PRD.

- **Attendee site** `/`: conversational search, event pages with grounded Q&A, group-ticket checkout, My tickets (transfer, refund request, Join live), saved events, support (FAQ, Boron, agent chat), privacy and consent.
- **Organizer app** `/organizer`: dashboard, full-screen create-event flow with tier builder, attendees and guest list, check-in, marketing drafts, stream hub, payouts, team and roles, settings.
- **Admin app** `/admin`: moderation, refunds, payouts and risk queues, analytics, AI controls (kill switches), quality gates, audit log, admins and roles, settings.

All data is sample data held in the browser. Nothing talks to a backend yet.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm run typecheck
npm run build
```

Requires Node 22 or newer.
