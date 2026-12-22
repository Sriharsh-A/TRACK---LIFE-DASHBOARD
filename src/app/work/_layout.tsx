import { Stack } from 'expo-router';

/** Career screens above the tabs. Guarded together with the tabs in the root layout. */
export default function WorkLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' }, animation: 'fade' }} />;
}
