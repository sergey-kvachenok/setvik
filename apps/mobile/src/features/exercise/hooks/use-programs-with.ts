import type { ProgramWith } from '@setvik/shared/program';

import { readProgramsWith } from '@/lib/store/selectors';
import { useAppValue } from '@/lib/store/use-app-store';

/** The programs the exercise of a form stands in. */
export const useProgramsWith = (key: string): readonly ProgramWith[] =>
  useAppValue((state) => readProgramsWith(state, key));
