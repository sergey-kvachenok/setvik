import type { Tab } from '@setvik/shared/model';
import { useNavigation } from 'expo-router';
import { useEffect } from 'react';

type TabsState = {
  readonly index: number;
  readonly routes: readonly { readonly name: string }[];
};
/** What of the tabs' navigation object is used: which tab is in front, told on every change. */
type Tabs = {
  readonly addListener: (
    event: 'state',
    listener: (event: { readonly data: { readonly state: TabsState } }) => void,
  ) => () => void;
};

/**
 * Calls `onOther`, a stable function, when another tab takes the place of `tab`, the one of this screen, however that
 * came. A screen that opens over this one is not another tab. The screen is in the stack of its tab.
 */
export const useOnOtherTab = (tab: Tab, onOther: () => void): void => {
  const navigation = useNavigation<{ readonly getParent: () => Tabs | undefined }>();
  useEffect(
    () =>
      navigation.getParent()?.addListener('state', ({ data: { state } }) => {
        if (state.routes[state.index]?.name !== tab) onOther();
      }),
    [navigation, tab, onOther],
  );
};
