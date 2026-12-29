import { programRowMessage } from '@tally/shared/i18n';
import { type Program, PROGRAM_TEST_ID } from '@tally/shared/model';
import { memo } from 'react';

import { ICON, ListRow } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useAppStore } from '@/lib/store/use-app-store';

import { selectWorkoutIds } from '../lib/read-programs';

type Props = { readonly program: Program; readonly onOpen: (id: string) => void };

/** A program in «Мои программы», with ✓ on the active one. */
export const ProgramRow = memo(function ProgramRow({
  program: { id, name, isActive },
  onOpen,
}: Props) {
  const format = useFormatMessage();
  const workouts = useAppStore((state) => selectWorkoutIds(state, id).length);
  const note = format(programRowMessage(workouts, isActive));
  return (
    <ListRow
      testID={PROGRAM_TEST_ID.program(id)}
      sign={ICON.Lines}
      title={name}
      note={note}
      accessibilityLabel={`${name}, ${note}`}
      // The button to add one stands under the line of the last too.
      isLast={false}
      end={isActive ? ICON.Check : null}
      endTone="text"
      onPress={() => {
        onOpen(id);
      }}
    />
  );
});
