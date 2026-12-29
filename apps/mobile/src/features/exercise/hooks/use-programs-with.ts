import type { ProgramWith } from '@tally/shared/program';
import { useMemo } from 'react';

import { readProgramsWith } from '@/lib/store/selectors';
import { useAppStore } from '@/lib/store/use-app-store';

/** The programs the exercise of a form stands in; the same list until that changes. */
export const useProgramsWith = (key: string): readonly ProgramWith[] => {
  const text = useAppStore((state) => JSON.stringify(readProgramsWith(state, key)));
  return useMemo(() => JSON.parse(text) as readonly ProgramWith[], [text]);
};
