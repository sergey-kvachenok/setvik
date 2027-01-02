import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/lib/theme/use-theme';

/** The room around what a sheet holds. */
export const useSheetRoom = () => {
  const { sheet } = useTheme().theme.layout;
  const { bottom } = useSafeAreaInsets();
  return {
    paddingTop: sheet.top,
    paddingHorizontal: sheet.side,
    paddingBottom: sheet.bottom + bottom,
  };
};

/** The short line at the top of a sheet. */
export const SheetGrip = () => {
  const { theme } = useTheme();
  const { grip } = theme.layout.sheet;
  return (
    <View
      style={{
        alignSelf: 'center',
        width: grip.width,
        height: grip.height,
        marginBottom: grip.bottom,
        borderRadius: grip.radius,
        backgroundColor: theme.colors.line,
      }}
    />
  );
};

type Props = {
  readonly testID: string;
  readonly children: ReactNode;
  /** Stands over the sheet, and may reach above it. */
  readonly over?: ReactNode;
};

/** The body of a sheet, as high as what it holds and never the whole screen; what is in it scrolls. */
export const SheetPanel = ({ testID, children, over }: Props) => {
  const { theme } = useTheme();
  const { sheet } = theme.layout;
  return (
    <View accessibilityViewIsModal pointerEvents="box-none" style={styles.window}>
      <View
        testID={testID}
        style={{
          maxHeight: sheet.maxHeight,
          // What scrolls stays inside the round corners.
          overflow: 'hidden',
          backgroundColor: theme.colors.background,
          borderTopLeftRadius: sheet.radius,
          borderTopRightRadius: sheet.radius,
        }}
      >
        {children}
      </View>
      {over}
    </View>
  );
};

/** As high as the window: a tap beside the sheet falls through it. */
const styles = StyleSheet.create({ window: { flex: 1, justifyContent: 'flex-end' } });
