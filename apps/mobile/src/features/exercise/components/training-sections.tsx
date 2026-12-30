import { hasEquipment, hasTime, resolveSettings, withTimerMode } from '@setvik/shared/exercise';
import { EXERCISE_TEST_ID, type SetTimerMode } from '@setvik/shared/model';

import { Card, takeFocusedField, useOpenFold } from '@/components/ui';

import type { FormRow } from '../constants';
import type { ExerciseFormModel } from '../hooks/use-exercise-form';
import { DefaultsSection } from './defaults-section';
import { EquipmentRow } from './equipment-row';
import { TimerSection } from './timer-section';

/** How an exercise is trained: its sets, rest and weight step, the timer of a set and the equipment (requirements 4.6, 6.3). */
export const TrainingSections = ({ form }: { readonly form: ExerciseFormModel }) => {
  const fold = useOpenFold<FormRow>();
  const { edit, defaults } = form;
  const { draft } = form.state;
  // A typed own value folds its row by itself: a tap on the title must not open it again.
  const toggle = (row: FormRow) => {
    const wasOpen = fold.open === row;
    if (!takeFocusedField()) return;
    if (wasOpen) fold.fold();
    else fold.toggle(row);
  };
  const chooseTimer = (mode: SetTimerMode) => {
    if (takeFocusedField()) edit((now) => withTimerMode(now, mode, defaults));
  };
  return (
    <>
      <DefaultsSection form={form} fold={fold} onToggle={toggle} />
      {hasTime(draft) ? (
        <TimerSection
          selected={resolveSettings(draft, defaults).timerMode}
          plannedSec={draft.sets[0]?.timeSec ?? null}
          onChoose={chooseTimer}
        />
      ) : null}
      {hasEquipment(draft) ? (
        <Card>
          <EquipmentRow
            testID={EXERCISE_TEST_ID.Equipment}
            settings={draft}
            isOpen={fold.open === 'equipment'}
            onToggle={() => {
              toggle('equipment');
            }}
            onChange={(change, isChosen) => {
              edit(change);
              if (isChosen) fold.fold();
            }}
          />
        </Card>
      ) : null}
    </>
  );
};
