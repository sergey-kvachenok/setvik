import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { SIDES, type Sides } from '@setvik/shared/model';

import type { Choice } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';

/** «Вместе · Отдельно», in the form of an exercise and in «⋯» of a workout. */
export const useSidesChoices = (): readonly Choice<Sides>[] => {
  const t = useMessages();
  return [
    { value: SIDES.Together, label: t(MESSAGE_KEY.SidesTogether) },
    { value: SIDES.Apart, label: t(MESSAGE_KEY.SidesApart) },
  ];
};
