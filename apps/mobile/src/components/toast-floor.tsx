import { useFocusEffect } from 'expo-router';
import { type ReactNode, useCallback, useState } from 'react';
import { View } from 'react-native';

import { setToastFloor, toastStore } from '@/lib/store/toast-store';

/**
 * A bar at the bottom of a screen that nothing may cover: toasts stand above it while it is there and its screen
 * is in front (requirements 1 «Общее»). Its height is what it is drawn with, whatever the font.
 */
export const ToastFloor = ({ children }: { readonly children: ReactNode }) => {
  const [height, setHeight] = useState<number | null>(null);
  useFocusEffect(
    useCallback(() => {
      setToastFloor(toastStore, height);
      return () => {
        setToastFloor(toastStore, null);
      };
    }, [height]),
  );
  return (
    <View
      onLayout={({ nativeEvent }) => {
        setHeight(nativeEvent.layout.height);
      }}
    >
      {children}
    </View>
  );
};
