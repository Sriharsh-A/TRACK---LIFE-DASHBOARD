import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { asRole, createTestDb, INTRUDER, OWNER } from './harness';

let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
  await db.query(`insert into auth.users (id, email) values ($1, 'owner@example.test')`, [OWNER]);
});

const count = async (sql: string, params: unknown[] = []) => Number(((await db.query<{ n: number }>(sql, params)).rows[0]?.n) ?? 0);

describe('single-owner account model', () => {
  it('makes the first auth user the owner', async () => {
    const r = await db.query<{ user_id: string }>('select user_id from public.app_owner');
    expect(r.rows).toEqual([{ user_id: OWNER }]);
  });

  it('refuses to create any second auth user', async () => {
    await expect(db.query(`insert into auth.users (id, email) values ($1, 'x@example.test')`, [INTRUDER])).rejects.toThrow(/single-user/);
  });

  it('does not let the owner change ownership through the API', async () => {
    await asRole(db, 'authenticated', OWNER, async () => {
      await expect(db.query(`insert into public.app_owner (singleton, user_id) values (true, $1)`, [OWNER])).rejects.toThrow();
      const r = await db.query('delete from public.app_owner');
      expect(r.affectedRows ?? 0).toBe(0);
    });
    expect(await count('select count(*)::int as n from public.app_owner')).toBe(1);
  });
});

describe('row level security', () => {
  it('has RLS enabled on every table in the public schema', async () => {
    const r = await db.query<{ relname: string }>(`
      select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
    expect(r.rows.map((x) => x.relname)).toEqual([]);
  });

  it('gives the anonymous role no access at all', async () => {
    await asRole(db, 'anon', null, async () => {
      for (const table of ['profiles', 'transactions', 'categories', 'coach_insights', 'app_owner']) {
        await expect(db.query(`select * from public.${table}`)).rejects.toThrow(/permission denied/);
      }
    });
  });

  it('lets the owner create and read their own rows', async () => {
    await asRole(db, 'authenticated', OWNER, async () => {
      await db.query(`insert into public.profiles (display_name) values ('Owner')`);
      await db.query(
        `insert into public.transactions (occurred_on, amount_paise, direction, merchant, dedupe_hash)
         values ('2026-12-09', 24900, 'out', 'Swiggy', 'h1')`,
      );
      expect(await count('select count(*)::int as n from public.profiles')).toBe(1);
      expect(await count('select count(*)::int as n from public.transactions')).toBe(1);
      const r = await db.query<{ user_id: string }>('select user_id from public.profiles');
      expect(r.rows[0]?.user_id).toBe(OWNER); // defaulted from auth.uid()
    });
  });

  describe('a second signed-in identity (sign-up bypassed)', () => {
    beforeAll(async () => {
      // Simulate the worst case: someone obtains a valid JWT for a different user.
      await db.exec('alter table auth.users disable trigger track_guard_single_user');
      await db.query(`insert into auth.users (id, email) values ($1, 'intruder@example.test')`, [INTRUDER]);
      await db.exec('alter table auth.users enable trigger track_guard_single_user');
    });

    it('is not the owner', async () => {
      expect(await count('select count(*)::int as n from public.app_owner where user_id = $1', [INTRUDER])).toBe(0);
    });

    it("cannot read the owner's data", async () => {
      await asRole(db, 'authenticated', INTRUDER, async () => {
        expect(await count('select count(*)::int as n from public.profiles')).toBe(0);
        expect(await count('select count(*)::int as n from public.transactions')).toBe(0);
        expect(await count('select count(*)::int as n from public.categories')).toBe(0);
      });
    });

    it('cannot write rows for itself or for the owner', async () => {
      await asRole(db, 'authenticated', INTRUDER, async () => {
        await expect(db.query(`insert into public.daily_checkins (checkin_date, mood) values ('2026-12-10', 3)`)).rejects.toThrow(/row-level security/);
        await expect(
          db.query(`insert into public.daily_checkins (user_id, checkin_date, mood) values ($1, '2026-12-10', 3)`, [OWNER]),
        ).rejects.toThrow(/row-level security/);
      });
    });

    it("cannot modify or delete the owner's rows", async () => {
      await asRole(db, 'authenticated', INTRUDER, async () => {
        const u = await db.query(`update public.transactions set amount_paise = 1`);
        const d = await db.query(`delete from public.profiles`);
        expect(u.affectedRows ?? 0).toBe(0);
        expect(d.affectedRows ?? 0).toBe(0);
      });
      expect(await count(`select count(*)::int as n from public.transactions where amount_paise = 24900`)).toBe(1);
    });
  });
});

describe('reference data', () => {
  it('shows the built-in categories to the owner', async () => {
    await asRole(db, 'authenticated', OWNER, async () => {
      expect(await count(`select count(*)::int as n from public.categories where user_id is null and kind = 'expense'`)).toBe(10);
    });
  });

  it('does not let the owner alter built-in rows, but allows custom ones', async () => {
    await asRole(db, 'authenticated', OWNER, async () => {
      const u = await db.query(`update public.categories set name = 'hacked' where user_id is null`);
      expect(u.affectedRows ?? 0).toBe(0);
      await db.query(`insert into public.categories (slug, name, kind) values ('pets', 'Pets', 'expense')`);
      expect(await count(`select count(*)::int as n from public.categories where slug = 'pets'`)).toBe(1);
    });
  });
});

describe('data integrity', () => {
  it('rejects duplicate imported transactions by hash', async () => {
    await asRole(db, 'authenticated', OWNER, async () => {
      await expect(
        db.query(`insert into public.transactions (occurred_on, amount_paise, direction, dedupe_hash) values ('2026-12-09', 24900, 'out', 'h1')`),
      ).rejects.toThrow(/duplicate key/);
    });
  });

  it('rejects non-positive money amounts and invalid enums', async () => {
    await asRole(db, 'authenticated', OWNER, async () => {
      await expect(db.query(`insert into public.transactions (occurred_on, amount_paise, direction) values ('2026-12-09', 0, 'out')`)).rejects.toThrow(/check constraint/);
      await expect(db.query(`insert into public.transactions (occurred_on, amount_paise, direction) values ('2026-12-09', 100, 'sideways')`)).rejects.toThrow(/check constraint/);
    });
  });

  it('maintains updated_at on update', async () => {
    await asRole(db, 'authenticated', OWNER, async () => {
      const before = await db.query<{ updated_at: string }>(`select updated_at from public.profiles`);
      await db.query(`update public.profiles set display_name = 'Owner 2'`);
      const after = await db.query<{ updated_at: string }>(`select updated_at from public.profiles`);
      expect(new Date(after.rows[0]!.updated_at).getTime()).toBeGreaterThanOrEqual(new Date(before.rows[0]!.updated_at).getTime());
    });
  });

  it('accepts an idempotent re-upsert of the same client-generated id (offline retry)', async () => {
    await asRole(db, 'authenticated', OWNER, async () => {
      const id = '33333333-3333-4333-8333-333333333333';
      const sql = `insert into public.daily_checkins (id, checkin_date, mood) values ($1, '2026-12-08', 4)
                   on conflict (id) do update set mood = excluded.mood`;
      await db.query(sql, [id]);
      await db.query(sql, [id]);
      expect(await count(`select count(*)::int as n from public.daily_checkins where id = $1`, [id])).toBe(1);
    });
  });
});
