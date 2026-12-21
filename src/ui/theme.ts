// TRACK design tokens: Chrome × Electric Blue × Liquid Glass.
// Every colour/size in the app should come from here.

export const colors = {
  background: '#05080D',
  backgroundDeep: '#020408',
  surface: '#0C1422',
  surfaceRaised: '#111C2E',
  primary: '#287BFF',
  electric: '#56B4FF',
  chrome: '#C9D4E2',
  textPrimary: '#F4F7FC',
  textSecondary: '#8494AA',
  textMuted: '#5C6B80',
  success: '#3DD9A0',
  warning: '#FFB547',
  danger: '#FF5C70',

  // Glass layers (translucent fills over the background gradient)
  glassFillTop: 'rgba(28, 44, 70, 0.62)',
  glassFillBottom: 'rgba(12, 20, 34, 0.50)',
  glassBorder: 'rgba(201, 212, 226, 0.10)',
  glassHighlight: 'rgba(201, 212, 226, 0.22)',
  glassPressed: 'rgba(86, 180, 255, 0.08)',
  inputFill: 'rgba(8, 14, 24, 0.70)',
} as const;

export const gradients = {
  background: ['#071022', '#05080D', '#020408'] as const,
  primary: ['#56B4FF', '#287BFF'] as const,
  glass: [colors.glassFillTop, colors.glassFillBottom] as const,
  chromeEdge: ['rgba(201,212,226,0)', 'rgba(201,212,226,0.35)', 'rgba(201,212,226,0)'] as const,
};

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

export const fonts = {
  displayBold: 'Sora_700Bold',
  displaySemi: 'Sora_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
} as const;

// Minimum body size 15 to stay readable; captions never below 12.
export const type = {
  display: { fontFamily: fonts.displayBold, fontSize: 32, lineHeight: 38, letterSpacing: -0.6 },
  title: { fontFamily: fonts.displaySemi, fontSize: 24, lineHeight: 30, letterSpacing: -0.3 },
  heading: { fontFamily: fonts.displaySemi, fontSize: 18, lineHeight: 24, letterSpacing: -0.1 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18, letterSpacing: 0.2 },
  caption: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16, letterSpacing: 0.2 },
  metric: { fontFamily: fonts.displayBold, fontSize: 28, lineHeight: 32, letterSpacing: -0.5 },
} as const;

export type TypeVariant = keyof typeof type;

export const motion = {
  fast: 160,
  normal: 260,
  slow: 420,
} as const;

// Height reserved at the bottom of scroll views so content clears the floating tab bar.
export const TAB_BAR_HEIGHT = 68;
export const TAB_BAR_MARGIN = 14;
