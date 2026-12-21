import * as LocalAuthentication from 'expo-local-authentication';

/** 'available' includes phones with only a PIN, pattern or password: those can unlock TRACK too. */
export type BiometricAvailability = 'available' | 'no-screen-lock';

export async function getBiometricAvailability(): Promise<BiometricAvailability> {
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  return level === LocalAuthentication.SecurityLevel.NONE ? 'no-screen-lock' : 'available';
}

export async function authenticate(prompt = 'Unlock TRACK'): Promise<{ ok: true } | { ok: false; reason: string }> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: prompt,
      cancelLabel: 'Cancel',
      // Allow device PIN as fallback so a failed sensor never locks you out of your own data.
      disableDeviceFallback: false,
      biometricsSecurityLevel: 'strong',
    });
    if (result.success) return { ok: true };
    return { ok: false, reason: result.error };
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : 'unknown' };
  }
}
