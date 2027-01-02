import {
  act,
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useSyncExternalStore,
} from 'react';

// For `vi.mock('expo-router')`: a stack of two screens, the second of which an address opens over the first. The first one stays
// mounted under it, as on the phone, and only the one in front is focused.

let over: string | null = null;
const listeners = new Set<() => void>();
const showOver = (path: string | null): void => {
  over = path;
  for (const listener of [...listeners]) listener();
};

export const router = {
  push: (path: string): void => {
    showOver(path);
  },
  /** Back to the first one, which is what it is used for here. */
  dismissTo: (): void => {
    showOver(null);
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
  readonly second: (path: string) => ReactNode;
};

export const ScreenStack = ({ first, second }: Props) => {
  const path = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => over,
  );
  return (
    <>
      <IsInFront value={path === null}>{first}</IsInFront>
      {path === null ? null : second(path)}
    </>
  );
};

/** As another tab does with a stack it takes the place of (`popToTopOnBlur`); and before each test. */
export const popToFirst = (): void => {
  act(router.dismissTo);
};
