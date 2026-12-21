import type { ReactNode } from 'react';
import * as Web from 'react-native-web';

/**
 * Stand-ins for native modules, so tests can render the real screens and press the real buttons.
 * react-native-web draws them; only animation, gestures, haptics and icons are left out.
 */
const Pass = ({ children, style }: { children?: ReactNode; style?: unknown }) => <Web.View style={style as never}>{children}</Web.View>;
const Nothing = () => null;

export const back: (() => boolean)[] = [];
export const reactNative = {
  ...Web,
  BackHandler: {
    addEventListener: (_: string, fn: () => boolean) => {
      back.push(fn);
      return { remove: () => void back.splice(back.indexOf(fn), 1) };
    },
  },
};
export const reanimated = {
  default: { View: Pass, createAnimatedComponent: () => Nothing },
  FadeInDown: { duration: () => ({ delay: () => undefined }) },
  useSharedValue: (v: number) => ({ get: () => v, set: () => undefined }),
  useAnimatedStyle: () => ({}),
  useAnimatedProps: () => ({}),
  useReducedMotion: () => true,
  Easing: { out: () => undefined, cubic: undefined },
  /** Animations end at once. */
  withTiming: (v: number, _config?: unknown, done?: (finished: boolean) => void) => {
    done?.(true);
    return v;
  },
};
export const gestures = { GestureDetector: ({ children }: { children: ReactNode }) => children, usePanGesture: () => ({}) };
export const svg = { default: Nothing, Svg: Nothing, Circle: Nothing, Path: Nothing, Rect: Nothing, Line: Nothing, Defs: Nothing, LinearGradient: Nothing, RadialGradient: Nothing, Stop: Nothing, G: Nothing, Text: Nothing };
export const haptics = { selectionAsync: async () => undefined, impactAsync: async () => undefined, notificationAsync: async () => undefined, ImpactFeedbackStyle: {}, NotificationFeedbackType: {} };
export const gradient = { LinearGradient: Nothing };
export const safeArea = { useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
