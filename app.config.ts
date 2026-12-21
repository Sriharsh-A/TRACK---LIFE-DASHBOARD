import type { ExpoConfig } from 'expo/config';

// Public, non-secret configuration only. Secrets (Claude API key, Supabase
// service-role key) live exclusively in Supabase Edge Function secrets.
const config: ExpoConfig = {
  name: 'TRACK',
  slug: 'track',
  scheme: 'track',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  backgroundColor: '#05080D',
  android: {
    package: 'com.track.lifedashboard',
    adaptiveIcon: {
      backgroundColor: '#05080D',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    // Steps, read-only, is the only health data TRACK can ask for.
    permissions: ['USE_BIOMETRIC', 'android.permission.health.READ_STEPS'],
    // TRACK never reads SMS. Block it explicitly in case a library requests it.
    blockedPermissions: ['android.permission.READ_SMS', 'android.permission.RECEIVE_SMS'],
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    'expo-router',
    'expo-status-bar',
    // The local database is encrypted. Changing this needs a new native build.
    ['expo-sqlite', { useSQLCipher: true }],
    // Health Connect needs Android 8 or later.
    ['expo-build-properties', { android: { minSdkVersion: 26 } }],
    'react-native-health-connect',
    'expo-secure-store',
    'expo-font',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#05080D',
        image: './assets/splash-icon.png',
        imageWidth: 120,
      },
    ],
    [
      'expo-local-authentication',
      { faceIDPermission: 'TRACK uses biometrics to unlock your personal data.' },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
  eas: {
    projectId: "1a98befe-a0bb-4c96-9217-dd146fec22f8",
  },
},
};

export default config;
