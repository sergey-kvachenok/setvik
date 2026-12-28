// The question of a forgotten workout as a notification, which the native code of this app holds until its moment
// (decisions/workout-screen.md, "How a forgotten workout is asked about"). Its Kotlin side: modules/workout-question.
// Times are in ms of the phone's clock.

/** What the notification says from `at` on, in the place of the one before it. */
export type Notice = {
  readonly at: number;
  readonly title: string;
  /** The line under it; null: there is none. */
  readonly text: string | null;
  /** What a tap on it opens. */
  readonly url: string;
};

/** What is told of the running workout, for the case that nobody touches it again. */
export type WorkoutQuestion = {
  /** In their order. */
  readonly notices: readonly Notice[];
  /** What the settings of the phone call these notifications. */
  readonly channelName: string;
  /** The button that needs no unlocking: it runs `task`, without a screen, with `about`. */
  readonly continueLabel: string;
  readonly task: string;
  /** Which workout is asked about, and after what: for the app alone to read. */
  readonly about: string;
  /** The button that opens the app, at `endUrl`. */
  readonly endLabel: string;
  readonly endUrl: string;
};

/** What a task is given: the `about` of the question that was answered. */
export type Answered = Pick<WorkoutQuestion, 'about'>;

/** The native module. Its failures by itself come with those of the signals (`onFailure`, timer-signal.ts). */
export type WorkoutQuestionModule = {
  /** Holds the question in the place of the one before; a notice that is no longer due goes. */
  readonly follow: (question: WorkoutQuestion) => Promise<void>;
  /** Nothing is to be asked: the notification goes, and none comes. */
  readonly stop: () => Promise<void>;
};
