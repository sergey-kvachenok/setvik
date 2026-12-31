import { createContext, type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';

/** What closes each hint that is open now. */
export const OpenHintsContext = createContext<Set<() => void>>(new Set());

/**
 * Around everything a finger may touch: a touch anywhere closes the hints that are open (TapHint), and still does what it
 * does, for this view only looks on.
 */
export const TapHintHost = ({ children }: { readonly children: ReactNode }) => {
  const [open] = useState(() => new Set<() => void>());
  return (
    <OpenHintsContext value={open}>
      <View
        style={styles.whole}
        onStartShouldSetResponderCapture={() => {
          for (const close of open) close();
          return false;
        }}
      >
        {children}
      </View>
    </OpenHintsContext>
  );
};

const styles = StyleSheet.create({ whole: { flex: 1 } });
