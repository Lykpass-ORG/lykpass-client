# lykpass-client

Lykpass web client (Nuxt 4, Tailwind 4, TypeScript). A UI prototype of the AI-native event platform described in the Lykpass AI PRD.

- **Attendee site** `/`: conversational search, event pages with grounded Q&A, group-ticket checkout, My tickets (transfer, refund request, Join live), saved events, support (FAQ, Boris, agent chat), privacy and consent.
- **Organizer app** `/organizer`: dashboard, full-screen create-event flow with tier builder, attendees and guest list, check-in, marketing drafts, stream hub, payouts, team and roles, settings.
- **Admin app** `/admin`: moderation, refunds, payouts and risk queues, analytics, AI controls (kill switches), quality gates, audit log, admins and roles, settings.

Accounts are real: sign up, sign in, email verification, password reset and organizer onboarding talk to the Lykpass API (`lykpass-api`). Events, tickets and dashboards are still sample data held in the browser.

## Configuration

Copy `.env.example` to `.env`:

| Variable | What it is |
| --- | --- |
| `NUXT_PUBLIC_API_BASE` | The API, including `/api/v1`. Defaults to `http://localhost:8000/api/v1`. The API's `CORS_ORIGINS` must list this site's origin. |
| `NUXT_PUBLIC_GOOGLE_CLIENT_ID` | Google OAuth web client ID for "Continue with Google" (also listed in the API's `GOOGLE_CLIENT_IDS`). Leave empty to hide the button. |
| `NUXT_PUBLIC_GOOGLE_MAPS_KEY` | Google Maps website key for venue suggestions in the event forms (Maps JavaScript API + Places API (New), restricted by referrer). Leave empty and the venue box is a plain text field. |

## Accounts and organizer onboarding

- `/auth/signup` → `/auth/verify` (6-digit email code) → signed in. Also `/auth/login` and `/auth/forgot`.
- `/organizer/**` needs a signed-in account. A new organizer lands on `/organizer/onboarding`: choose **Individual** or **Corporate**, add a name and country, done. Bank details are not asked until the first payout.
- The session (access token + rotating refresh token) is kept in `localStorage`; `app/composables/useApi.ts` refreshes it silently.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm run typecheck
npm run build
```

Requires Node 22 or newer.
