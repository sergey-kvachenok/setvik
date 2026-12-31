import { programRowMessage } from '@setvik/shared/i18n';
import { PROGRAM_TEST_ID } from '@setvik/shared/model';
import { memo } from 'react';

import { ReturnButton } from '@/components/return-button';
import { ICON, ListRow } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useAppStore } from '@/lib/store/use-app-store';

import { selectWorkoutIds } from '../lib/read-programs';

type Props = {
  readonly id: string;
  readonly isLast: boolean;
  /** A stable function. */
  readonly onReturn: (id: string) => void;
};

/** A program of the archive in «Мои программы»: it is not opened, only brought back (requirements 6.1). */
export const ArchivedProgramRow = memo(function ArchivedProgramRow({
  id,
  isLast,
  onReturn,
}: Props) {
  const format = useFormatMessage();
  const workouts = useAppStore((state) => selectWorkoutIds(state, id).length);
  const name = useAppStore(({ programs }) => programs[id]?.name);
  if (name === undefined) return null;
  const note = format(programRowMessage(workouts, false));
  return (
    <ListRow
      testID={PROGRAM_TEST_ID.archived(id)}
      sign={ICON.Lines}
      title={name}
      note={note}
      isMuted
      isLast={isLast}
      accessibilityLabel={`${name}, ${note}`}
      aside={
        <ReturnButton
          testID={PROGRAM_TEST_ID.returnProgram(id)}
          name={name}
          onPress={() => {
            onReturn(id);
          }}
        />
      }
    />
  );
});
