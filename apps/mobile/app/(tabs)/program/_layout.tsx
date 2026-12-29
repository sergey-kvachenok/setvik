import { Stack } from 'expo-router';

/** «Программа» under every screen of its tab, so that there is always a way back to it. */
export const unstable_settings = { anchor: 'index' };

/** The screens of the «Программа» tab; they change at once, as in the prototype. */
export default function ProgramLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: 'none' }} />;
}
