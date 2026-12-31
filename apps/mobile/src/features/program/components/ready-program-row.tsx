import { levelMessage, listed, timesAWeekMessage } from '@setvik/shared/i18n';
import { PROGRAM_TEST_ID, type ReadyProgram } from '@setvik/shared/model';
import { memo, useCallback } from 'react';

import { ICON, ListRow } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useLocale } from '@/lib/i18n/use-messages';

type Props = {
  /** One of the source, which does not change. */
  readonly program: ReadyProgram;
  readonly isLast: boolean;
  /** A stable function. */
  readonly onTake: (program: ReadyProgram) => void;
};

/** A ready program: for whom it is and how often, what it is, and its workouts (requirements 6.5). */
export const ReadyProgramRow = memo(function ReadyProgramRow({ program, isLast, onTake }: Props) {
  const format = useFormatMessage();
  const locale = useLocale();
  const take = useCallback(() => {
    onTake(program);
  }, [program, onTake]);
  const { slug, level, timesAWeek, names, about, workouts } = program;
  const name = names[locale];
  const forWhom = listed([format(levelMessage(level)), format(timesAWeekMessage(timesAWeek))]);
  const inIt = listed(workouts.map((workout) => workout.names[locale]));
  return (
    <ListRow
      testID={PROGRAM_TEST_ID.ready(slug)}
      sign={ICON.Lines}
      title={name}
      note={[forWhom, about[locale], inIt]}
      accessibilityLabel={`${name}, ${forWhom}. ${about[locale]} ${inIt}`}
      isLast={isLast}
      end={ICON.Plus}
      onPress={take}
    />
  );
});
