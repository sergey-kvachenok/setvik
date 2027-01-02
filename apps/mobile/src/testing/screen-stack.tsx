import {
  act,
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useSyncExternalStore,
} from 'react';

// For `vi.mock('expo-router')`: a stack of a first screen and those that addresses open over it. Each stays mounted under the next,
// as on the phone, and only the one in front is focused.

let over: readonly string[] = [];
const listeners = new Set<() => void>();
const showOver = (paths: readonly string[]): void => {
  over = paths;
  for (const listener of [...listeners]) listener();
};

type Router = Readonly<Record<'push' | 'dismissTo', (path: string) => void>>;

export const router: Router = {
  push: (path) => {
    showOver([...over, path]);
  },
  /** Back to the first one, which is what it is used for here. */
  dismissTo: () => {
    showOver([]);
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
  const paths = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => over,
  );
  return (
    <>
      <IsInFront value={paths.length === 0}>{first}</IsInFront>
      {paths.map((path, at) => (
        <IsInFront key={`${String(at)} ${path}`} value={at === paths.length - 1}>
          {next(path)}
        </IsInFront>
      ))}
    </>
  );
};

/** The addresses of the screens over the first one, the one in front last. */
export const screensOver = (): readonly string[] => over;

/** As another tab does with a stack it takes the place of (`popToTopOnBlur`); and before each test. */
export const popToFirst = (): void => {
  act(() => {
    showOver([]);
  });
};
