# TRACK: Life Dashboard

A private, single-user Android app that brings fitness, career and finances into one place. It works offline, encrypts its data on the phone and never shows invented numbers.

> **Status: Phase 3 (Career) is code-complete and awaiting physical device acceptance.** Phase 1 is accepted on a Samsung S23. Phase 2 (Fitness) is accepted for continued development, but its device tests are still outstanding. Finances, the full Home dashboard and the AI coach are not built yet; the app says so on their screens.

## Features

### Available now

| Area | What it does |
|---|---|
| **Workouts** | Rule-based plans that adapt to logged results, effort and time off. They use the weights you can really make and fit the chosen time, or say why not. Exercises that load a recorded injury are left out until a professional has cleared them |
| **Active workout** | Sets, weights, rest timer, stopwatch, pause, swap and skip. Works in airplane mode and survives the app lock |
| **How to** | Offline instructions for every exercise: position, steps, breathing, mistakes and safety |
| **Steps** | Read-only step count from Android Health Connect. Missing data is shown as missing, never as zero |
| **Body and food** | Weight trend, measurements, food log, calorie and protein estimates with safe limits, and small corrections from your own trend |
| **Career plan** | Preparation for a first data analyst job: 50 modules from Excel, SQL and Power BI to Python and statistics. Daily tasks fit your hours and dates, adapt to your results, and TRACK says when a date is not realistic |
| **Portfolio and proof** | Four guided projects with public data, exercises with criteria, checks and spaced reviews. Studied and proven are counted apart |
| **Job search** | Applications, follow-ups, interviews, practice questions, resume versions, certificates and honest numbers |
| **Offline first** | Every entry is saved on the phone first and uploaded later. Failed uploads are kept and shown |
| **Privacy** | Encrypted local database, fingerprint or PIN lock, hidden recent-apps preview, screenshot control |

### Planned

Statement import and budgets, one Home view across all areas, a server-side AI coach, and notifications. See the [roadmap](#roadmap).

## Technology

| Layer | Used |
|---|---|
| App | Expo SDK 58, React Native 0.88, React 19, TypeScript (strict), Expo Router |
| State | TanStack Query, Zustand |
| Interface | Reanimated, Gesture Handler, react-native-svg, own design system |
| On the phone | SQLite with SQLCipher, Android Keystore through SecureStore, Health Connect |
| Backend | Supabase: Postgres, Auth, Row Level Security |
| Tests | Vitest, PGlite (the real migrations run in embedded Postgres), jsdom |

## Architecture

```mermaid
flowchart TD
  UI["Screens (src/app)"] --> F["Features (src/features)"]
  F --> D["Domain rules: pure, tested TypeScript"]
  F --> L["Encrypted SQLite: cache + outbox"]
  L <-->|"push, then pull"| S["Sync engine"]
  S <-->|"HTTPS, signed-in user"| DB[("Supabase Postgres with RLS")]
  HC["Health Connect"] -->|"steps, read-only"| F
```

- **Local first:** a change is written to the phone with its own ID, then queued. Uploads can be repeated without creating duplicates.
- **Fixed calculations:** totals, targets and plans come from tested code, not from an AI model.
- **One owner:** the first account owns the database. A database trigger refuses any other account.

```text
src/app/           Screens and navigation
src/features/      Fitness, career, home and settings logic
src/data/          Local database, sync, authentication
src/integrations/  Health Connect, biometrics, screen privacy
src/ui/            Design system
modules/           Small native Android module for the recent-apps preview
supabase/          Migrations and configuration
tests/             Security, sync, database and screen tests
docs/              Plan, setup, security notes, progress log
```

## Setup

You need Node.js, a free Supabase project, a free Expo account and an Android phone (Android 8 or later). Expo Go does not work, because the app contains native code.

1. Clone and install:

   ```bash
   git clone https://github.com/Sriharsh-A/TRACK---LIFE-DASHBOARD.git
   cd TRACK---LIFE-DASHBOARD
   npm ci
   ```

2. Copy `.env.example` to `.env` and enter your Supabase project URL and anon (publishable) key. Never use the service-role key.
3. Link your Supabase project and apply the migrations. **Do this before creating your account:**

   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR-PROJECT-REF
   npx supabase db push --remote
   ```

4. In Supabase, turn off public sign-ups and create your one user.
5. In `app.config.ts`, use your own EAS project ID and Android package name. Then build and install the development app:

   ```bash
   npx eas-cli@latest build --profile development --platform android
   ```

6. Start the development server with `npm start` and open TRACK on the phone.

The [setup guide](docs/SETUP.md) has the details and the phone test checklists.

## Checks

```bash
npm test
npm run typecheck
npm run lint
npm run links   # tests every learning link, needs internet
```

## Security

- Every table has Row Level Security. The anonymous role has no access.
- The local database key is random, made on the phone and protected by the Android Keystore.
- Sign-in, unlock and Finances always refuse screenshots.
- `.env`, signing keys, databases, builds and personal documents are git-ignored. The repository contains no personal records.
- TRACK does not read SMS and does not ask for banking passwords.

More in [Local data security](docs/LOCAL_DATA_SECURITY.md) and [Environment variables](docs/ENV.md).

## Roadmap

| Phase | Module | Status |
|---|---|---|
| 1 | Foundation | Accepted on device |
| 2 | Fitness | Accepted for continued development. Device tests outstanding |
| 3 | Career | **Code-complete, awaiting physical device acceptance** |
| 4 | Finances | Not started |
| 5 | Unified Home dashboard | Not started |
| 6 | AI coach (server-side) | Not started |
| 7 | Notifications and polish | Not started |
| 8 | Standalone release | Not started |

## Branches

| Branch | Purpose |
|---|---|
| `main` | Stable branch. New work arrives here after its milestone is accepted |
| `milestone/phase-2-fitness` | Development checkpoint for Phase 2 and fixes from device testing |
| `milestone/phase-3-career` | Career. Continues from the last Phase 2 commit |

`main` already includes the first version of Phase 2. Later work stays on the milestone branches until it is accepted.

## Notes

Fitness, calorie and exercise content is general information, not medical advice. The career plan prepares you; it does not promise a job. Its rules and limits are in [Career](docs/CAREER.md).
