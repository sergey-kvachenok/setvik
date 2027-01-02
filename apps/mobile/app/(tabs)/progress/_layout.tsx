import { Stack } from 'expo-router';

/** «История» under every screen of its tab, so that there is always a way back to it. */
export const unstable_settings = { anchor: 'index' };

/** The screens of the «Прогресс» tab; they change at once, as in the prototype. */
export default function ProgressLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: 'none' }} />;
}
