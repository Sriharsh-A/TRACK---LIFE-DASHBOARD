import type { SupabaseClient } from '@supabase/supabase-js';
import type { Remote, RemoteError } from './engine';

function toRemoteError(error: { message: string; code?: string } | null, status: number): RemoteError | null {
  if (!error) return null;
  // supabase-js reports network failures with status 0 / no code.
  return { message: error.message, code: error.code || undefined, status };
}

export function createSupabaseRemote(client: SupabaseClient): Remote {
  return {
    async upsert(table, rows) {
      // defaultToNull: false → columns missing from a row use their DB default
      // (e.g. user_id = auth.uid()) instead of being forced to NULL in bulk upserts.
      const { error, status } = await client.from(table).upsert(rows, { onConflict: 'id', defaultToNull: false });
      return toRemoteError(error, status);
    },
    async update(table, id, patch) {
      const { data, error, status } = await client.from(table).update(patch).eq('id', id).select('id');
      if (error) return toRemoteError(error, status);
      if (!data || data.length === 0) {
        return { message: `Row ${id} not found in ${table} (it may never have synced).`, code: 'TRACK_NO_ROW', status };
      }
      return null;
    },
  };
}
