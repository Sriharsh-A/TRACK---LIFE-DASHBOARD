# Environment variables and secrets

## In the app (`.env`, git-ignored; public by design)

| Variable | Where from | Notes |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | `https://<ref>.supabase.co` |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API | anon / publishable key; useless without RLS-approved login |

The prefix must be `EXPO_PUBLIC_`. Next.js-style `NEXT_PUBLIC_*` names are ignored by Expo. Real values go in `.env`, never in `.env.example`.

`EXPO_PUBLIC_*` values are compiled into the app, so **never** put a secret in one.

For cloud release builds (Phase 8), set the same two as EAS environment variables, because `.env` is not uploaded.

## Server-side only (Supabase Edge Function secrets, Phase 6)

| Secret | Purpose | Default |
|---|---|---|
| `ANTHROPIC_API_KEY` | Claude API, used only inside Edge Functions | none; you set it |
| `COACH_MODEL` | Claude model used by the coach | `claude-opus-5-5` |

Set with `npx supabase secrets set NAME=value` in your own terminal.

### Model choice (verified 2026-12-10 against Anthropic's live docs)

| Model | ID | Input / output per 1M tokens |
|---|---|---|
| Claude Opus 5.5 | `claude-opus-5-5` | $4 / $20 |
| Claude Sonnet 5.5 | `claude-sonnet-5-5` | $2 / $10 |
| Claude Haiku 5.5 | `claude-haiku-5-5` | from $0.10 / $0.50 |

Default: `claude-opus-5-5`, which Anthropic recommends as the starting point for most workloads. A daily briefing (~4k tokens in, ~600 out) costs about $0.03 (≈ ₹2–3). Change models by updating `COACH_MODEL`; the model name is read in one place (the Edge Function config), never hardcoded across the app. Re-check prices before Phase 6.

## Never

- Service-role key in the app or in `.env`
- Anthropic key anywhere except Supabase secrets
- Any secret committed to git
