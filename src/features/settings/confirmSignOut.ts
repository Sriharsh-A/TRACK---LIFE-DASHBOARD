import { Alert } from 'react-native';
import { getDb } from '@/data/sqlite/db';
import { outboxCounts } from '@/data/sync/sqliteOutbox';
import { useAuth } from '@/stores/authStore';

async function signOut() {
  const problem = await useAuth.getState().signOut();
  if (problem) Alert.alert('Sign-out problem', problem);
}

/** Sign out, first saying what happens to changes that have not been uploaded yet. */
export async function confirmSignOut(): Promise<void> {
  // If the queue cannot be read, still allow sign-out: it never deletes queued changes.
  const waiting = await getDb()
    .then(outboxCounts)
    .then((c) => c.pending + c.failed)
    .catch(() => 0);
  if (waiting === 0) return signOut();
  Alert.alert(
    waiting === 1 ? '1 change not uploaded yet' : `${waiting} changes not uploaded yet`,
    'Nothing will be deleted. These changes stay on this phone and upload after you sign in again. Do not uninstall TRACK or clear its data before then.',
    [
      { text: 'Stay signed in', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ],
  );
}
