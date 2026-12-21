// EXPO_PUBLIC_* variables are inlined at build time. They must be referenced
// with the full `process.env.EXPO_PUBLIC_X` expression for inlining to work.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const env = {
  supabaseUrl,
  supabaseAnonKey,
};

/** Returns a human-readable problem, or null when configuration looks valid. */
export function getConfigProblem(): string | null {
  if (!supabaseUrl || !supabaseAnonKey) {
    return 'Supabase is not configured. Create a .env file from .env.example, then restart the dev server.';
  }
  if (!/^https:\/\/.+/.test(supabaseUrl)) {
    return 'EXPO_PUBLIC_SUPABASE_URL must be an https:// URL.';
  }
  return null;
}
