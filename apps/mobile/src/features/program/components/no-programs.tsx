import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { PROGRAM_TEST_ID } from '@setvik/shared/model';
import type { ComponentProps } from 'react';

import { TileCard, UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';

import { WaysToProgram } from './ways-to-program';

/** «Программы пока нет» (requirements 6.4). */
export const NoPrograms = (ways: ComponentProps<typeof WaysToProgram>) => {
  const t = useMessages();
  const title = t(MESSAGE_KEY.ProgramsNone);
  const hint = t(MESSAGE_KEY.ProgramsNoneHint);
  return (
    <TileCard
      testID={PROGRAM_TEST_ID.None}
      accessibilityLabel={`${title}. ${hint}`}
      actions={<WaysToProgram {...ways} />}
    >
      <UiText size="title" weight="heading">
        {title}
      </UiText>
      <UiText size="caption" tone="textSecondary">
        {hint}
      </UiText>
    </TileCard>
  );
};
