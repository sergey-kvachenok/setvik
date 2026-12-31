import { areSidesUneven, type MaximumShown } from '@setvik/shared/exercise';
import {
  bestSetMessage,
  longSetMessage,
  maximumCalculationMessage,
  maximumRuleMessage,
  MESSAGE_KEY,
  weightMessage,
} from '@setvik/shared/i18n';
import type { GivenValues, WeightUnit } from '@setvik/shared/model';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { PART_TEST_ID, PrimaryButton, Sheet, UiText, unbroken } from '@/components/ui';
import { type SetFieldLook, setText, type SidesText, useSidesSaid } from '@/features/exercise';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useLocale, useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

type Props = {
  /** The set the maximum is of, the day it was done, and the day it is now. */
  readonly set: GivenValues;
  readonly localDay: string;
  readonly today: string;
  /** The maximum of the set in the unit (maximumShown). */
  readonly shown: MaximumShown;
  readonly unit: WeightUnit;
  /** How the exercise writes its sets. */
  readonly looks: readonly SetFieldLook[];
  readonly onClose: () => void;
  readonly testID: string;
};

const Paragraph = ({ children }: { readonly children: ReactNode }) => (
  <UiText size="explained">{children}</UiText>
);
const Small = ({ children, said }: { readonly children: ReactNode; readonly said?: string }) => (
  <UiText size="explainedSmall" tone="textSecondary" said={said}>
    {children}
  </UiText>
);

/**
 * «Как считается» of an estimated maximum (requirements 7.3): the rule, the set it is of and the calculation. It is told
 * everything and reads nothing, so it explains the number of any day.
 */
export const MaximumSheet = ({
  set,
  localDay,
  today,
  shown,
  unit,
  looks,
  onClose,
  testID,
}: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const locale = useLocale();
  const sidesSaid = useSidesSaid();
  const { theme } = useTheme();
  const { explained } = theme.layout.sheet;
  const best = (sides?: SidesText) => {
    const { weight, reps, isCut } = shown;
    const text = (numbers: GivenValues) => setText(looks, numbers, locale, sides);
    const done = { ...set, weight };
    // One number of repetitions, also where the set has two sides.
    const countsAs = isCut ? text({ ...done, reps, repsLeft: null, repsRight: null }) : null;
    return format(bestSetMessage(localDay, today, text(done), countsAs));
  };
  const close = t(MESSAGE_KEY.Understood);
  return (
    <Sheet testID={testID} closeLabel={close} onClose={onClose}>
      <View style={{ gap: explained.gap }}>
        <UiText size="sheetTitle" weight="heading" heading>
          {t(MESSAGE_KEY.MaximumFull)}
        </UiText>
        <Paragraph>{t(MESSAGE_KEY.MaximumWhat)}</Paragraph>
        <View
          style={{
            gap: explained.box.gap,
            padding: explained.box.padding,
            borderWidth: theme.layout.border,
            borderColor: theme.colors.line,
            borderRadius: theme.radii.control,
          }}
        >
          <Small>{format(maximumRuleMessage())}</Small>
          <Small said={best(sidesSaid)}>{best()}</Small>
          <UiText size="explained" weight="bold">
            {format(
              maximumCalculationMessage(
                shown,
                unbroken(format(weightMessage(shown.maximum, unit))),
              ),
            )}
          </UiText>
        </View>
        {areSidesUneven(set) ? <Paragraph>{t(MESSAGE_KEY.MaximumSides)}</Paragraph> : null}
        <Paragraph>{format(longSetMessage())}</Paragraph>
        <Paragraph>{t(MESSAGE_KEY.MaximumEffort)}</Paragraph>
        <Small>{t(MESSAGE_KEY.MaximumSource)}</Small>
      </View>
      <View style={{ marginTop: explained.buttonTop }}>
        <PrimaryButton testID={PART_TEST_ID.action(testID)} label={close} onPress={onClose} />
      </View>
    </Sheet>
  );
};
