import { useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import { message } from '@/features/fitness/labels';
import type { TaskInput } from './repo';
import { describeTask } from './domain/tasks';
import type { CareerData } from './domain/types';

export { taskHref } from './domain/href';

/** Runs a change and shows what went wrong, if anything. */
export function useAction() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (task: () => Promise<unknown>, then?: () => void) => {
    if (busy) return;
    setBusy(true);
    try {
      await task();
      setError(null);
      then?.();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  return { error, setError, busy, run };
}

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/career'));

export function confirm(title: string, text: string, action: string, then: () => void) {
  Alert.alert(title, text, [{ text: 'Cancel', style: 'cancel' }, { text: action, style: 'destructive', onPress: then }]);
}

/** Opens a website in the browser. Only web addresses. */
export function openLink(url: string) {
  const fail = () => Alert.alert('This link did not open', url);
  if (!/^https?:\/\//i.test(url)) return fail();
  void Linking.openURL(url).catch(fail);
}

/** What is stored when a task is finished, moved or skipped. Uses the full estimate, not today's part. */
export function inputFor(key: string, data: CareerData): TaskInput {
  const t = describeTask(key, data);
  if (!t) throw new Error('This task no longer exists.');
  return { key: t.key, kind: t.kind, title: t.title, minutes: t.estimate, skill: t.skill };
}
