import type { ComponentProps, ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import { Overlay } from './overlay';
import { SheetGrip, SheetPanel, useSheetRoom } from './sheet-panel';

type Props = Omit<ComponentProps<typeof Overlay>, 'scrim'> & {
  /** Stands over the sheet and does not scroll with it: the sheet is a window of its own, over what the screen shows. */
  readonly over?: ReactNode;
};

/** Something asked over the bottom of the screen; with a large system font it scrolls. */
export const Sheet = ({ testID, children, over, ...overlay }: Props) => {
  const { theme } = useTheme();
  const room = useSheetRoom();
  return (
    <Overlay {...overlay} testID={testID} scrim={theme.colors.scrim}>
      <SheetPanel testID={testID}>
        <ScrollView
          style={styles.scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={room}
        >
          <SheetGrip />
          {children}
        </ScrollView>
        {over}
      </SheetPanel>
    </Overlay>
  );
};

const styles = StyleSheet.create({ scroll: { flexGrow: 0 } });
