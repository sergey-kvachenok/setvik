import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { SIDES, type Sides } from '@setvik/shared/model';

import { ChoiceChips, FoldRow, takeFocusedField } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';

import { useSidesChoices } from '../hooks/use-sides-choices';

type Props = {
  readonly selected: Sides;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  /** Any choice, the one that is there too: the row folds. */
  readonly onChoose: (sides: Sides) => void;
  readonly testID: string;
};

/** «Стороны» (requirements 2.3, 4.6): whether a set of a workout has repetitions for each side; folded into the chosen. */
export const SidesRow = ({ selected, isOpen, onToggle, onChoose, testID }: Props) => {
  const t = useMessages();
  const choices = useSidesChoices();
  return (
    <FoldRow
      testID={testID}
      title={t(MESSAGE_KEY.Sides)}
      value={t(
        selected === SIDES.Apart ? MESSAGE_KEY.SidesApartValue : MESSAGE_KEY.SidesTogetherValue,
      )}
      isOpen={isOpen}
      onToggle={onToggle}
      isLast
      hint={t(MESSAGE_KEY.SidesHint)}
    >
      <ChoiceChips
        testID={testID}
        choices={choices}
        selected={selected}
        onChoose={(sides) => {
          if (takeFocusedField()) onChoose(sides);
        }}
      />
    </FoldRow>
  );
};
