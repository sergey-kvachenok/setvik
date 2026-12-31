// The icons' drawings: strokes in a 24 × 24 box, the agreed ones of the prototype. A step adds
// the icons its screens use.

export const ICON = {
  Clock: 'clock',
  Lines: 'lines',
  Book: 'book',
  Trend: 'trend',
  Gear: 'gear',
  Minus: 'minus',
  Plus: 'plus',
  Fold: 'fold',
  Unfold: 'unfold',
  Search: 'search',
  Close: 'close',
  Check: 'check',
  Back: 'back',
  Forward: 'forward',
  Pen: 'pen',
  Squares: 'squares',
  Barbell: 'barbell',
  Person: 'person',
  Stopwatch: 'stopwatch',
  Heartbeat: 'heartbeat',
  Bolt: 'bolt',
  Info: 'info',
  Restore: 'restore',
  Trash: 'trash',
  Box: 'box',
  History: 'history',
  More: 'more',
  Drag: 'drag',
  Lock: 'lock',
  Play: 'play',
  Stop: 'stop',
  Merge: 'merge',
  Link: 'link',
  Unlink: 'unlink',
} as const;
export type IconName = (typeof ICON)[keyof typeof ICON];

/** The arrow at the end of what opens and folds again. */
export const foldIconOf = (isOpen: boolean): IconName => (isOpen ? ICON.Fold : ICON.Unfold);

type Place = { readonly x: number; readonly y: number };

type IconShape = {
  /** Squares of one size with round corners, by their left top corners. */
  readonly squares?: {
    readonly at: readonly Place[];
    readonly size: number;
    readonly radius: number;
  };
  /** One rectangle with round corners. */
  readonly lid?: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly rx: number;
  };
  /** Circles of one size, by their centres. */
  readonly dots?: { readonly at: readonly Place[]; readonly radius: number };
  readonly circle?: { readonly x: number; readonly y: number; readonly radius: number };
  readonly paths: readonly string[];
};

export const ICON_SHAPE: Readonly<Record<IconName, IconShape>> = {
  [ICON.Clock]: { circle: { x: 12, y: 12, radius: 8.5 }, paths: ['M12 7.5V12l3 2'] },
  [ICON.Lines]: { paths: ['M5 6h14M5 12h14M5 18h9'] },
  [ICON.Book]: {
    paths: [
      'M4 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H4z',
      'M20 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z',
    ],
  },
  [ICON.Trend]: { paths: ['M4 18l5-6 4 3 7-9'] },
  [ICON.Gear]: {
    circle: { x: 12, y: 12, radius: 3 },
    paths: [
      'M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1',
    ],
  },
  [ICON.Minus]: { paths: ['M5 12h14'] },
  [ICON.Plus]: { paths: ['M12 5v14M5 12h14'] },
  [ICON.Fold]: { paths: ['M6 15l6-6 6 6'] },
  [ICON.Unfold]: { paths: ['M6 9l6 6 6-6'] },
  [ICON.Search]: { circle: { x: 11, y: 11, radius: 7 }, paths: ['M20 20l-4-4'] },
  [ICON.Close]: { paths: ['M6 6l12 12M18 6L6 18'] },
  [ICON.Check]: { paths: ['M5 12.5l4.5 4.5L19 7'] },
  [ICON.Back]: { paths: ['M15 5l-7 7 7 7'] },
  [ICON.Forward]: { paths: ['M9 5l7 7-7 7'] },
  [ICON.Pen]: { paths: ['M4 20h4L19 9l-4-4L4 16z', 'M13 7l4 4'] },
  [ICON.Squares]: {
    squares: {
      at: [
        { x: 4, y: 4 },
        { x: 13.5, y: 4 },
        { x: 4, y: 13.5 },
        { x: 13.5, y: 13.5 },
      ],
      size: 6.5,
      radius: 1.6,
    },
    paths: [],
  },
  [ICON.Barbell]: { paths: ['M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11'] },
  [ICON.Person]: {
    circle: { x: 12, y: 4.6, radius: 2.1 },
    paths: ['M5 9l7-1.2L19 9M12 7.8V14M12 14l-3.2 6.4M12 14l3.2 6.4'],
  },
  [ICON.Stopwatch]: {
    circle: { x: 12, y: 13.5, radius: 7.5 },
    paths: ['M12 9.5v4l2.6 1.6M9.5 2.8h5M18.4 6.6l1.4-1.4'],
  },
  [ICON.Restore]: { paths: ['M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9', 'M4.5 4.5V9H9'] },
  [ICON.Trash]: { paths: ['M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13'] },
  [ICON.Box]: {
    lid: { x: 3, y: 4, width: 18, height: 5, rx: 1.5 },
    paths: ['M5 9v10h14V9M10 13h4'],
  },
  [ICON.History]: { paths: ['M3 12a9 9 0 1 0 3-6.7L3 8', 'M3 3v5h5', 'M12 7v5l3 2'] },
  [ICON.More]: {
    dots: {
      at: [
        { x: 5, y: 12 },
        { x: 12, y: 12 },
        { x: 19, y: 12 },
      ],
      radius: 1.3,
    },
    paths: [],
  },
  [ICON.Drag]: {
    dots: {
      at: [6, 12, 18].flatMap((y) => [
        { x: 9, y },
        { x: 15, y },
      ]),
      radius: 1.4,
    },
    paths: [],
  },
  [ICON.Lock]: {
    lid: { x: 5, y: 11, width: 14, height: 9, rx: 2 },
    paths: ['M8 11V8a4 4 0 0 1 8 0v3'],
  },
  [ICON.Play]: { paths: ['M8 5l11 7-11 7z'] },
  [ICON.Stop]: { lid: { x: 6, y: 6, width: 12, height: 12, rx: 2 }, paths: [] },
  [ICON.Merge]: { paths: ['M7 3v5c0 3.5 5 4.5 5 8.5V21M17 3v5c0 3.5-5 4.5-5 8.5'] },
  [ICON.Link]: {
    paths: [
      'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1',
      'M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    ],
  },
  [ICON.Unlink]: {
    paths: [
      'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7',
      'M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7',
      'M4 4l16 16',
    ],
  },
  [ICON.Info]: {
    circle: { x: 12, y: 12, radius: 8.5 },
    paths: ['M12 11.2v5M12 7.8v.1'],
  },
  [ICON.Bolt]: { paths: ['M13 3L5 13h6l-1 8 8-10h-6z'] },
  [ICON.Heartbeat]: {
    paths: [
      'M12 20s-8-5-8-11a4.3 4.3 0 0 1 8-2.2A4.3 4.3 0 0 1 20 9c0 6-8 11-8 11z',
      'M4.5 12.5h4l1.6-2.6 2.8 5 1.6-2.4h5',
    ],
  },
};
