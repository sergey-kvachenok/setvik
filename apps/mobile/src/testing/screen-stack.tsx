import { APP_ROUTES, TAB } from '@setvik/shared/model';
import {
  act,
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useSyncExternalStore,
} from 'react';

import { tellTab } from './tabs';

// For `vi.mock('expo-router')`: «История» and the screens that addresses open over it. Each stays mounted under the next,
// as on the phone, and only the one in front is focused. Of the other tabs there is only that one of them may be in front.

type Shown = {
  readonly over: readonly string[];
  readonly isOnOtherTab: boolean;
  /** What was asked of the router and is not done yet: it is done once what the same gesture changed is drawn, all of it in its order. */
  readonly asked: readonly ((was: readonly string[]) => readonly string[])[];
};
const ALONE: Shown = { over: [], isOnOtherTab: false, asked: [] };
let shown = ALONE;
const listeners = new Set<() => void>();
const show = (next: Partial<Shown>): void => {
  shown = { ...shown, ...next };
  for (const listener of [...listeners]) listener();
};
const ask = (change: Shown['asked'][number]): void => {
  show({ asked: [...shown.asked, change] });
};

type Router = Readonly<Record<'push' | 'dismissTo', (path: string) => void>>;

export const router: Router = {
  push: (path) => {
    ask((over) => [...over, path]);
  },
  /** To a tab, which is what it is used for here: it closes all that is over the tabs, and one that is left closes its own too (`popToTopOnBlur`). */
  dismissTo: (path) => {
    ask(() => {
      const isOnOtherTab = path !== APP_ROUTES.tab(TAB.Progress);
      show({ isOnOtherTab });
      tellTab(isOnOtherTab ? TAB.Today : TAB.Progress);
      return [];
    });
  },
};

const IsInFront = createContext(true);

/** What a screen does when it comes to the front, with what it does as it leaves it. */
export const useFocusEffect = (effect: () => undefined | (() => void)): void => {
  const isInFront = useContext(IsInFront);
  useEffect(() => (isInFront ? effect() : undefined), [effect, isInFront]);
};

type Props = {
  readonly first: ReactNode;
  /** The screen an address opens. */
  readonly next: (path: string) => ReactNode;
};

export const ScreenStack = ({ first, next }: Props) => {
  const { over, isOnOtherTab, asked } = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => shown,
  );
  // After the effects of the screens: what one of them asks for as it is drawn comes after this.
  useEffect(() => {
    if (asked.length === 0) return;
    show({ asked: shown.asked.slice(asked.length) });
    show({ over: asked.reduce((was, change) => change(was), shown.over) });
  }, [asked]);
  return (
    <>
      <IsInFront value={over.length === 0 && !isOnOtherTab}>{first}</IsInFront>
      {over.map((path, at) => (
        <IsInFront key={`${String(at)} ${path}`} value={at === over.length - 1}>
          {next(path)}
        </IsInFront>
      ))}
    </>
  );
};

/** The addresses of the screens over the first one, the one in front last. */
export const screensOver = (): readonly string[] => shown.over;

/** «История» alone and in front, as it is when its tab is opened again (`popToTopOnBlur`); and before each test. */
export const popToFirst = (): void => {
  act(() => {
    show(ALONE);
  });
};
