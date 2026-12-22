# TRACK: Implementation Plan (v1.2)

Status: **approved 2026-12-10**, with the changes below. Detailed history is in [PROGRESS_LOG.md](PROGRESS_LOG.md).

## Progress

| Phase | Status |
|---|---|
| 1 Foundation | **Accepted 2026-12-21**: all device tests passed on the Samsung S23 |
| 2 Fitness | Code-complete. Accepted for continued development 2026-12-22. **Physical device tests outstanding** (SETUP.md §8) |
| 3 Career | Code-complete 2026-12-22. **Awaiting physical device acceptance** (SETUP.md §10) |
| 4 Finances | Needs the encryption confirmed on the phone (part of the Phase 2 tests) |
| 5 Unified Home dashboard | |
| 6 AI coach | |
| 7 Notifications and polish | |
| 8 Standalone release | |

## Approved changes (2026-12-22)

- Career comes before the open Fitness device tests are finished. Those tests stay open and are not counted as passed.
- Career plans with fixed rules on the phone, without an AI service. The rules are in [CAREER.md](CAREER.md).
- Resumes are saved as links to your file. An upload would need a new native module and a new build.

## Approved changes (2026-12-21)

- New phase order, as in the table above. It replaces the order of 2026-12-10.
- Local database encryption, preview protection and Health Connect go into **one** new development build at the start of Phase 2.
- Fitness works without the Claude API. Plans come from a curated exercise library and fixed rules.
- Step sync runs while the app is open. Background sync belongs to Phase 7.
- Instead of the ~800-exercise public dataset, TRACK has its own smaller library. Every exercise is tagged with the joints it loads, which the injury rules need.
- Charts use `react-native-svg`, which is already installed. No extra chart library.

## Approved changes (2026-12-10)

- Finances V1: CSV/XLSX import (preview, duplicate detection, confirmation) + quick manual entry. **No SMS or notification-listener capture in V1.**
- Login: email + password, then fingerprint/PIN app lock.
- Claude model checked against the live docs (2026-12-10): `claude-opus-5-5`, $4/$20 per MTok, configurable via the `COACH_MODEL` secret. See ENV.md.
- Implementation detail: Expo SDK 58 puts routes in `src/app/` (not `app/`), so the folder tree below shifts under `src/`.

---

---

## 0. Read this first: three findings that change the plan

1. **Phase order.** The order of the modules was changed twice to match priorities. The current order is in the table at the top.
2. **Keep the scope tight.** Every phase has to be useful on its own.
3. **Fully automatic bank transaction capture is not realistically available to a personal app in India.** The Account Aggregator framework (RBI / Sahamati) only gives data access to regulated FIUs. The honest path is statement import (CSV/XLSX, then PDF), plus fast manual entry. Section 7 lists an optional, permission-based alternative (notification listener) for you to decide on.

---

## 1. System architecture

```
┌────────────────────────── Android device ──────────────────────────┐
│  Expo dev build (React Native + TypeScript + Expo Router)           │
│                                                                     │
│  UI (app/, components/)  ──►  feature hooks (TanStack Query)        │
│                                   │                                 │
│                    domain/ (pure TS: calculations, rules, planners) │
│                                   │                                 │
│        data/ repositories ──► SQLite (cache + outbox)  ◄── sync     │
│                                   │                  engine         │
│  integrations/: Health Connect, notifications, file import,         │
│                 secure store, biometrics, background tasks          │
└───────────────────────────────────┬─────────────────────────────────┘
                                    │ HTTPS (supabase-js, user JWT)
┌───────────────────────────────────▼─────────────────────────────────┐
│ Supabase                                                            │
│  Auth (1 user, signups disabled) · Postgres + RLS · Storage (private│
│  bucket: statements, resume files) · Edge Functions (Deno/TS):      │
│   - coach-briefing / coach-weekly  → Claude API (key = secret)      │
│   - import-parse (statement parsing, categorization)                │
│   - metrics (deterministic SQL views / RPCs feed the coach)         │
│  pg_cron → scheduled jobs (daily briefing pre-generation)           │
└─────────────────────────────────────────────────────────────────────┘
```

**Principles**
- **Write path:** every user write goes to SQLite first (with a client-generated UUID), then into an **outbox** queue. The sync engine pushes to Supabase with idempotent `upsert(id)`. Nothing typed is lost offline. Cloud is the source of truth on read.
- **Deterministic numbers:** totals, streaks, budget usage and step stats are computed in `domain/` (TS) and/or Postgres views. Claude receives those **facts as JSON** and only interprets them. Claude never produces a number shown as data.
- **Safety-critical logic is not delegated to the LLM.** Exercise contraindications (injuries) are enforced by deterministic filters on tagged exercises before anything reaches Claude.
- **Separation:** `ui` → `features` (hooks) → `domain` (pure, unit-tested) → `data` (repositories) → `integrations` / `services` (AI, notifications, health, sync).

---

## 2. Folder structure

```
track/
├─ app/                          # Expo Router (screens only, thin)
│  ├─ _layout.tsx                # providers, fonts, auth gate
│  ├─ (auth)/sign-in.tsx
│  ├─ (auth)/unlock.tsx          # biometric re-unlock
│  ├─ onboarding/                # profile + fitness + career setup wizard
│  └─ (tabs)/
│     ├─ _layout.tsx             # floating glass tab bar
│     ├─ index.tsx               # Home
│     ├─ fitness/ (index, workout/[id], session/[id], steps, body, profile)
│     ├─ finances/ (index, transactions, transaction/[id], import, budgets, rules)
│     ├─ career/ (index, roadmap, today, module/[id], projects, applications, application/[id])
│     └─ settings/ (index, notifications, profile, data-sync, integrations)
├─ src/
│  ├─ ui/                        # design system: tokens, Card, Section, Text, Button, Gauge, charts, TabBar
│  ├─ features/                  # per-pillar hooks + composite components
│  │  ├─ home/ fitness/ finances/ career/ coach/ settings/
│  ├─ domain/                    # pure logic + tests
│  │  ├─ fitness/ (workoutGenerator, contraindications, prs)
│  │  ├─ finance/ (totals, budgets, ruleEngine, dedupe, categorizer)
│  │  ├─ career/ (scheduler, streaks, milestones)
│  │  └─ progress/ (dailyScore)
│  ├─ data/
│  │  ├─ supabase.ts             # client + secure session storage adapter
│  │  ├─ sqlite/ (schema, migrations)
│  │  ├─ repositories/           # one per aggregate
│  │  └─ sync/ (outbox, syncEngine, conflict)
│  ├─ integrations/ (healthConnect, notifications, fileImport, biometrics, backgroundTasks)
│  ├─ services/ai/               # calls our edge functions, never Claude directly
│  ├─ stores/                    # Zustand (UI prefs, sync status, session)
│  └─ types/ (database.ts generated by supabase gen types)
├─ supabase/
│  ├─ migrations/                # SQL, versioned
│  ├─ functions/ (coach-briefing, coach-weekly, import-parse, _shared/)
│  └─ seed/ (exercise library, learning modules, categories)
├─ docs/ (IMPLEMENTATION_PLAN.md, SETUP.md, ENV.md, PROGRESS_LOG.md)
├─ app.config.ts · eas.json · .env.example
```

---

## 3. Database schema (Supabase Postgres)

Conventions: `id uuid primary key default gen_random_uuid()` (client may supply it), `user_id uuid not null references auth.users on delete cascade`, `created_at`, `updated_at` (trigger), `deleted_at` (soft delete for sync). Money is stored as **`amount_paise bigint`** (integer, no float errors). RLS on **every** table: `using (user_id = auth.uid()) with check (user_id = auth.uid())`. Plus a hard single-owner guard: an `app_owner` table holding one user id, and RLS policies also require `auth.uid() = (select user_id from app_owner)`.

| Table | Key columns | Notes |
|---|---|---|
| `profiles` | display_name, dob, country, timezone, currency ('INR') | 1 row |
| `fitness_profiles` | height_cm, target_weight_kg, goals text[], level enum, location enum(home/gym/both), equipment text[], space_notes, preferred_minutes, diet_prefs text[], daily_step_target | 1 row |
| `physical_limitations` | body_area, description, severity, avoid_tags text[], active | drives contraindication filter |
| `exercise_library` | name, primary_muscles[], secondary_muscles[], equipment[], category, difficulty, instructions[], image_paths[], contraindication_tags[] | seeded from public-domain free-exercise-db; user_id null = global |
| `workouts` | title, source enum(generated/custom), planned_for date, status enum(planned/in_progress/completed/skipped), started_at, completed_at, est_minutes, notes | |
| `workout_exercises` | workout_id FK, exercise_id FK, order_idx, target_sets, target_reps, target_rest_s, status enum(pending/done/skipped/replaced), replaced_by FK | |
| `workout_sets` | workout_exercise_id FK, set_no, reps, weight_kg, duration_s, rpe | enables PRs |
| `daily_activity` | date (unique per user), steps, source enum(health_connect/manual), synced_at | never fabricated; manual flagged |
| `body_metrics` | measured_on, weight_kg, waist_cm, chest_cm, arm_cm, hip_cm, body_fat_pct | |
| `accounts` | name, type enum(bank/card/upi/cash/wallet) | payment methods |
| `categories` | name, kind enum(income/expense), is_essential | seeded with your 10 categories |
| `transactions` | occurred_at, amount_paise, direction enum(in/out), category_id, account_id, merchant, note, source enum(manual/import), import_id FK, dedupe_hash, recurring_id FK | unique (user_id, dedupe_hash) |
| `recurring_items` | name, amount_paise, cadence, next_due, category_id, is_subscription | |
| `transaction_imports` | file_path (storage), bank_profile, row_count, imported, duplicates, status | audit of every import |
| `categorization_rules` | match_type(contains/regex), pattern, category_id, priority | learned from your corrections |
| `budgets` | period enum(monthly/daily), category_id null=overall, limit_paise, month | |
| `spending_rules` | type enum(consecutive_category, daily_over, budget_threshold, repeat_merchant, spike), params jsonb, enabled, cooldown_hours | configurable |
| `spending_alerts` | rule_id, triggered_at, facts jsonb, dismissed_at | |
| `career_goals` | title, target_date, type enum(internship/job), status | |
| `skills` | name, order_idx, target_level, current_level, assessed_at | Excel, SQL, … |
| `learning_modules` | skill_id, title, objectives[], est_minutes, exercise, assignment, resources jsonb, order_idx, status, scheduled_for date, completed_at | seeded roadmap |
| `skill_assessments` | skill_id, score, max_score, taken_at, weak_areas[] | |
| `study_sessions` | module_id, started_at, minutes, notes | streaks derived |
| `projects` | title, skill_ids[], dataset, status, repo_url, dashboard_url, writeup | portfolio |
| `resumes` | version, file_path (private storage), notes, is_current | |
| `applications` | company, role, type(internship/job), source, applied_on, status enum(saved/applied/oa/interview/offer/rejected/withdrawn), deadline, next_step_at, resume_id FK, notes | |
| `interviews` | application_id FK, scheduled_at, round, outcome | |
| `daily_checkins` | date, mood 1–5, energy 1–5, reflection text | |
| `coach_insights` | kind enum(daily/weekly/alert), for_date, facts jsonb, content jsonb, model, status enum(active/dismissed/adjusted), feedback | stores exactly what Claude saw |
| `notifications` | category, title, body, scheduled_for, sent_at, related_table, related_id | log + dedupe |
| `notification_prefs` | category, enabled, time_of_day, quiet_hours | per category |

**Indexes:** `(user_id, occurred_at desc)` on transactions; `(user_id, date)` unique on daily_activity / daily_checkins; `(user_id, scheduled_for)` on learning_modules & workouts; `(user_id, status)` on applications. **Views / RPCs:** `v_month_finance_summary`, `v_category_spend`, `v_step_stats`, `v_learning_progress`, `get_coach_facts(date)`.

---

## 4. Native Android dependencies

| Need | Package | Notes |
|---|---|---|
| Health Connect | `react-native-health-connect` 5.2 (has its own config plugin; 6.x needs a newer React Native) | Android 9+ (built into Android 14+). TRACK asks only for `READ_STEPS`. Background reads need `READ_HEALTH_DATA_IN_BACKGROUND`; data older than 30 days before grant needs `READ_HEALTH_DATA_HISTORY`. |
| Local DB | `expo-sqlite` with SQLCipher | encrypted cache + outbox |
| Secure session | `expo-secure-store` | SecureStore has a ~2 KB value limit, so use Supabase's documented "LargeSecureStore" pattern (AES key in SecureStore, encrypted blob in storage) |
| App lock | `expo-local-authentication` | fingerprint unlock on app open |
| Notifications | `expo-notifications` | local schedules; FCM only if server push is needed |
| Background | `expo-background-task` (WorkManager) | step sync, rule checks, notification refresh (Android runs it opportunistically, roughly 15 min or more apart) |
| Import | `expo-document-picker`, `expo-file-system`, `papaparse`, `xlsx` (SheetJS) | |
| Blur / glass | `expo-blur`, `expo-linear-gradient`, `@shopify/react-native-skia` | |
| Charts | `react-native-svg` | |
| Animation | `react-native-reanimated`, `react-native-gesture-handler` | |
| Fonts | `expo-font` (Inter for reading, Space Grotesk for headings and numbers) | |
| Network state | `@react-native-community/netinfo` | sync triggers |

---

## 5. External APIs and services

| Service | Use | Cost |
|---|---|---|
| Supabase | DB, Auth, Storage, Edge Functions, pg_cron | Free tier is enough. Note that free projects **pause after ~7 days of inactivity**; daily use prevents this. |
| Claude API (Anthropic) | coach briefings, weekly review, recovery plans, fallback categorization | Default model `claude-opus-5-5` ($4 / $20 per M tokens). A daily briefing is roughly 3–5k tokens in, ~600 out: about **₹2–3 per day**. If you want it cheaper, `claude-haiku-5-5` would work for categorization (your call). |
| Expo / EAS | dev-client builds and the release APK, built in the cloud | free tier is enough |
| Firebase Cloud Messaging | only if server-triggered push is needed | free; defer |

The Claude call happens **only** inside the Edge Function using the official `@anthropic-ai/sdk` (npm import in Deno). The API key is stored as a Supabase secret (`ANTHROPIC_API_KEY`). The app calls the function with your user JWT, and the function verifies it.

---

## 6. Technical limitations and integration risks

| Risk | Impact | Mitigation |
|---|---|---|
| **Health Connect needs a step source.** It only stores what other apps write. | Steps show 0 | Your phone needs Google Fit, Samsung Health, Fitbit or similar writing steps to Health Connect (on Android 14+ some phones count steps natively). I will check which on your device. TRACK shows "no data source" rather than 0. |
| Health Connect + sideloaded APK | permission dialog may behave differently from Play-installed apps | verify on device in Phase 2 |
| Background execution limits (Doze, OEM battery killers, especially Xiaomi/Oppo/Vivo/Samsung) | late syncs or reminders | local scheduled notifications (reliable), opportunistic background sync, manual refresh; guide you through disabling battery optimization for TRACK |
| Android blur performance | jank on mid-range phones | real blur only on tab bar, sheets and modals; cards use translucent gradient fills + hairline chrome border. Feature flag to turn blur off. |
| Bank statements vary by bank | parser breakage | per-bank column-mapping profiles saved after the first import; preview + confirm screen before any insert |
| PDF statements (often password-protected) | hard to parse reliably | Phase 4 starts with CSV/XLSX; PDF is a later, best-effort addition |
| No consumer Account Aggregator access | no auto bank sync | stated plainly in the UI; import workflow + quick-add |
| LLM inventing facts | wrong advice | facts-only JSON input, structured output schema, every insight stores the facts it saw; numbers in the UI always come from the DB, not from Claude text |
| Supabase free-tier pause | app offline-only until resumed | daily use keeps it active; SQLite cache keeps the app readable |
| Building needs an Android SDK | local setup effort | use **EAS cloud builds** for the dev client and APK; Android Studio is optional |
| Node 26 is newer than Expo's tested range | possible tooling issues | if `create-expo-app` misbehaves, install Node 22 LTS via nvm-windows |
| Exercise "demonstration" | no licensed video source for free | short written steps for every exercise |

---

## 7. Decisions I need from you

1. **Phase order:** move Career to Phase 3?
2. **Login method:** email + password with fingerprint unlock (recommended; simplest single-user setup), or email magic link?
3. **Auto transaction capture beyond imports (optional, later):** Android's Notification Listener permission (you grant it manually in system settings) can read UPI and bank app *notifications* on-device and propose transactions for you to confirm. It is not SMS access and it does not scrape apps, but it does let TRACK see notification text. Default plan: **not built**, imports only, unless you opt in.
4. **Your phone:** model and Android version, and which app currently counts your steps.
5. **Bank(s) and card(s)** you'll import statements from, so I can build mapping profiles. Later I'll need one sample export from each (you can redact it).
6. **Career module inputs:** available time and current skill levels.

---

## 8. Development phases (order of 2026-12-21)

| # | Phase | Delivers | "Done" means |
|---|---|---|---|
| 1 | **Foundation** (accepted) | App shell, design system, sign-in and app lock, schema with RLS, offline cache and outbox | Device tests passed |
| 2 | **Fitness** | Encrypted local database, protected previews, onboarding, dashboard, planner, active workout, Health Connect steps, weight and body, food | Real steps from your phone; a workout completed in airplane mode and synced later |
| 3 | **Career** | Skills, roadmap, daily schedule, module detail with exercise and assignment, assessments, streaks, projects, resume versions, application tracker, milestone countdowns | You can run your study day from TRACK |
| 4 | **Finances** | Quick-add, transactions, categories, budgets, CSV/XLSX import with mapping, preview and duplicate detection, categorization rules, spending alerts, charts | Import a real statement, with duplicates rejected on re-import |
| 5 | **Unified Home dashboard** | Daily progress across fitness, career and finances, upcoming deadlines, daily check-in | Home reflects real rows; works offline |
| 6 | **AI coach** | Edge functions, facts builder, daily briefing, weekly review, recovery plans, dismiss / adjust feedback | Briefing cites only real facts; key never in the app bundle |
| 7 | **Notifications and polish** | Per-category preferences, scheduling, quiet hours, anti-spam caps, background sync, conflict handling, performance pass | Airplane-mode test: enter data, reconnect, everything syncs once |
| 8 | **Standalone release** | Full test pass, signed release APK via EAS | APK installed and used daily |

Each phase ends with a verification checklist and a PROGRESS_LOG entry, and I don't start the next phase until the current one is verified on your device.

---

## 9. Screen architecture

- **Auth:** Sign in → Biometric unlock (on every cold start after first login)
- **Onboarding (first run):** About you → Body & goals → Training setup (location, equipment, space, duration) → Limitations → Diet → Career (current skills, daily hours) → Notification prefs
- **Home:** greeting + date · daily progress ring (study / workout / steps / spend-within-budget) · coach briefing card (expand, dismiss, adjust) · three pillar summary cards · upcoming (deadlines, interviews, workouts) · alerts · check-in prompt
- **Fitness:** today's workout card · steps (today, week, month) · Workout detail → Live session (per-exercise sets, rest timer, skip / replace) → Summary · Body metrics & charts · PRs · History · Fitness profile
- **Finances:** month overview (income, spent, remaining, savings) · category donut · daily spend bars · alerts · Transactions (search, filter) · Add / Edit · Import wizard (pick file → map columns → preview + duplicates → confirm) · Budgets · Spending rules · Recurring / subscriptions
- **Career:** milestone countdowns · Today's study (topic, objectives, time, exercise, assignment, complete) · Roadmap (skill tracks + progress) · Module detail · Assessments · Projects · Applications pipeline (by status) · Application detail + interviews · Resumes
- **Settings:** profile · notification categories · data & sync status (queue, last sync, retry) · integrations status (Health Connect: connected / not connected / no source; imports) · export data (CSV) · sign out

---

## 10. What you must configure manually

| When | Task | Time |
|---|---|---|
| Phase 1 | Create a Supabase project (region: Mumbai `ap-south-1`); give me the **Project URL** and **anon key** (these are safe in the app). Install the Supabase CLI and run `supabase login` yourself; I'll run migrations with it. | 10 min |
| Phase 1 | In Supabase Auth: **turn off "Allow new users to sign up"**, create your single user in the dashboard, and set a strong password (you type it, never me). | 5 min |
| Phase 1 | Create an Expo account; run `npx eas login` yourself. | 5 min |
| Phase 1 | Phone: enable Developer Options + install the dev-client APK that EAS builds (link/QR). Phone and PC on the same Wi-Fi. | 10 min |
| Phase 2 | Push the new migrations, install a new development build, connect Samsung Health to Health Connect (SETUP.md §7). | 30 min, mostly waiting |
| Phase 4 | Export a statement (CSV/XLSX) from each bank or card. | varies |
| Phase 6 | Create an Anthropic API key in the Claude Console and set it with `supabase secrets set ANTHROPIC_API_KEY=...` in **your** terminal (I never see or handle it). Add billing credit; a ₹500-equivalent should last months. | 10 min |
| Phase 8 | Allow "install unknown apps" for the APK; disable battery optimization for TRACK. | 2 min |

No secrets are committed. `.env` (git-ignored) holds only `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. The service-role key and Anthropic key live only in Supabase secrets.
