import type { AuthStatus } from './authStore';

export type Access = 'resolving' | 'misconfigured' | 'sign-in' | 'unlock' | 'app';

/** The only place that decides which screens may be shown. Protected content needs exactly 'app'. */
export function accessFor(status: AuthStatus, locked: boolean): Access {
  if (status === 'loading') return 'resolving';
  if (status === 'misconfigured') return 'misconfigured';
  if (status !== 'signed-in') return 'sign-in';
  return locked ? 'unlock' : 'app';
}
