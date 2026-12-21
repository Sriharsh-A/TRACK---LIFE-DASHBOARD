# TRACK: Development progress log

## 2026-12-10: Plan approved

- Phase order changed: Foundation → Home → **Career** → Finances → Fitness → AI coach → Notifications/reliability → Release.
- Finances V1: CSV/XLSX import (preview, duplicates, confirm) + quick manual entry. No SMS capture.
- Claude model checked against the live docs: `claude-opus-5-5` ($4/$20 per MTok) is the default, configurable via the `COACH_MODEL` secret.

## 2026-12-10: Phase 1 (Foundation): code complete, awaiting device verification

**Built**
- Expo SDK 58 / React Native 0.88 / TypeScript strict / Expo Router (`src/app`), dev-client build config (`eas.json`).
- Design system (`src/ui`): tokens, glass cards, buttons, inputs, screen layout, custom line icons, floating glass tab bar with 5 tabs.
- Auth: email + password sign-in (no sign-up UI), session encrypted with AES-256-GCM (key in Android Keystore via SecureStore), fingerprint/PIN app lock that re-locks after 1 minute in the background, sign-out.
- Supabase schema: 31 data tables + `app_owner`, UUID keys, FKs, CHECK constraints, indexes, soft delete, `updated_at` triggers, built-in categories.
- Security: RLS on every table; owner-only policies; first auth user becomes owner and any further account is refused by a database trigger; anon role has no privileges; sign-up disabled in config.
- Offline layer: SQLite cache + outbox, ordered/idempotent sync engine with backoff that never discards data (permanent failures are parked and shown), sync status in Settings and Home.

**Verified on this PC**
- `npm test`: 26/26 pass (RLS + single-owner + integrity against the real migrations in embedded Postgres; sync engine behaviour).
- Mutation check: removing RLS from one table makes 4 tests fail, so the tests actually guard security.
- `tsc --noEmit` clean; Android JS bundle exports; `expo-doctor` 20/20.

**Not yet verified (needs your setup, see SETUP.md)**
- Running on your phone; real Supabase project; fingerprint prompt; offline behaviour on device.

**Decisions / notes**
- Cards use translucent gradients and a chrome edge, not live blur: Android blur needs every screen wrapped in a `BlurTargetView` and costs frames on scroll. Blur is reserved for future sheets/overlays.
- Phase 1 sync is push-only (local → server). Per-feature pulls arrive with each module.
- Supabase local stack (Docker) wasn't used; Docker isn't running. RLS was tested with PGlite instead.

## 2026-12-21: Phase 1 device results and offline sign-out fix

**Device test (Samsung S23):** 9/10 passed. Failed: sign-out while offline. Also reported: tab bar covering content at the bottom of some screens.

**Cause:** the app called Supabase `signOut()` with its default `global` scope. That asks the server first and, if the network fails, returns an error and keeps the local session. The app ignored the error, so nothing happened. `global` would also have signed out every other session.

**Fix**
- Sign-out leaves protected screens at once and deletes the encrypted session (including the refresh token) from the phone, with no network needed.
- The server session is then revoked. If that fails, only the short-lived access token is kept, encrypted, and retried on reconnect, app start and foreground, even while signed out (`src/data/auth/revocations.ts`).
- Revocation uses the old session's own token with scope `local`, so a newer login is not affected.
- Unsynced changes are never deleted by sign-out. They wait on the phone and upload after the next sign-in; a warning shows how many are waiting. A sync interrupted by sign-out keeps its changes queued instead of marking them failed.
- Tab bar position and screen padding now come from one place (`src/ui/tabBarLayout.ts`), with 48 px of clear space above the bar (was about 13–21) and a fade behind it.

**Known limits**
- If the phone stays offline until the access token expires (about 1 hour by default), the server session can't be revoked and its record stays on the server. The phone no longer holds its refresh token, so it can't be used from here.
- Unsynced changes are protected by Android's app sandbox but are not separately encrypted.
- Fixed in the next entry: opening the app offline with an expired access token waits about 25 seconds, then shows the sign-in screen although the session is still stored. Reproduced on PC against the auth library.

**Setup issues found and documented:** `supabase db push` needs `--remote` (CLI 3.6.0); the EAS project ID must be added to `app.config.ts` by hand; variable names must be `EXPO_PUBLIC_*`, not `NEXT_PUBLIC_*`. `.env.example` is back to placeholders.

**Checks on this PC**
- `npm test`: 41/41 (26 before). With the old sign-out code put back, 10 of the 11 sign-out tests fail.
- Typecheck clean, lint clean (ESLint added as a dev dependency), Android bundle exports.
- `expo-doctor`: 1 check fails because newer releases exist for 6 packages (`expo`, `expo-router`, `expo-blur`, `expo-dev-client`, `expo-sqlite`, `react-native-worklets`). Left as is: updating them is separate from this fix and may need a new native build.
- No new native build needed: no native dependency or app config change.

**Waiting for:** re-test on the phone (SETUP.md §6, tests 11–17). Phase 2 has not started.

## 2026-12-21: Offline start-up fix

**Cause:** at start-up the app asked the Supabase client for the session. With an expired token the client retries the refresh for about 25 seconds, then reports "no session" although one is stored. The app took that as signed out.

**How it works now**
- Start-up reads the encrypted session from the phone and decides at once, without the network. Until then only the splash screen shows.
- Expired login: fingerprint or phone PIN is always required, even if the app lock is off. It gives access to local data only.
- One rule decides which screens may show (`src/stores/access.ts`).
- Nothing is uploaded until the server has confirmed the session since the last reconnection. An expired token is never sent to the database.
- Every reconnection checks for a revoked session, before any upload. If revoked: signed out with an explanation, and unsynced changes stay on the phone.
- Server or network faults never sign you out. Sign-out still wins over a refresh that finishes later.
- Also fixed: on phones with a PIN but no fingerprint, the lock screen offered "Continue without app lock". It now asks for the PIN. With no screen lock at all, offline access is refused.

**Encryption at rest:** assessed in [LOCAL_DATA_SECURITY.md](LOCAL_DATA_SECURITY.md). The local database is plain text inside Android's sandbox. It must be encrypted (SQLCipher, one new native build) before financial data is stored.

**Known limits**
- While offline, TRACK cannot know that a session was revoked. Whoever can unlock the phone can see the local data until it reconnects. There is no time limit on offline access.
- A session revoked while the phone stays online is noticed when the token is next refreshed (up to about 1 hour by default) or on the next reconnection.
- After reconnecting, the refresh can take up to about 90 seconds, because the client pauses between failed attempts.
- The recent-apps preview can show TRACK's last screen. On return, that screen can appear for a moment before the lock.

**Checks on this PC**
- `npm test`: 58/58 (41 before). Each main protection was removed in turn and at least one test failed each time.
- Typecheck and lint clean; Android bundle exports. `expo-doctor` 19/20: the same 6 newer package versions as before, not upgraded.
- Native fingerprint and runtime dependencies unchanged, so the installed development build still works.

**Waiting for:** phone tests 11–25 (SETUP.md §6). Phase 2 has not started.

## 2026-12-21: Phase 1 accepted, new phase order

All eight final device tests passed on the Samsung S23. New order: Fitness, Career, Finances, Unified Home, AI coach, Notifications and polish, Standalone release.

## 2026-12-21: Phase 2 (Fitness): code complete, awaiting device verification

**Security first**
- Local database encrypted with SQLCipher; key in the Android Keystore; Phase 1 data moves across once. Details: [LOCAL_DATA_SECURITY.md](LOCAL_DATA_SECURITY.md).
- Recent-apps previews hidden; an opaque cover prevents content flashing before the lock.

**Built**
- Onboarding in 7 steps, each editable later. Metric and imperial.
- Dashboard, 7-day plan, workout preview, active workout, summary, history, weight and body, food, steps, profile.
- Curated exercise library, each entry tagged with the joints it loads. Recorded limitations remove matching exercises from plans and swaps.
- Planner with fixed rules: split by days per week, volume by time, double progression, lighter week after a long break, dumbbells you own.
- Health Connect: one permission (read steps), daily totals already de-duplicated by Health Connect. No data shows as "–", never 0.
- Common Indian foods as estimates; your own foods are marked as estimate or packet label.
- Two migrations: `20261221000100_fitness.sql`, `20261221000200_exercise_library.sql`.

**Rules worth knowing**
- Calorie targets never go below a safe floor. Weight milestones assume about 0.5% of body weight a week for loss, 0.25% for gain. Losing over 1% a week shows a warning.
- A planned workout stores its date and focus only. Exercises are chosen when you open it, so a new injury counts at once.

**Found while trying the real screens in a browser, and fixed**
- A half-entered injury could be left behind by pressing Next, and its exercises stayed in the plan.
- Weight and reps controls collapsed side by side.
- A dumbbell set could be logged without a weight, which broke progression.
- One tap on "Healed" or on deleting a saved food had no confirmation.
- Buttons inside list rows could not be reached by a screen reader.

**Checks on this PC**
- `npm test`: 137/137. Each encryption safeguard was removed in turn and a test failed each time.
- Typecheck and lint clean; Android bundle exports. `expo-doctor` 19/20: the same 6 newer package versions, not upgraded.
- All screens used once in a browser with in-memory storage and invented data (a temporary setup outside the project).

**Not verified yet (needs the phone)**
- SQLCipher, Keystore and preview protection on the S23.
- Health Connect with Samsung Health.
- Haptics, keep-awake, animation smoothness, real screen fit.

**Known limits**
- Steps update while TRACK is open, not in the background.
- Health Connect gives about 30 days from before you allowed access.
- The exercise guide is text only.
- Calorie and food numbers are estimates, not medical advice.

**Status: code-complete, awaiting physical device acceptance** (SETUP.md §8). Phase 3 does not start before Phase 2 is approved.
