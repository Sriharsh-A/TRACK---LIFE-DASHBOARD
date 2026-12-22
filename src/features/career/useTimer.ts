import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { elapsed, parseTimer, pause, resume, type Timer } from './domain/timer';
import { readTimer, writeTimer } from './repo';

/** One study timer for the whole app. Every change is saved at once. */
export function useTimer() {
  const [timer, setTimer] = useState<Timer | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(useCallback(() => {
    const load = () => void readTimer().then((t) => {
      setTimer(parseTimer(t));
      setNow(Date.now());
    }, () => undefined);
    load();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') load(); });
    return () => sub.remove();
  }, []));
  const running = !!timer && timer.since !== null;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);
  const save = async (next: Timer | null) => {
    await writeTimer(next ? JSON.stringify(next) : '');
    setTimer(next);
    setNow(Date.now());
  };
  return {
    timer, running, ms: elapsed(timer, now),
    start: (key: string, title: string) => save(timer?.key === key ? resume(timer, Date.now()) : { key, title, ms: 0, since: Date.now() }),
    pause: () => (timer ? save(pause(timer, Date.now())) : Promise.resolve()),
    clear: () => save(null),
  };
}
