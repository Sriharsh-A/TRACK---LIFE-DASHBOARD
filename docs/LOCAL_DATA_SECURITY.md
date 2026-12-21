# Local data security

**Status (2026-12-21): encryption is built and tested on the PC. It still has to be confirmed on the phone** (SETUP.md §8, tests 1 to 8). Finances (Phase 4) must not start before that.

## What protects the data on the phone

| Data | Where | Protection |
|---|---|---|
| Saved rows and unsynced changes | `track-secure.db` | Whole file encrypted with SQLCipher |
| Database key | SecureStore | 256 random bits, made on the phone, wrapped by the Android Keystore. Never uploaded or logged |
| Login session | SQLite key-value store | AES-256-GCM with its own, separate key |
| App lock on/off | SQLite key-value store | Plain text, not sensitive |

## How the encryption behaves

- **No silent plain text.** TRACK checks that SQLCipher is present before it writes. An older build without it shows an explanation and stores nothing.
- **It checks itself.** Each time the database is opened, TRACK also tries to read the file without the key. If that works, it stops.
- **Phase 1 data moves across once.** Rows and waiting changes are copied into the encrypted database in one step. The old file is deleted only after that.
- **A missing key is never replaced silently.** TRACK explains what happened and offers to start again from the server. Only changes that were never uploaded are lost, and you confirm first.
- **A temporary Keystore fault deletes nothing.** It offers "Try again".

## Screens and previews

- Screenshots, the recent-apps preview and sign-in privacy are three separate rules:

| Rule | How it works |
|---|---|
| Screenshots | Settings → Allow screenshots, on by default. Covers Home, Fitness, Career and Settings |
| Always private | Sign-in, unlock, Finances and any screen not listed in `src/stores/screenPolicy.ts` refuse screenshots, whatever the switch says |
| Recent-apps preview | Android 13+ leaves it empty through the small native module `modules/track-privacy`, without blocking screenshots |

- **Builds made before that module** hide the preview differently: TRACK blocks capture as soon as it loses the focus. Android could take the preview a moment earlier, so this is best effort until the next build.
- While TRACK is in the background, an opaque cover hides everything. It lifts only after TRACK has decided whether to lock, so content cannot flash first.
- A running workout survives the lock. After unlocking you return to it.

## Who can read the data

| Situation | Result |
|---|---|
| Another normal app | Blocked by Android's sandbox |
| Phone lost and switched off | Protected by Android and by TRACK |
| Someone holding your unlocked phone | Blocked by TRACK's lock screen |
| USB debugging with the **development** build | File is unreadable without the key; a debug build can still be made to reveal the key |
| Rooted phone or malware with root | Harder, not impossible |
| Google backup or phone transfer | Not included |

Use a release build for daily use once real financial data exists (Phase 8).

## Rules for later code

- Never use `withExclusiveTransactionAsync`: it opens a second connection without the key. Use `inTransaction` in `src/data/sqlite/write.ts`.
- Never open the database anywhere except `src/data/sqlite/db.ts`.
- Every new route must sit inside a guard in `src/app/_layout.tsx`. `tests/auth/routes.test.ts` checks this.
- A new area of the app is private until it is added to the list in `screenPolicy.ts`. Never add Finances. When Home starts to show money (Phase 5), take `index` off the list or hide the amounts.
- Use `BottomSheet`, not React Native's `Modal`: a Modal is a separate window that the background cover does not reach.
