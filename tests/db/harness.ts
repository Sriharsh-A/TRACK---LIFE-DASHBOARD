import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';

/**
 * Runs the real Supabase migrations inside an in-process Postgres (PGlite) with a
 * minimal stand-in for Supabase's auth schema and roles. This lets us prove the
 * Row Level Security rules without Docker or a cloud project.
 */
const SUPABASE_SHIM = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (
    id uuid primary key,
    email text,
    created_at timestamptz not null default now()
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  -- Supabase grants table privileges to API roles by default; RLS is the real gate.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`;

export const OWNER = '11111111-1111-4111-8111-111111111111';
export const INTRUDER = '22222222-2222-4222-8222-222222222222';

/** Runs every migration, or only those from `from` up to, not including, `before`. */
export async function migrate(db: PGlite, { from = '', before = '~' } = {}): Promise<void> {
  const dir = path.resolve(__dirname, '../../supabase/migrations');
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql') && f >= from && f < before).sort()) {
    await db.exec(readFileSync(path.join(dir, file), 'utf8'));
  }
}

export async function createTestDb(before?: string): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SUPABASE_SHIM);
  await migrate(db, { before });
  return db;
}

/** Run `fn` as an API role, optionally with a signed-in user id (like a JWT `sub`). */
export async function asRole<T>(db: PGlite, role: 'anon' | 'authenticated', userId: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`select set_config('request.jwt.claim.sub', '${userId ?? ''}', false); set role ${role};`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  }
}
