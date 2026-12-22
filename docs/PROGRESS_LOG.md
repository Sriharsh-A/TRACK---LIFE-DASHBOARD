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
- The exercise guide is text only, no pictures or videos.
- Calorie and food numbers are estimates, not medical advice.

**Status: code-complete, awaiting physical device acceptance** (SETUP.md §8). Phase 3 does not start before Phase 2 is approved.

## 2026-12-21: Phase 2 device testing, first two fixes

**Screenshots were blocked everywhere.** One Android flag did two jobs: blocking screenshots and blanking the recent-apps preview. They are now separate.
- Screenshots work on Home, Fitness, Career and Settings. Settings has a switch for it.
- Sign-in, unlock, Finances and any unlisted screen always refuse them (`src/stores/screenPolicy.ts`).
- `modules/track-privacy`, a small native module, tells Android 13+ to leave the recent-apps preview empty. **It needs a new build.** Until then TRACK blocks capture as soon as it loses the focus, which is best effort.

**"How to" did nothing.** On the workout preview the words were drawn beside the tappable part of the row, not inside it. This came from the earlier change that separated buttons inside list rows. In a running workout "How to" was only a heading above short steps. Now the whole row opens it, and the running workout has a real button.
- New sheet: muscles, equipment, starting position, steps, breathing, common mistakes, safety, for all exercises (`src/features/fitness/domain/guides.ts`). It is part of the app, so it needs no connection and no database change.
- The sheet lies over the workout screen, which stays loaded, so typed values, sets and timers are not touched.

**Checks on this PC:** 11 new tests. They press the words "How to" for every exercise and compare sets, rest timer, stopwatch and typed values before and after. Putting the old bug back, reloading the screen under the sheet, or allowing Finances screenshots each makes a test fail. New dev dependencies: `jsdom`, `@types/react-dom`.

**Status: device testing continues.** Phase 3 has not started.

## 2026-12-22: Published on GitHub

- Repository: https://github.com/Sriharsh-A/TRACK---LIFE-DASHBOARD (public). It was empty before.
- `main` is the stable branch, `milestone/phase-2-fitness` the development checkpoint. Both start at the same commit.
- Before publishing, all files and the history were checked for secrets and personal data. Personal planning notes were removed, and commits use a GitHub noreply address.
- Phase 2 is still **code-complete, awaiting physical device acceptance**. Phase 3 has not started.

## 2026-12-22: New visual identity, checkpoint (awaiting approval)

- Direction: athletic luxury × minimal brutalism. Black, white and Acid Lime. All tokens are in `src/ui/theme.ts`.
- Rules: one oversized fact per screen. Lime only for the main action, progress and what is active. `Section` (a rule) for information, `Card` only for something to act on. Progress is a stopwatch-style `Gauge` or one block per set.
- Redesigned: Home, Fitness dashboard, active workout, navigation. Other screens use the new colours, type and controls but still have their old layouts.
- Home now shows today's workout and steps from the rows on the phone. Connection and sync details appear only when something needs attention; the full controls stay in Settings.
- No new native module and no database change. A Metro reload is enough. The splash screen and app icon still have the old look; changing them needs a new build.
- Phase 2 is still awaiting physical device acceptance. Phase 3 has not started.

## 2026-12-22: Adaptive training (awaiting review)

All 18 findings of `docs/FITNESS_AUDIT.md` are implemented. That document lists every rule, and whether it is evidence or an assumption.
- **Planner:** level, days and sets follow your logged sessions. Easier versions, time off, a muscle-group split and tired days are handled. A session hits the agreed time range, or says why not and offers one that does.
- **Equipment:** weights are calculated from your own handles, bar and plates. No rack is assumed. Large jumps are never prescribed.
- **Effort and pain:** one optional question per exercise. Pain stops an exercise until you clear it.
- **Food:** deficit at most 500 kcal, protein from an adjusted weight above BMI 25, and small corrections only from a real trend.
- **Health check:** hard training waits for a doctor's clearance where an answer calls for it. Chest pain, fainting or unusual breathlessness stop all workouts until then. That is stricter than the audit proposed.
- **Database:** two additive migrations. Run them **before** using the new version: `npx supabase db push --remote`.
- No new native module. A Metro reload is enough.
- Phase 2 is still awaiting physical device acceptance. Phase 3 has not started.

## 2026-12-22: Phase 3 (Career): code complete, awaiting device verification

Fitness was accepted for continued development. Its device tests are still outstanding.
- **Setup:** target dates, hours for each weekday, skill levels and the start of applying. Nothing personal is in the code.
- **Plan:** 50 modules, daily tasks with an exercise, a result and criteria. Rules and chosen values are in `docs/CAREER.md`.
- **Also built:** portfolio projects, study timer, spaced reviews and own cards, applications, interview practice, resume versions, certificates, progress. Home shows today's Career tasks.
- **Links:** all 88 opened on 2026-12-22 (`npm run links`).
- **Fixed on the way:** the sync engine sent new rows with different columns together, and the server then filled the missing ones with defaults. That could have overwritten saved values. Rows are now sent together only when their columns match.
- **Database:** one additive migration, tested on a database with older rows. Run it **before** using the new version: `npx supabase db push --remote`.
- No new native module. A Metro reload is enough.
- Not tested on a phone yet. Finances has not started.
