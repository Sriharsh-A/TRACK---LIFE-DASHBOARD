import * as SecureStore from 'expo-secure-store';
import Storage from 'expo-sqlite/kv-store';
import { getRandomBytesAsync } from 'expo-crypto';

/**
 * The local database key: 256 random bits, created on this phone, kept in SecureStore
 * (encrypted by the Android Keystore), never uploaded, logged or backed up. It is separate
 * from the key that protects the login session.
 */
const KEY_NAME = 'track.db-key.v1';
/** Set once an encrypted database exists, so a missing key is noticed instead of replaced. */
const CREATED_FLAG = 'track.db-encrypted';

export type DbProblem = 'no-encryption' | 'key-lost' | 'key-unavailable' | 'unreadable' | 'not-encrypted';

export class LocalDatabaseError extends Error {
  constructor(readonly problem: DbProblem, detail?: string) {
    super(detail ? `${problem}: ${detail}` : problem);
    this.name = 'LocalDatabaseError';
  }
}

export async function loadDbKey(): Promise<string> {
  let key: string | null;
  try {
    key = await SecureStore.getItemAsync(KEY_NAME);
  } catch {
    throw new LocalDatabaseError('key-unavailable');
  }
  if (key) return key;
  // Creating a new key now would make the existing data look corrupted.
  if (Storage.getItemSync(CREATED_FLAG)) throw new LocalDatabaseError('key-lost');
  const bytes = await getRandomBytesAsync(32);
  key = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(KEY_NAME, key, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  // Never write data with a key that cannot be read back.
  if ((await SecureStore.getItemAsync(KEY_NAME)) !== key) throw new LocalDatabaseError('key-unavailable');
  return key;
}

export function markDbCreated(): void {
  Storage.setItemSync(CREATED_FLAG, '1');
}

export async function forgetDbKey(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY_NAME);
  Storage.removeItemSync(CREATED_FLAG);
}
