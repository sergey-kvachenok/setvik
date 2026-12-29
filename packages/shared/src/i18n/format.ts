import type { Locale } from '../model/constants';
import { onTheWall, type ZoneOffset } from '../workout/local-day';
import { MESSAGES } from './catalog';
import type { MessageKey } from './keys';
import { type CountedWord, countedWordKey } from './plural';

// A message with parameters: `{name}` in the catalog value is replaced by params.name.
// Numbers are formatted for the locale, a nested MessageRef is translated, and a word that agrees
// with a number is written in the form that number asks for. Several messages are listed with commas.

type Agreeing = { readonly count: number; readonly word: CountedWord };
type MessageParam = string | number | MessageRef | Agreeing | readonly MessageRef[];
export type MessageRef = {
  readonly key: MessageKey;
  readonly params?: Readonly<Record<string, MessageParam>>;
};

const PLACEHOLDER = /\{(\w+)\}/g;
const MAX_FRACTION_DIGITS = 2;

/** The parameter names a catalog value uses, in order of appearance. */
export const placeholdersOf = (template: string): readonly string[] =>
  [...template.matchAll(PLACEHOLDER)].map((match) => match[1] ?? '');

const numberFormats = new Map<Locale, Intl.NumberFormat>();

/** One NumberFormat per locale (creating one per call is slow on a phone). */
const numberFormatOf = (locale: Locale): Intl.NumberFormat => {
  const cached = numberFormats.get(locale);
  if (cached !== undefined) return cached;
  const format = new Intl.NumberFormat(locale, {
    maximumFractionDigits: MAX_FRACTION_DIGITS,
    useGrouping: false,
  });
  numberFormats.set(locale, format);
  return format;
};

/** A number as the language writes it: «102,5» or «102.5». */
export const formatNumber = (locale: Locale, value: number): string =>
  numberFormatOf(locale).format(value);

const timeFormats = new Map<string, Intl.DateTimeFormat>();

/** One per locale and kind of clock. In UTC: what it is given is moved by the zone already. */
const timeFormatOf = (locale: Locale, is24Hour: boolean): Intl.DateTimeFormat => {
  const slot = `${locale}:${String(is24Hour)}`;
  const cached = timeFormats.get(slot);
  if (cached !== undefined) return cached;
  const format = new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: is24Hour ? 'h23' : 'h12',
    timeZone: 'UTC',
  });
  timeFormats.set(slot, format);
  return format;
};

/** What the clock on the wall showed at a stored time, where it is `zone` ahead: «19:42» or «7:42 PM». */
export const formatTimeOfDay = (
  locale: Locale,
  at: string,
  { zone, is24Hour }: { readonly zone: ZoneOffset; readonly is24Hour: boolean },
): string => timeFormatOf(locale, is24Hour).format(onTheWall(new Date(at), zone));

/** What a parameter is in a locale. */
export const formatParam = (locale: Locale, param: MessageParam): string => {
  if (typeof param === 'number') return formatNumber(locale, param);
  if (typeof param === 'string') return param;
  if ('length' in param) return param.map((ref) => formatMessage(locale, ref)).join(', ');
  if ('word' in param) return MESSAGES[locale][countedWordKey(locale, param.count, param.word)];
  return formatMessage(locale, param);
};

/** The text of a message in a locale; a missing parameter stays visible as `{name}`. */
export const formatMessage = (locale: Locale, ref: MessageRef): string =>
  MESSAGES[locale][ref.key].replace(PLACEHOLDER, (whole, name: string) => {
    const param = ref.params?.[name];
    return param === undefined ? whole : formatParam(locale, param);
  });
