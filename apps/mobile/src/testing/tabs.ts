import { TAB, type Tab } from '@setvik/shared/model';
import { act } from 'react';

import { leaveFront, returnToFront } from './screen-focus';

// For `vi.mock('expo-router')`, beside `useFocusEffect` of screen-focus: the tabs around the screens of «Программа» and «Прогресс».

type Listener = (event: { readonly data: { readonly state: object } }) => void;
const listeners = new Set<Listener>();
const tabs = {
  addListener: (_event: 'state', listener: Listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
const navigation = { getParent: () => tabs };
export const useNavigation = () => navigation;

/** Tells which tab is in front now. */
export const tellTab = (tab: Tab): void => {
  for (const tell of [...listeners])
    tell({ data: { state: { index: 0, routes: [{ name: tab }] } } });
};
const show = (tab: Tab): void => {
  act(() => {
    tellTab(tab);
  });
};

export const goToOtherTab = (): void => {
  leaveFront();
  show(TAB.Today);
};

export const goToOtherTabAndBack = (): void => {
  goToOtherTab();
  show(TAB.Program);
  returnToFront();
};
