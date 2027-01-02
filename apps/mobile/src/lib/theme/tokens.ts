import type { ColorScheme, ThemeName } from '@setvik/shared/model';

// The shape every theme file must fill (themes/*.ts). Adding a theme = one new file; the type
// refuses a missing field. Components read tokens only through useTheme().

export type Palette = {
  readonly background: string;
  readonly surface: string;
  readonly surfaceRaised: string;
  readonly text: string;
  readonly textSecondary: string;
  readonly accent: string;
  readonly onAccent: string;
  /** The icon of a chosen thing, on `accent` (requirements 10). */
  readonly onAccentIcon: string;
  readonly accentSecondary: string;
  /** Text on `accentSecondary`. */
  readonly onAccentSecondary: string;
  readonly success: string;
  readonly warning: string;
  /** Text on `warning`: the button of an action that cannot be put back. */
  readonly onWarning: string;
  readonly line: string;
  /** The body figure of a muscle group: the body, its marked part and the edge of that part. */
  readonly figure: string;
  readonly figureMark: string;
  readonly figureEdge: string;
  /** The "Undo" toast: its ground, its text and its action (an inverse surface). */
  readonly toast: string;
  readonly onToast: string;
  readonly toastAction: string;
  /** Dims the screen under a bottom sheet (with alpha). */
  readonly scrim: string;
  /** Under what is lifted off the screen (with alpha). */
  readonly shadow: string;
};

type FontFamilies = {
  /** Body text at 400/500/600/700: the postscript names registered by expo-font. */
  readonly regular: string;
  readonly medium: string;
  readonly semiBold: string;
  readonly bold: string;
  /** Screen titles; equals `bold` when the theme has no heading face. */
  readonly heading: string;
  /** Large numbers (weight, reps, timer); equals `bold` when the theme has no number face. */
  readonly numbers: string;
};

type Radii = {
  readonly card: number;
  /** A tile of a grid. */
  readonly tile: number;
  readonly button: number;
  /** A square control inside a card (the − and + of a stepper). */
  readonly control: number;
  readonly chip: number;
};

export type ThemeTokens = {
  readonly name: ThemeName;
  readonly colors: Readonly<Record<ColorScheme, Palette>>;
  readonly fonts: FontFamilies;
  readonly radii: Radii;
};

/** Resolved theme handed to components: one palette, one font set. */
export type Theme = {
  readonly name: ThemeName;
  readonly scheme: ColorScheme;
  readonly colors: Palette;
  readonly fonts: FontFamilies;
  readonly radii: Radii;
  readonly spacing: typeof SPACING;
  readonly type: typeof TYPE_SCALE;
  readonly touch: typeof TOUCH;
  readonly layout: typeof LAYOUT;
  readonly opacity: typeof OPACITY;
  readonly maxFontScale: typeof MAX_FONT_SCALE;
};

// Numeric design values live here and nowhere else.
export const TOUCH = { minDp: 48, actionDp: 56 } as const;
export const SPACING = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
/** A text style: font size (dp), line height as a share of it, letter spacing in shares (em). */
export type TextStyleToken = {
  readonly size: number;
  readonly line: number;
  readonly tracking: number;
};
export const TYPE_SCALE = {
  title: { size: 26, line: 1.1, tracking: -0.01 },
  /** The question of a sheet, and what it says under it. */
  sheetTitle: { size: 18, line: 1.25, tracking: 0 },
  sheetLine: { size: 15, line: 1.35, tracking: 0 },
  /** A paragraph of a sheet that explains something, and the small text in it. */
  explained: { size: 15, line: 1.4, tracking: 0 },
  explainedSmall: { size: 13, line: 1.4, tracking: 0 },
  /** The title of a screen opened from another one. */
  innerTitle: { size: 21, line: 1.15, tracking: 0 },
  /** The name over a form that does not change it. */
  formName: { size: 24, line: 1.15, tracking: 0 },
  /** A number the user changes, in its field. */
  number: { size: 22, line: 1.3, tracking: 0 },
  /** What is left of a rest; its line is 37 high. */
  restTime: { size: 30, line: 37 / 30, tracking: 0 },
  /** The time of a set that is timed. */
  timer: { size: 54, line: 1, tracking: 0 },
  /** The label of a screen's main button. */
  action: { size: 17, line: 1.3, tracking: 0 },
  /** The label of an outlined button. */
  outlined: { size: 16, line: 1.3, tracking: 0 },
  /** The text typed into a form: a name that is its title, and a note. */
  fieldTitle: { size: 19, line: 1.3, tracking: 0 },
  fieldNote: { size: 16, line: 1.4, tracking: 0 },
  /** The numbers of a set in the list, and the names over their columns. */
  setNumber: { size: 19, line: 1.3, tracking: 0 },
  column: { size: 12, line: 1.3, tracking: 0 },
  /** The label of a small switch, and the value beside a section's name. */
  small: { size: 14, line: 1.3, tracking: 0 },
  /** The text typed into a search field. */
  search: { size: 17, line: 1.3, tracking: 0 },
  /** The name of a list's row. */
  item: { size: 16, line: 1.3, tracking: 0 },
  body: { size: 15, line: 1.3, tracking: 0 },
  /** What the user noted down, where it is only read. */
  note: { size: 14, line: 1.35, tracking: 0 },
  caption: { size: 13, line: 1.3, tracking: 0 },
  /** What a hint shows by a tap. */
  bubble: { size: 14, line: 1.7, tracking: 0 },
  /** The text of a notice and of its small buttons. */
  notice: { size: 13, line: 1.35, tracking: 0 },
  /** The upper-case name of a section. */
  overline: { size: 12, line: 1.3, tracking: 0.06 },
  /** The name of the running workout, of an open exercise in it, and the label of «done». */
  running: { size: 26, line: 1.1, tracking: 0 },
  openCard: { size: 18, line: 1.2, tracking: 0 },
  mark: { size: 18, line: 1.3, tracking: 0 },
  /** All sets of an exercise in one line. */
  setLine: { size: 12, line: 1.3, tracking: 0 },
  /** The name on a tile, and the number in its corner. */
  tile: { size: 13.5, line: 1.15, tracking: 0 },
  tileCorner: { size: 12, line: 1.25, tracking: 0 },
  /** «Следующая» on a workout of a program. */
  badge: { size: 11, line: 1.3, tracking: 0 },
  /** The label under the icon of a segment. */
  segment: { size: 12, line: 1.3, tracking: 0 },
  tab: { size: 11, line: 1.3, tracking: 0 },
  /** The letters in the place of a picture, by its size. */
  lettersRow: { size: 11, line: 1.25, tracking: 0 },
  lettersChoice: { size: 12, line: 1.25, tracking: 0 },
  lettersTile: { size: 17, line: 1.25, tracking: 0 },
  lettersHead: { size: 20, line: 1.25, tracking: 0 },
  /** «СУПЕРСЕТ», how many rounds are left of it, and what a held exercise would become. */
  superset: { size: 12, line: 1.3, tracking: 0 },
  supersetName: { size: 12, line: 1.3, tracking: 0.08 },
  /** Of an exercise in it. */
  supersetLetter: { size: 13, line: 1.25, tracking: 0 },
  /** The calendar: a day, the names over and beside them, and how many workouts a day has. */
  calendar: { size: 11, line: 1.3, tracking: 0 },
  calendarMany: { size: 9, line: 14 / 9, tracking: 0 },
  /** A workout of the history: the number of its day, and what it was in small text. */
  historyDay: { size: 20, line: 1, tracking: 0 },
  historyLine: { size: 12, line: 1.3, tracking: 0 },
  /** The one number a card is about. */
  mainNumber: { size: 32, line: 1.05, tracking: 0 },
  /** A graph: what its lines and its ends stand for, its greatest value, and what it says of a point. */
  graphAxis: { size: 10, line: 1.3, tracking: 0 },
  graphGreatest: { size: 11, line: 1.3, tracking: 0 },
  graphPoint: { size: 15, line: 1.3, tracking: 0 },
  graphNote: { size: 11, line: 1.3, tracking: 0 },
} as const satisfies Readonly<Record<string, TextStyleToken>>;
/** Fixed sizes of layout pieces (dp), measured on the prototype. */
export const LAYOUT = {
  hairline: 1,
  /** The visible border of cards, chips and controls, one everywhere (requirements 10). */
  border: 1,
  /** Of a title that is typed and of a chosen picture; what is over `border` grows inwards. */
  strongBorder: 2,
  header: { top: 22, right: 16, bottom: 10, left: 20, backLeft: 8, gap: 6 },
  /** What scrolls under the header; `gap` separates its sections. */
  content: { top: 6, side: 32, bottom: 44, gap: 22 },
  /** A bordered group of rows under its section's name. */
  group: { side: 12, labelGap: 8 },
  /** Between two cards of a section, and what a hint under them keeps free below it. */
  card: { gap: 10, hintBottom: 13 },
  /**
   * `labelOver`: how far the first word of a label may run over the label's edge, into the gap before the
   * control, with the space after it. «Дистанция,» needs it on a phone 390 wide.
   */
  row: { minHeight: 64, gap: 8, labelOver: 14, openPadding: 12 },
  /** A chip in a row of a card, and one that stands in a section by itself. */
  chip: {
    iconGap: 4,
    row: { height: 36, side: 10, gap: 4 },
    section: { height: 40, side: 14, gap: 6 },
  },
  /** The field a chip turns into, for a number and for a name. */
  chipField: { narrow: 72, wide: 140 },
  /** A switch of a few short names beside a section's name; a `small` one stands under what it is about. */
  switch: {
    padding: 2,
    radius: 12,
    option: { height: 36, minWidth: 42, side: 8, radius: 9 },
    small: { height: 30, minWidth: 0, side: 10, radius: 9 },
  },
  /** The chip of a folded row: the value, then the arrow. */
  foldChip: { left: 12, right: 8, gap: 4 },
  /**
   * `labelLeast`: the least width a label has beside the buttons. In a superset on a phone 390 wide 68 is left,
   * enough for «Повторы» and «Вес, кг». A label of several words whose first one has `longFrom` characters or more
   * needs `long`: with less, one as wide as «Дистанция,» runs over its edge further than `labelOver` of a row. The count
   * of characters only stands in for the width. `tallGap`: between the buttons under a big number.
   */
  stepper: {
    button: 46,
    field: 86,
    gap: 8,
    labelLeast: { usual: 66, long: 75, longFrom: 9 },
    tallGap: 10,
  },
  /**
   * An icon that acts alone, one in a box, one that ends a row, one beside a value, one that begins a line of small text, one in a chip, one in small text; `mark`:
   * the sign of a thing done, on its button; `inRow`: the same in a row. `strokes`: a stroke of its own.
   */
  icon: {
    size: {
      alone: 22,
      boxed: 20,
      end: 18,
      value: 16,
      line: 15,
      chip: 14,
      inText: 11,
      mark: 24,
      inRow: 15,
    },
    stroke: 2,
    strokes: { inText: 3, mark: 2.8, inRow: 2.6 },
  },
  /** A round button that is an icon alone, on a screen and inside a field, where it is its whole touch zone. */
  iconButton: { alone: 44, inField: TOUCH.minDp, inNote: 34 },
  /** ⓘ after a small text: how wide it takes a finger, and the margins that bring the sign to the text and into its line. */
  infoButton: { width: 44, left: -7, right: -13, vertical: -1 },
  /** The field a search is typed into; `text` is where the text begins, after the icon. */
  search: {
    room: {
      screen: { top: 4, side: 16, bottom: 10 },
      sheet: { top: 10, side: 0, bottom: 0 },
    },
    height: 50,
    iconLeft: 16,
    text: 50,
    right: 2,
  },
  /** One choice in a bar of equal segments, an icon over its label. */
  segments: { side: 16, bottom: 12, padding: 3, gap: 3, minHeight: 54, labelGap: 3, least: 60 },
  /** Around what a screen scrolls when it is a list or tiles. */
  list: { top: 2, side: 16, bottom: 20 },
  /** A section of a list: around its name, and under its last row; the room of both adds up. */
  listSection: { titleTop: 6, titleBottom: 2, bottom: 8 },
  tiles: { gap: 10, inLine: 3, least: 100 },
  tile: {
    top: 12,
    side: 6,
    bottom: 10,
    gap: 6,
    nameLines: 2,
    cornerTop: 8,
    cornerRight: 10,
    pressedScale: 0.97,
    /** The sign that it can be dragged, in its left top corner. */
    gripTop: 8,
    gripLeft: 8,
    /** Around the sign of a tile that adds one more. */
    addBox: 44,
  },
  /** What a finger holds to put it in another place of its list. */
  lifted: { scale: 1.03, shadowTop: 14, shadowBlur: 30 },
  /** ⠿: it begins `outdent` before what stands under it. */
  dragHandle: { width: 28, height: 44, outdent: 8 },
  /** A dashed button that adds one more: across a screen's list, and in a card. */
  addButton: {
    /** The reason under an inactive one. */
    reasonTop: 12,
    /**
     * Two beside each other: `around` is what a button takes besides its label, `word` the room of the longest word of
     * that (nameLeast), `reasonTop` over the first reason under them.
     */
    beside: { gap: 8, around: 54, word: { least: 60, letter: 9 }, reasonTop: 20 },
    list: { minHeight: 54, gap: 8, side: 12, padding: 6 },
    card: { minHeight: 48, gap: 6, side: 12, padding: 6 },
  },
  /** Around the button that adds an exercise under a list. */
  listEnd: { top: 6 },
  /** A dashed row that leads to one more list. */
  linkRow: { top: 12, minHeight: 52, side: 14, gap: 10 },
  /** A card of a choice of two in a line: an icon, a name and an example. */
  choiceCards: { gap: 8, inLine: 2, least: 130 },
  choiceCard: { minHeight: 96, padding: 12, gap: 6 },
  /** A choice of small pictures; a chosen one has `strongBorder`. */
  pictures: { gap: 6, inLine: 6, least: 44, padding: 8, radius: 14 },
  /** A field of several lines: a name that is the title of the form, and a note. */
  textField: {
    side: 16,
    padding: 14,
    title: { minHeight: 56 },
    note: { minHeight: 97 },
  },
  /** The row under a name that looks like another one; `top` is between the two. */
  lookalike: { top: 8, height: 42, side: 12, padding: 10, radius: 12, gap: 10 },
  /** The bar under a form with its button. */
  footer: { top: 10, side: 16, bottom: 16 },
  /** The list of sets: the columns between the set's number and the end, a row, and the open set. */
  setList: {
    first: 32,
    /** Around each number, seen when a large font makes it as wide as its column. */
    apart: 3,
    end: 28,
    headMinHeight: 34,
    rowMinHeight: 52,
    /** The round sign of a done set, in the room at the end. */
    check: 24,
    open: { vertical: 6, outside: 4, top: 2, side: 12, bottom: 4, radius: 14, headMinHeight: 42 },
    remove: { gap: 4, padding: 6, side: 8, radius: 10 },
    add: { top: 10, bottom: 12, hintBottom: 13 },
  },
  /** `asideGap` is before the action at the end of a row. */
  listRow: { minHeight: 58, padding: 7, gap: 12, box: 38, asideGap: 8 },
  /** The one action of a row, and a filled one at the end of a header. */
  pill: { height: 40, side: 12, gap: 6, filledSide: 18 },
  /** «Старт» and «Стоп» of a set that is timed. */
  actionPill: { height: TOUCH.actionDp, minWidth: 150, side: 20, gap: 8 },
  /**
   * A text shown by a tap on its title. `vertical` is around the title, `underline` its dots under its text; `top` is between
   * the row of the title and the frame.
   */
  tapHint: {
    vertical: 2,
    height: 28,
    underline: 0,
    bubble: { top: 2, maxWidth: 290, vertical: 10, side: 12, radius: 12 },
  },
  /** The line under a header that says what to do on the screen. */
  screenHint: { side: 20, bottom: 10 },
  /** Why a screen is not as usual; `bottom` is under one between the parts
   * of a screen, `inForm` over and under one in a form, besides the form's own gap. */
  infoBox: { gap: 10, vertical: 12, side: 14, outside: 16, bottom: 12, inForm: 14 },
  /** What the user noted down, in a box; `iconTop` puts the icon at the first line. */
  noteBox: { gap: 8, vertical: 10, side: 12, radius: 12, iconTop: 2 },
  /** One choice as a row: its name over what it holds, a sign at the end of the chosen one. */
  choiceRow: { minHeight: 60, gap: 10, vertical: 10, side: 14, inner: 2 },
  emptyList: { top: 35, side: 4, bottom: 13 },
  /** The body figure: in the box of a row, as a choice, on a tile, and at the head of a screen on a box of its own. */
  figure: {
    row: { width: 16, height: 26 },
    choice: { width: 24, height: 38 },
    tile: { width: 40, height: 62 },
    head: { width: 44, height: 68 },
  },
  /** Letters in the place of a figure; `around` makes them as high as the figure where it stands alone. */
  letters: {
    row: { side: 28, radius: 9, around: 0 },
    choice: { side: 30, radius: 10, around: 4 },
    tile: { side: 44, radius: 14, around: 9 },
    head: { side: 52, radius: 14, around: 0 },
  },
  /** The figure's box at the head of a list, and the number of its rows beside it. */
  listHead: { side: 20, bottom: 12, gap: 14, box: { width: 72, height: 80 } },
  /**
   * A small filled button in a box that says something. `tall`: the one that is the main action of what is on the
   * screen; `beside`: at the end of a note, as high as the «✕» after it (`iconButton.inNote`).
   */
  smallAction: {
    inText: { side: 10, padding: 6 },
    tall: { side: 14, padding: 9 },
    beside: { side: 12, padding: 8 },
  },
  /**
   * A line that is on or off, with a knob in a bar at its end; `on` is where the knob goes then. With `vertical` a label
   * of two lines still fits in `minHeight`, and one of a large font touches nothing over or under it.
   */
  toggle: {
    minHeight: 52,
    vertical: 6,
    gap: 12,
    bar: { width: 52, height: 32 },
    knob: { side: 23, top: 3, off: 3, on: 22 },
  },
  /**
   * A bordered button across the screen. `side`: the prototype has none; it keeps the label of a large font off the
   * border, and is no more than leaves a long one with its icon in one line on a phone 360 wide. `reasonGap` is above
   * the reason it is inactive.
   */
  outlinedButton: { minHeight: 52, side: 4, gap: 8, reasonGap: 8 },
  /**
   * A sheet over the bottom of the screen: its top corners, the grip, its lines and its two buttons,
   * which stand under each other when the least width of one does not fit.
   */
  sheet: {
    maxHeight: '88%',
    radius: 26,
    top: 8,
    side: 16,
    bottom: 20,
    grip: { width: 40, height: 4, radius: 2, bottom: 12 },
    lines: { top: 12, gap: 12, bottom: 18, iconGap: 10, iconTop: 1 },
    /** One that explains a number: over each paragraph and over its button, and the box of the calculation. */
    explained: { gap: 10, buttonTop: 16, box: { gap: 4, padding: 12 } },
    /** A sheet with a field: over its title, and between its parts. */
    form: { top: 12, titleGap: 16, gap: 12 },
    buttons: { gap: 8, side: 8, cancel: { share: 1, least: 92 }, action: { share: 2, least: 120 } },
  },
  /** A row that folds a part of a list: a sign in a box, a name, a number, an arrow. */
  listFold: { minHeight: 56, gap: 12 },
  /** A small action in words over a list. */
  linkButton: { height: 32, side: 4, gap: 4, top: 6, bottom: 4 },
  /** The parts of «Сегодня», one under another. */
  today: {
    gap: 14,
    /** The workouts of the program: a bar of each over its name. One that was passed over is an outline. */
    strip: {
      gap: 4,
      minHeight: 40,
      top: 4,
      nameGap: 5,
      bar: { height: 6, radius: 3, outline: 1.5 },
    },
    /** What is said under them: nearer to them than to the exercises. `actionBottom`: no button is below. */
    hint: { top: -6, bottom: 12, gap: 8, actionTop: 6, actionBottom: 32 },
    /** The exercises of the shown one; the short summary of each has a half of the line at the most. */
    list: { gap: 8, iconGap: 10, summaryMost: '50%' },
  },
  /** Between a small remark and its icon. */
  iconLine: { gap: 6 },
  /** A card that is one button, or has its own: `actionGap` is between them. */
  tapCard: { padding: 16, gap: 12, actionGap: 10 },
  /** The exercises of a workout, one under another. */
  workout: {
    empty: { top: 35, side: 4, bottom: 19 },
    add: { top: 10, bottom: 12 },
    /** «Завершить тренировку» or «Отменить тренировку» under it. */
    end: { top: 6 },
    closed: { minHeight: 60, vertical: 8, side: 14, gap: 10 },
    /**
     * The name and the dots of an exercise that is one row. `name`: the least room it has beside them, and that
     * of a letter of the longest words, about: the widest words of the catalog that `least` does not cover have
     * 10.0–10.2 for each letter, by the theme; `dotsTop`: over the dots that stand under it.
     */
    row: { gap: 10, dotsTop: 5, name: { least: 96, letter: 10 } },
    open: {
      outside: 8,
      top: 2,
      side: 14,
      bottom: 14,
      title: { top: 10, bottom: 4, left: 2, gap: 8, minHeight: 44, dotsTop: 5 },
    },
    /** The hint of more weight under the title; with less than `labelLeast` for its words the buttons go under them. */
    hint: {
      top: 2,
      outside: 4,
      bottom: 10,
      vertical: 8,
      right: 4,
      left: 12,
      gap: 8,
      radius: 12,
      labelLeast: 100,
    },
    /** «Прошлый раз» between the title and the spread sets. */
    lastTime: { side: 2, bottom: 8 },
    /**
     * A dot per set; `maxWidth` is of those beside the name, in a closed exercise. `diamond`: how much smaller the square
     * of a set with the sides apart is, so that on its corner it looks as large as a dot. `zone`: how far a finger is
     * taken around those of the open exercise: up over the name and down to the edges of the stack; before the first one
     * of a line, where ⠿ takes the other half of the gap, and after the last one.
     */
    dots: {
      size: 9,
      gap: 5,
      maxWidth: 80,
      diamond: 0.86,
      zone: { top: 29, bottom: 6, first: 4, last: 14 },
    },
    /**
     * The sets before the open one and after it, as sheets of paper under it: of each `seen` is seen,
     * and it is narrower by `step` a side than the one over it.
     */
    pages: { most: 3, height: 17, seen: 3, step: 4 },
    /**
     * Under them the estimated maximum and the arrow that spreads them. `arrow`: how wide it takes a finger, and the margin
     * that brings the circle in it to the edge.
     */
    foot: { top: 6, side: 2, minHeight: 32, gap: 8, arrow: { width: 44, right: -10 } },
    /** The estimated maximum in a line of its own, under what adds a set. */
    maximum: { top: 6, side: 2, bottom: 4 },
    /** A done set among all the sets of an exercise in one line. */
    doneSet: { side: 5, radius: 6, gap: 2 },
    /** The round arrow of the foot, of a line that spreads and of «Свернуть». */
    arrow: 24,
    /** «Свернуть» under the spread sets. */
    fold: { bottom: 8, height: 32, left: 12, right: 6, gap: 4 },
    /**
     * The open set that is timed, before it is done. «Удалить» lies in its corner, beside its name in the
     * middle, on a screen `cornerFrom` wide, by the size of the font: there the longest name, «Подход 10 из 12»,
     * is 8 from it. On a narrower one, or with a larger font, the two are a line, before the start as after it.
     */
    timed: {
      vertical: 14,
      side: 12,
      gap: 10,
      remove: { top: 8, right: 12, cornerFrom: 388 },
    },
    complete: { top: 8, bottom: 10, height: 56, radius: 14, gap: 8 },
    /**
     * What an exercise says of another one, before «Готово» or instead of it; `labelLeast`: with less room
     * for its icon and text the button goes under them. `actionsTop`: over more buttons than one, which are under the text.
     */
    note: {
      top: 8,
      vertical: 10,
      side: 12,
      radius: 12,
      gap: 8,
      actionsTop: 8,
      before: { bottom: 2, iconTop: 0, labelLeast: 164 },
      instead: { bottom: 10, iconTop: 1, labelLeast: 130 },
    },
    /**
     * The sheet of an exercise: over its note; around the choice of the numbers, between its rows and under
     * each hint; between the actions.
     */
    menu: {
      noteTop: 8,
      numbers: { top: 12, titleBottom: 8, gap: 6, hintBottom: 14 },
      /** `top`: under the name, when nothing stands between them. */
      actions: { top: 12, gap: 10, hintBottom: 14 },
    },
    /** The lime edge at the left: of the exercise whose timer runs, and of a superset. */
    edge: { timer: 3, superset: 7 },
    /**
     * Exercises done in turns, in one card. `line`: one that is not open, as a row; `body`: one
     * with its sets.
     * The prototype has 6 under a body: with 10 the arrow and ⓘ at its foot have the least touch zone.
     */
    superset: {
      head: { top: 8, right: 12, bottom: 2, left: 16, gap: 8 },
      line: { minHeight: 50, vertical: 4, right: 14, left: 18, gap: 10 },
      body: { top: 0, right: 14, bottom: 10, left: 20 },
      letter: { side: 26, radius: 8 },
      /** «Суперсет с…»: under its hint, and over «+ Из библиотеки». */
      sheet: { hintBottom: 14, libraryTop: 6 },
    },
    /** What stands around the exercise that a held one is joined with, and its name over the border. */
    dropTarget: {
      border: 3,
      away: 3,
      label: { top: 12, right: 12, vertical: 2, side: 10, radius: 10 },
    },
    /** The bar of the rest under what scrolls; `shares` are of the widths of its three buttons. */
    rest: {
      top: 10,
      side: 16,
      bottom: 14,
      gap: 8,
      progress: { height: 6, radius: 3 },
      button: { height: 46, radius: 12, padding: 6, shares: { step: 1, end: 1.5 } },
    },
  },
  /** «Программа»: over the name of the program, and its workouts one under another. */
  program: {
    head: { side: 4, bottom: 4, gap: 4, nameGap: 6, arrowTop: 4 },
    /** What a program that is not active says; with less than `labelLeast` for the text the button goes under it. */
    inactive: { top: 8, vertical: 10, left: 12, right: 4, radius: 12, gap: 10, labelLeast: 130 },
    card: { over: 12, top: 8, right: 14, bottom: 8, left: 14, gap: 10, textGap: 3 },
    next: { vertical: 2, side: 8 },
    add: { top: 22, bottom: 12 },
    /** An exercise of a workout as a row, and as a line of a superset, which has the padding of `member` around it. */
    line: { minHeight: 60, memberMinHeight: 50, vertical: 8, right: 4, gap: 10, textGap: 1 },
    member: { left: 18, bottom: 0 },
    /** «Начать эту тренировку»: under the hint, and over what is missing. */
    start: { top: 12, reasonGap: 6, side: 4 },
    /** Between the actions of «⋯», and under their title. */
    menu: { top: 12, gap: 10 },
    /**
     * «Мои программы»: over its hint and under it, as in «Готовые программы», over «+ Новая программа», and between its
     * three buttons.
     */
    list: { hintTop: 4, hintBottom: 14, addTop: 10, buttonGap: 12 },
    /** «Готовые программы»: under the levels. */
    ready: { chipsBottom: 8 },
  },
  /** «История»: its parts one under another, each in a card. */
  history: {
    gap: 12,
    /** `card`: around what is in the calendar and in the card that stands in its place. */
    card: { padding: 14, headBottom: 10, headGap: 8 },
    /** ‹ month › and ‹ year ›: the arrows begin before what stands under them. */
    turned: { top: -4, side: -8, bottom: 4 },
    /**
     * The days: the name of the week, then seven squares, as wide as there is room for and `most` at the most. `ring`: around
     * today, `away` from its square. `many`: the number of its workouts, over the corner of it.
     */
    days: {
      week: 52,
      most: 30,
      gap: 5,
      radius: 6,
      ring: { away: 1, width: 2 },
      many: { over: 5, height: 14, side: 3, radius: 7 },
    },
    /** A workout of the list: its day, what it was, an arrow. */
    row: { gap: 12, vertical: 12, right: 10, left: 14, day: 38, textGap: 3 },
    /** Over the name of a month in the list, besides the gap; and beside it. */
    month: { top: 8, side: 4 },
    /** When a past workout was, under its name. */
    when: { side: 4 },
    /** The number a card is about: between it and the lines under it, and under them. */
    number: { gap: 2, bottom: 8 },
    /** Under the day of a sheet with its workouts. */
    sheetTitleBottom: 4,
  },
  /**
   * A line of values over time. `values`: the least width of those at the left, so that graphs under each other begin in one
   * line, and what is kept between them and the line; `right` is after the last point and `outside` the room a point takes over
   * the edge. `greatest`: its value over the point, `away` from the middle of it, which ends at the point when it is nearer than
   * `edge` to the right side. `bubble`: what is said of the chosen point. `drag`: how far a finger goes along the line to lead the
   * bubble, and up or down for the page to have it.
   */
  graph: {
    values: { least: 41, right: 6 },
    top: 11,
    height: 122,
    right: 9,
    outside: 8,
    stroke: 2,
    dash: 3,
    point: { radius: 4.5, chosenRadius: 5, stroke: 1.5 },
    greatest: { away: 7, width: 120, edge: 55, halo: 3 },
    ends: { top: 9, gap: 8 },
    bubble: { width: 140, vertical: 6, side: 10, radius: 10 },
    drag: 10,
  },
  /** What a screen's «⋯» opens, under the header's buttons. */
  menu: { right: 14, minWidth: 210, padding: 6, item: { gap: 10, side: 12, radius: 12 } },
  tabBar: { minHeight: 70, bottom: 4, gap: 4, pill: { width: 52, height: 30 } },
  toast: {
    side: 14,
    /** Between the toast and the tab bar under it. */
    aboveTabBar: 14,
    /** Between it and a bar that a screen has there instead. */
    aboveBar: 12,
    minHeight: 52,
    left: 16,
    right: 8,
    padding: 6,
    gap: 8,
    actionPadding: 8,
    /** Three of the longest names on a phone 360 wide; with a font of 200% they would be higher than the screen. */
    lines: 10,
  },
} as const;
/**
 * How far the system font size may grow a label whose place cannot grow with it: the longest tab
 * name still fits a fifth of a 360 dp wide phone, and the number of a day its square of the calendar there. The names over
 * and beside the squares fit only as they are, "Wed" and "this week" are the longest; letters that are a picture do not
 * grow either.
 */
export const MAX_FONT_SCALE = { tab: 1.08, dayNumber: 1.15, weekName: 1, picture: 1 } as const;
/**
 * Opacity of pressed and inactive controls, of a form that is only looked at, of numbers that wait for a timer
 * (they are read, so they keep MIN_TEXT_CONTRAST in every palette), of a muted row's sign, of an arrow that leads no
 * further, and of a day that has not come yet.
 */
export const OPACITY = {
  pressed: 0.85,
  inactive: 0.4,
  chosenDetail: 0.7,
  notChosen: 0.35,
  locked: 0.62,
  mutedSign: 0.6,
  noFurther: 0.25,
  notYet: 0.55,
} as const;
/** How long a thing that is new on the screen is marked. */
export const MARK_MS = 1_800;
/** How often a list that is watched says how far it is scrolled: every frame. */
export const SCROLL_EVENT_MS = 16;
/** How long an element of a list takes to its new place. */
export const MOVE_MS = 150;
/**
 * How a list scrolls by itself while an element of it is held near its top or its bottom edge: how near,
 * and how fast at the edge itself. `after`: how far the finger goes first, so that a mere touch of an
 * element at the edge scrolls nothing. `longestFrameMs`: a frame that came later scrolls no further.
 */
export const EDGE_SCROLL = { zone: 64, perSecond: 600, after: 8, longestFrameMs: 50 } as const;
/** WCAG AA for text; every palette is tested against it (contrast.test.ts). */
export const MIN_TEXT_CONTRAST = 4.5;
