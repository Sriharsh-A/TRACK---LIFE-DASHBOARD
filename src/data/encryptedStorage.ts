import * as SecureStore from 'expo-secure-store';
import Storage from 'expo-sqlite/kv-store';
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import { utf8Decode, utf8Encode } from '@/lib/utf8';

/**
 * Storage adapter for the Supabase session.
 *
 * The session (access + refresh token) can exceed what the Android Keystore-backed
 * SecureStore comfortably holds, so we follow Supabase's recommended pattern:
 * a random AES-256-GCM key lives in SecureStore (hardware-backed, never leaves the
 * device), and the encrypted session lives in the SQLite key-value store.
 */
const KEY_NAME = 'track.session-key.v1';
const PREFIX = 'enc:';

let keyPromise: Promise<AESEncryptionKey> | null = null;

function getKey(): Promise<AESEncryptionKey> {
  if (!keyPromise) {
    keyPromise = (async () => {
      const existing = await SecureStore.getItemAsync(KEY_NAME);
      if (existing) return AESEncryptionKey.import(existing, 'hex');
      const key = await AESEncryptionKey.generate();
      await SecureStore.setItemAsync(KEY_NAME, await key.encoded('hex'), {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
      return key;
    })().catch((err) => {
      keyPromise = null;
      throw err;
    });
  }
  return keyPromise;
}

export const encryptedStorage = {
  async getItem(name: string): Promise<string | null> {
    const stored = await Storage.getItemAsync(PREFIX + name);
    if (!stored) return null;
    try {
      const key = await getKey();
      const plain = await aesDecryptAsync(AESSealedData.fromCombined(stored), key, { output: 'bytes' });
      return utf8Decode(plain as Uint8Array);
    } catch {
      // Key was lost (app data partially cleared). The ciphertext is useless; drop it
      // so the user is asked to sign in again rather than being stuck.
      await Storage.removeItemAsync(PREFIX + name);
      return null;
    }
  },
  async setItem(name: string, value: string): Promise<void> {
    const key = await getKey();
    const sealed = await aesEncryptAsync(utf8Encode(value), key);
    await Storage.setItemAsync(PREFIX + name, (await sealed.combined('base64')) as string);
  },
  async removeItem(name: string): Promise<void> {
    await Storage.removeItemAsync(PREFIX + name);
  },
};
