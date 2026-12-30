import { MESSAGE_KEY } from '@setvik/shared/i18n';

import type { StepperRules } from '@/components/ui';
import { useLocale, useMessages } from '@/lib/i18n/use-messages';
import { nextNumber, type NumberRules, readNumber } from '@/lib/number-entry/number-rules';
import { showRefused } from '@/lib/store/show-message';

export type NumberEntry = {
  readonly rules: NumberRules;
  /** Null is an empty value. */
  readonly value: number | null;
  /** A finished gesture changed the number; false: the change was not made. */
  readonly onChange: (value: number | null) => boolean;
  /** The number being typed, null for a text that is none; undefined: the typing ended. */
  readonly onTyping?: (value: number | null | undefined) => void;
  /** An emptied field is refused and the number stays. */
  readonly isRequired?: boolean;
};

/** What a stepper does with a number by its rules, in the language of the app; a refused text is said. */
export const useNumberEntry = ({
  rules,
  value,
  onChange,
  onTyping,
  isRequired = false,
}: NumberEntry): StepperRules & { readonly lessLabel: string; readonly moreLabel: string } => {
  const t = useMessages();
  const locale = useLocale();
  const { kind } = rules;
  return {
    lessLabel: t(MESSAGE_KEY.Less),
    moreLabel: t(MESSAGE_KEY.More),
    value,
    format: (number) => kind.format(locale, number),
    parse: (text) => {
      const typed = readNumber(rules, text, locale);
      if (typed.ok && !(isRequired && typed.value === null)) return typed;
      showRefused(typed.ok ? { key: kind.wrong } : typed.message);
      return null;
    },
    next: (from, direction) => nextNumber(rules, from, direction),
    onCommit: onChange,
    onTyping:
      onTyping &&
      ((text) => {
        const typed = text === null ? undefined : readNumber(rules, text, locale);
        onTyping(typed?.ok === false ? null : typed?.value);
      }),
  };
};
