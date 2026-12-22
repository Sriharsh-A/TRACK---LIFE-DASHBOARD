# TRACK: Setup guide

Everything you do by hand, in order. You enter every password and key yourself; nothing secret goes into chat or into git.

## 1. Supabase project (≈10 min)

1. Go to supabase.com → New project. Region: **South Asia (Mumbai)**. Save the database password in your password manager.
2. **Authentication → Sign In / Providers → turn OFF "Allow new users to sign up".**
3. Project Settings → API: copy the **Project URL** and the **anon / publishable key** (both are safe to put in the app).
4. In this folder, copy `.env.example` to `.env` and paste those two values **into `.env`** (leave the template as it is).

   The names must be exactly `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Supabase's "Connect" snippets may show `NEXT_PUBLIC_...` names; those are for Next.js, and Expo ignores them. After changing `.env`, stop and restart `npm start`.

## 2. Apply the database migrations (≈5 min)

Run these in a PowerShell terminal in the project folder:

```powershell
npx supabase login
```

```powershell
npx supabase link --project-ref YOUR-PROJECT-REF
```

```powershell
npx supabase db push --remote
```

`--remote` is required: Supabase CLI v3 (checked on 3.6.0) targets a local database by default, so without it your hosted project is not updated. To preview first, add `--dry-run`.

`db push` creates every table with Row Level Security and the single-owner guard.

## 3. Create your account (≈2 min)

**Do this after step 2.** The first account becomes the owner, and the database then refuses any further account.

Authentication → Users → **Add user → Create new user**. Enter your email, a strong password (12+ characters), and tick **Auto confirm user**.

Check it worked: SQL Editor → run `select * from public.app_owner;`, which should return exactly one row.

*If you created the user before running migrations, that's fine: the migration claims the earliest existing user as owner.*

## 4. Build the development app for your phone (≈20 min, mostly waiting)

The native app is built in Expo's cloud, so you don't need an Android SDK on your PC.

```powershell
npx eas-cli@latest login
```

```powershell
npx eas-cli@latest build --profile development --platform android
```

The first run asks to create an EAS project (say yes). EAS cannot write the project ID into `app.config.ts` because it is a TypeScript file, so add the ID it prints yourself:

```ts
extra: {
  eas: { projectId: 'YOUR-EAS-PROJECT-ID' },
},
```

This is already done for the current project. The ID is not a secret. When the build finishes, open the link or QR code **on your phone** and install the APK. Android will ask you to allow installs from your browser.

You only need a new development build when native dependencies change. Phase 2 needs one: see section 7. Day-to-day code changes reload instantly.

## 5. Run TRACK on your phone

Phone and PC on the same Wi-Fi:

```powershell
npm start
```

Open the TRACK dev app on your phone; it finds the dev server (or scan the QR code in the terminal).

## 6. Phase 1 test checklist

| # | Test | Expected |
|---|---|---|
| 1 | Open the app the first time | Sign-in screen, no sign-up option |
| 2 | Wrong password | "Email or password is incorrect." |
| 3 | Correct email + password | Home tab: "Connected to your database" (green) |
| 4 | Tap each of the 5 floating tabs | Each opens; unbuilt modules say which phase they arrive in |
| 5 | Settings → Fingerprint lock on; send app to background > 1 min; reopen | Lock screen; fingerprint (or PIN) unlocks |
| 6 | Force-close and reopen the app | Still signed in, asks for fingerprint |
| 7 | Settings → Data & sync | 0 waiting, 0 failed, "Everything is synced" |
| 8 | Airplane mode, reopen Home | Amber "Offline" status, app still usable |
| 9 | Try to create a second user in Supabase dashboard | Rejected: "single-user app: registration is disabled" |
| 10 | Online: Settings → Sign out | Sign-in screen at once |

### Re-test after the offline sign-out fix (2026-12-21)

Reload the app first (press `r` in the `npm start` terminal). No new APK is needed.

In airplane mode the phone cannot reach the PC, so a development build cannot reload its code. For test 13, keep Wi-Fi on for the PC connection and block the internet instead (for example, unplug the router's internet line). If you can't, skip 13: an automated test covers it.

| # | Test | Expected |
|---|---|---|
| 11 | Signed in, turn on airplane mode, Settings → Sign out | Sign-in screen at once, no error |
| 12 | Still offline, press the Android back button | Protected screens do not come back |
| 13 | Still without internet, force-close and reopen TRACK | Still the sign-in screen |
| 14 | Turn airplane mode off and wait about 10 seconds | Still the sign-in screen |
| 15 | Sign in again, wait a minute, move between tabs | You stay signed in |
| 16 | Turn on fingerprint lock, lock the app, go offline, Sign out from the lock screen | Sign-in screen at once |
| 17 | Scroll each tab to the very bottom, Settings especially | The last item sits fully above the tab bar |

The "changes not uploaded yet" warning at sign-out can't be tested on the phone yet, because Phase 1 has no screen that saves data. Automated tests cover the queue itself; the warning gets a phone test in Phase 2.

### Offline start-up tests (2026-12-21)

No new APK is needed. A development build loads its code from the PC, so for these tests the phone must reach the PC but not the internet:

1. Phone and PC on the same Wi-Fi. Turn **mobile data off** on the phone.
2. "Cut the internet" below means: unplug the router's internet cable and leave its Wi-Fi on. If the phone asks, choose to stay connected to this Wi-Fi.
3. Start the PC server with:

```powershell
npx expo start --offline
```

Full airplane mode with a closed app can only be tested with a release build, which contains its own code.

| # | Test | Expected |
|---|---|---|
| 18 | Online: sign in, fingerprint lock **on**. Force-close TRACK and leave it closed for **65 minutes** so the login expires. Cut the internet, open TRACK | Once the code has loaded, the lock screen appears within about 2 seconds. No sign-in screen, no dashboard behind it |
| 19 | Cancel the fingerprint prompt | Still locked |
| 20 | Unlock with fingerprint. Force-close, reopen, unlock with the phone PIN instead | Dashboard opens both times. Home says "Not connected" |
| 21 | Leave it open and offline for 1 minute | You are not sent to the sign-in screen |
| 22 | Reconnect the internet, keep TRACK open, wait up to 2 minutes | Home changes to "Connected to your database" without signing in |
| 23 | Settings → Fingerprint lock **off**, force-close, wait 65 minutes, cut the internet, open TRACK | It still asks for fingerprint or PIN. Turn the lock back on afterwards |
| 24 | Cut the internet, Settings → Sign out, force-close, reopen | Sign-in screen; no fingerprint prompt. After reconnecting, still the sign-in screen |
| 25 | Sign in, cut the internet. On another device with internet, open Supabase → SQL Editor and run `delete from auth.sessions;`. Reconnect the phone | Within 2 minutes: sign-in screen with "Your session was ended on the server…". Signing in again works |

Test 25 only ends logins. It does not delete your account or data.

You can do 18 and 23 back to back; the 65-minute wait is what makes the login expire.

## 7. Update the phone for Phase 2 (Fitness)

Do these in order. The first step matters: without it, fitness entries stay on the phone and show as failed uploads. They are kept, and "Retry" sends them later.

**1. Update the database.** Four migrations belong to Phase 2: the fitness tables, the exercise library, and since 22 December the adaptive training columns with 20 new exercises. They only add; your workouts and records stay as they are. The command runs only the ones that are missing.

```powershell
npx supabase db push --remote
```

**2. Make a new development build.** Encryption and Health Connect are native code. Until you install it, the old build shows "Saved data is not available" and changes nothing.

```powershell
npx eas-cli@latest build --profile development --platform android
```

**3. Install the new APK over the old app.** Do not uninstall first. Your data, including anything not uploaded yet, moves into the encrypted database at the first start.

**4. Start the dev server and open TRACK.**

```powershell
npm start
```

**5. Share steps from Samsung Health.** In Samsung Health: Settings → Health Connect → allow steps. In TRACK: Fitness → Steps → Allow step access. Names can differ between versions. If several apps count your steps, open Health Connect → Manage data → Data sources and priority, and put the one you trust first.

**Screenshots:** allowed by default, and you can turn them off in Settings. Sign-in, unlock and Finances always refuse them. For the guaranteed recent-apps protection you need a build made after `modules/track-privacy` was added (steps 2 and 3).

## 8. Phase 2 test checklist (Samsung S23)

**Security**

| # | Test | Expected |
|---|---|---|
| 1 | Open the new build for the first time | Still signed in, fingerprint asked, your data still there |
| 2 | Settings → Security | "Encrypted with SQLCipher" and a version number |
| 3 | Open recent apps while TRACK shows your weight | Blank preview, no content |
| 4 | Take a screenshot on a Fitness screen | It is saved |
| 4a | Settings → Allow screenshots **off**, try again on Fitness, then turn it back on | Refused while off, allowed again after |
| 4b | With the switch **on**, try on the Finances tab and on the unlock screen | Android refuses on both |
| 4c | With the switch **on**, repeat test 3 from a running workout, a few times | Blank preview every time. On the older build, note any time it is not |
| 5 | Leave TRACK for more than 1 minute, then return | Lock screen, with no flash of your data before it |
| 6 | Airplane mode, force-close, open TRACK | Fingerprint, then your data |
| 7 | Sign out, then sign in | Works; your data is back after syncing |
| 8 | Restart the phone, open TRACK | Works as before, no "Saved data is not available" |

**Onboarding and plan**

| # | Test | Expected |
|---|---|---|
| 9 | Fitness → Set up fitness, all 9 steps | Dashboard appears with your own numbers |
| 10 | In the last step choose a body area, then press Next without adding it | TRACK stops you and asks you to add or cancel it |
| 11 | Change units to lb, ft and back | Values convert; nothing is lost |
| 12 | Profile → add a limitation, then open a planned workout | No exercise that loads it |
| 13 | Profile → Your training: change days | The plan follows the new days |

**Workout**

| # | Test | Expected |
|---|---|---|
| 14 | **Airplane mode on.** Start today's workout | Exercises, sets and instructions appear |
| 14a | Still offline: type a weight, tap **How to**, scroll, close with X, by dragging down, by tapping above it and with Back | The sheet has all 8 parts; your weight is still there each time |
| 14b | Open **How to** during a rest | The countdown keeps running and the phone still vibrates at the end |
| 15 | Log a set | Rest countdown starts; phone vibrates at the end |
| 16 | During a rest, switch to another app for 30 seconds | Countdown is right when you return |
| 17 | Pause for a minute, then resume | The workout time did not move |
| 18 | Swap one exercise, skip another | Both are saved that way |
| 19 | Lock the phone for more than 1 minute, unlock TRACK | You return to the running workout, sets intact |
| 20 | Force-close TRACK, reopen, Fitness | The workout can be continued |
| 21 | Finish | Summary matches what you did; it appears in History |
| 22 | Airplane mode off, wait a moment | Settings: 0 waiting, 0 failed |
| 23 | Start the same workout again | "Last time" shows your sets; suggested weights are sensible |

**Adaptive training** (22 December)

| # | Test | Expected |
|---|---|---|
| 23a | Open Fitness after the update | "Health check first" appears. Old workouts and records are still in History |
| 23b | Answer the health check and "Your starting point" | The notice disappears and the week is planned again |
| 23c | Profile → Your equipment: enter your handle, bar and plates, and how you write down two dumbbells | In a workout, − and + move only between weights you can make, and the plates for each end are shown |
| 23d | Open a workout, choose 60 and then 90 min | 60: strength and cardio shown apart, 57 to 65 min. 90: a reason and a shorter option, unless your level supports it |
| 23e | Choose "Tired" | Fewer sets |
| 23f | Finish an exercise | "How was that?" appears. You can answer, or ignore it |
| 23g | Tap "It hurts", choose "Just tired", then again "It hurts" | First nothing changes. Then the exercise stops and gentler ones are offered |
| 23h | Finish. Open the profile | The exercise is under "Left out because it hurt" until you tap "Fine again" |
| 23i | Finish a complete workout and compare the times | The summary shows planned and real time. Tell me if they differ by more than 10 minutes |

**Steps**

| # | Test | Expected |
|---|---|---|
| 24 | Before allowing access | "–" for steps, never 0 or an invented number |
| 25 | Allow access, compare today with Samsung Health | About the same number; Samsung Health named as source |
| 26 | Walk a little, sync Samsung Health, pull down on Steps | Number goes up; "Last read" changes |
| 27 | Remove the permission in Health Connect, reopen Steps | TRACK says access is missing and does not crash |

If TRACK's number is much higher than Samsung Health's, note which apps Health Connect lists as step sources and tell me.

**Weight and food**

| # | Test | Expected |
|---|---|---|
| 28 | Log today's weight | Dashboard and Weight show it |
| 29 | Log yesterday's weight | A chart appears; touch it to read values |
| 30 | Type a weight 10 kg off | TRACK asks whether it is right |
| 31 | Log a common food, then your own from a packet | Totals add up; one says Estimate, the other From label |
| 32 | Set a calorie target of 900 | Refused, with the lowest allowed value |
| 33 | Scroll every fitness screen with large system text | Nothing cut off or behind the tab bar |

## 9. Automated checks (run any time)

```powershell
npm test
```

```powershell
npm run typecheck
```

```powershell
npx expo lint
```

`npm test` runs the real migrations in an embedded Postgres and checks that the anonymous role has no access, that a second identity can't read or write your data, that the integrity constraints and the offline sync engine behave as expected, that sign-out works online and offline, that offline start-up, expired logins and revoked sessions are handled safely, that the local database is encrypted, that every exercise has complete instructions which open from each How to button without disturbing the workout, that screenshots are refused where they must be, that the workout planner, body, food and step rules are right, and that none of the 18 findings in `docs/FITNESS_AUDIT.md` can return. For Career it checks every planned task and quiz, the planning rules, real entries through the real screens, and the migration on a database with older rows.

## 10. Update and test Phase 3 (Career)

**Update.** Run the migration first. Without it, Career entries stay on the phone and TRACK reports a sync problem. It only adds tables and columns.

```powershell
npx supabase db push --remote
```

Then restart the server and reload TRACK. No new build is needed.

```powershell
npm start
```

**Checklist (Samsung S23).** The Phase 2 tests in section 8 are still open and are not replaced by these.

| # | Test | Expected |
|---|---|---|
| 1 | Open Fitness and its history after the update | Everything is as before |
| 2 | Career → Set up career. Press Next with no date | TRACK asks for at least one date |
| 3 | Finish the four steps with your own dates and hours | The countdown and today's tasks appear and fit your hours |
| 4 | Plan → Target dates: enter a date two weeks away | TRACK says it does not fit and what it would take. Your days are not overloaded. Set your real date again |
| 5 | Roadmap → a skill you know → skill test | Modules you know are skipped, the others stay |
| 6 | **Airplane mode on.** Open a task, start the timer, switch apps for a minute | The time is right when you return |
| 7 | Force-close TRACK while the timer runs, open it again | The timer still counts |
| 8 | Press Finish without ticking the criteria | Refused. After ticking and entering minutes it is saved |
| 9 | Take a check with one mistake, then one with several | First passed. Then the weak points come back in the plan |
| 10 | A task → Not today | It leaves today and returns from tomorrow |
| 11 | Plan → change today's minutes | Today's tasks change to fit |
| 12 | Material → open a link (online) | It opens in your browser. Returning asks for the lock only after 1 minute |
| 13 | Projects → add one you already finished | It counts, without starting again |
| 14 | Review → add a card, then review it | It returns on a later day |
| 15 | Applications → add a job, set it to Applied, add an interview in two days | The day is stamped, and preparation appears in today's plan |
| 16 | Interviews → Next question, answer aloud, mark it | The count for today goes up |
| 17 | Resume → add a version with a link, tick the checklist, open the file | All of it is kept, and the file opens |
| 18 | Progress | Hours, checks and applications match what you did |
| 19 | Airplane mode off, wait a moment | Settings: 0 waiting, 0 failed |
| 20 | Sign out, sign in | Your career plan is back, and setup is not asked again |
| 21 | Home | Career shows how many of today's tasks are done |
| 22 | Large system text, and the Back button on every Career screen | Nothing is cut off. Back never closes TRACK by surprise |
| 23 | Next day | New tasks. What you did not finish has moved forward |

## Later phases (not needed yet)

- **Phase 6 (AI coach):** create an Anthropic API key, then run `npx supabase secrets set ANTHROPIC_API_KEY=...` in your own terminal.
- **Phase 8 (release APK):** add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` as EAS environment variables (`npx eas-cli env:create`), because `.env` is not uploaded to cloud builds.
