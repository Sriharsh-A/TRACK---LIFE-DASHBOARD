import type { TextStyle } from 'react-native';

/**
 * TRACK design tokens: athletic luxury × minimal brutalism.
 *
 * Black, white and one accent. Lime marks three things only: the main action on a screen,
 * progress you made, and what is active now. Everything else is white or grey.
 * Every colour, size and shadow in the app comes from this file.
 */
export const colors = {
  background: '#090909',
  surface: '#141414',
  raised: '#242424',
  accent: '#C6FF00',
  /** Text and icons on lime or white. */
  ink: '#090909',
  textPrimary: '#F5F5F5',
  textSecondary: '#929292',
  /** Least important text. Still 4.5:1 on background and surface; do not use it on raised. */
  textMuted: '#808080',
  success: '#C6FF00',
  warning: '#FFB020',
  danger: '#FF6257',

  /** Hairlines between sections, and stronger outlines around controls. */
  line: 'rgba(245, 245, 245, 0.10)',
  lineStrong: 'rgba(245, 245, 245, 0.24)',
  /** The unfilled part of a gauge or chart. */
  track: '#2E2E2E',
  inputFill: '#0E0E0E',
  accentSoft: 'rgba(198, 255, 0, 0.12)',
  scrim: 'rgba(0, 0, 0, 0.78)',
} as const;

export const gradients = {
  /** Light falling on the top of a surface. */
  sheen: ['rgba(255,255,255,0.055)', 'rgba(255,255,255,0)'] as const,
  /** Content fading out behind the tab bar. */
  fade: ['rgba(9,9,9,0)', colors.background] as const,
  glow: ['rgba(198,255,0,0)', 'rgba(198,255,0,0.20)'] as const,
};

/** Shadows are drawn by React Native itself. Android 9 shows no inset edge; everything else is the same. */
export const shadows = {
  surface: 'inset 0px 1px 0px rgba(255,255,255,0.09), 0px 14px 28px rgba(0,0,0,0.45)',
  raised: 'inset 0px 1px 0px rgba(255,255,255,0.14), 0px 6px 14px rgba(0,0,0,0.35)',
  action: 'inset 0px 1px 0px rgba(255,255,255,0.55), 0px 4px 22px rgba(198,255,0,0.16)',
  active: '0px 0px 12px rgba(198,255,0,0.45)',
  sheet: 'inset 0px 1px 0px rgba(255,255,255,0.16), 0px -18px 40px rgba(0,0,0,0.6)',
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
  huge: 64,
} as const;

/** Tight corners. Nothing in TRACK is a pill or a circle. */
export const radius = {
  xs: 2,
  sm: 4,
  md: 6,
  lg: 8,
} as const;

export const fonts = {
  display: 'SpaceGrotesk_700Bold',
  displayMedium: 'SpaceGrotesk_500Medium',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
} as const;

const tabular: Pick<TextStyle, 'fontVariant'> = { fontVariant: ['tabular-nums'] };

/** Space Grotesk speaks: headings and numbers. Inter explains: everything you read. */
export const type = {
  /** One per screen at most: the number the screen is about. */
  hero: { fontFamily: fonts.display, fontSize: 104, lineHeight: 104, letterSpacing: -5, ...tabular },
  /** One per screen at most: the sentence the screen is about. */
  poster: { fontFamily: fonts.display, fontSize: 60, lineHeight: 58, letterSpacing: -2.6 },
  display: { fontFamily: fonts.display, fontSize: 40, lineHeight: 42, letterSpacing: -1.4 },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, letterSpacing: -0.8 },
  heading: { fontFamily: fonts.display, fontSize: 19, lineHeight: 24, letterSpacing: -0.3 },
  metric: { fontFamily: fonts.display, fontSize: 44, lineHeight: 48, letterSpacing: -1.8, ...tabular },
  number: { fontFamily: fonts.displayMedium, fontSize: 17, lineHeight: 22, letterSpacing: -0.2, ...tabular },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16, ...tabular },
} satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;

/** Larger type already reads well, so it grows less with Android's font size setting. */
export const maxFontScale: Partial<Record<TypeVariant, number>> = { hero: 1, poster: 1.1, display: 1.2, metric: 1.15 };

export const motion = {
  fast: 140,
  normal: 260,
  slow: 700,
} as const;

/** Height of the tab bar, without the space for Android's navigation bar. */
export const TAB_BAR_HEIGHT = 62;
