import { Stack } from 'expo-router';

/** Fitness screens above the tabs. Guarded together with the tabs in the root layout. */
export default function FitLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' }, animation: 'fade' }} />;
}
