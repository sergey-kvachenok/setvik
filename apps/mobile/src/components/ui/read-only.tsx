import { createContext, type ReactNode, useContext, useMemo } from 'react';

import { useTheme } from '@/lib/theme/use-theme';

type Props = {
  readonly isReadOnly: boolean;
  /** The buttons of its numbers stay in their places: it waits, and is to be used again. */
  readonly keepsButtons?: boolean;
  readonly children: ReactNode;
};

const ReadOnlyContext = createContext({ isReadOnly: false, keepsButtons: false });

/**
 * A form that is only looked at: no control in it takes a tap or a text, what would add or remove is
 * not there, and the choices that were not made are pale. It still scrolls.
 */
export const ReadOnly = ({ isReadOnly, keepsButtons = false, children }: Props) => {
  const look = useMemo(() => ({ isReadOnly, keepsButtons }), [isReadOnly, keepsButtons]);
  return <ReadOnlyContext value={look}>{children}</ReadOnlyContext>;
};

export const useIsReadOnly = (): boolean => useContext(ReadOnlyContext).isReadOnly;

/** Whether the − and + of a number are there, active or not. */
export const useHasStepButtons = (): boolean => {
  const { isReadOnly, keepsButtons } = useContext(ReadOnlyContext);
  return !isReadOnly || keepsButtons;
};

/** How a choice of a form is drawn, chosen or not. */
export const useChoiceOpacity = (): ((isChosen: boolean) => number) => {
  const { theme } = useTheme();
  const isReadOnly = useIsReadOnly();
  return (isChosen) => (isReadOnly && !isChosen ? theme.opacity.notChosen : 1);
};
