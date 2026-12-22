import { useEffect } from 'react';
import { Easing, useSharedValue, withTiming } from 'react-native-reanimated';
import { motion } from './theme';

export const clamp = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

/** Moves from the old value to the new one, starting at zero. */
export function useProgress(value: number, duration: number = motion.slow) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withTiming(clamp(value), { duration, easing: Easing.out(Easing.cubic) }));
  }, [p, value, duration]);
  return p;
}
