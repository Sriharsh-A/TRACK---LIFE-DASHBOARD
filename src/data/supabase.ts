import { AppState } from 'react-native';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env, getConfigProblem } from '@/config/env';
import { encryptedStorage } from './encryptedStorage';

let client: SupabaseClient | null = null;

/** Where the auth client keeps its session. Same as the supabase-js default, so existing logins survive. */
export function sessionStorageKey(): string {
  const projectRef = env.supabaseUrl.replace(/^https?:\/\//, '').split(/[./:]/)[0];
  return `sb-${projectRef}-auth-token`;
}

/** Single Supabase client. Throws if configuration is missing (callers gate on getConfigProblem()). */
export function supabase(): SupabaseClient {
  if (client) return client;
  const problem = getConfigProblem();
  if (problem) throw new Error(problem);
  client = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      storage: encryptedStorage,
      storageKey: sessionStorageKey(),
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  // Only refresh tokens while the app is in the foreground (Supabase RN guidance).
  AppState.addEventListener('change', (state) => {
    if (!client) return;
    if (state === 'active') client.auth.startAutoRefresh();
    else client.auth.stopAutoRefresh();
  });
  return client;
}
