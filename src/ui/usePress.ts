import { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { motion } from './theme';

/** Buttons sink a little under the thumb and come back. Android's "remove animations" setting is respected. */
export function usePress(depth = 0.03) {
  const down = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 1 - down.get() * depth }] }));
  return {
    style,
    handlers: {
      onPressIn: () => down.set(withTiming(1, { duration: 70 })),
      onPressOut: () => down.set(withTiming(0, { duration: motion.fast })),
    },
  };
}
