import { COMMAND_KIND } from '@setvik/shared/commands';
import {
  LOCALE,
  type Locale,
  SET_TIMER_MODE,
  TABLE_NAME,
  WORKOUT_TEST_ID,
} from '@setvik/shared/model';
import {
  makeCatalog,
  makeRestTimer,
  makeSettings,
  makeSetTimer,
  makeWorkout,
  PLANK,
  SQUAT,
  testUuid,
} from '@setvik/shared/testing';
import { getCalendars } from 'expo-localization';
import { router, useNavigation } from 'expo-router';
import { act, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { TodayScreen } from '@/features/today';
import { systemClock } from '@/lib/runtime/system-clock';
import { INITIAL_APP_STATE } from '@/lib/store/app-state';
import { appStore } from '@/lib/store/app-store';
import type { WorkoutQuestion } from '@/lib/workout-question/workout-question';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn } from '@/testing/screen-gestures';
import { seedCard, seedTimedCard, setId } from '@/testing/workout-cards';

import { answerQuestion } from '../hooks/answer-question';
import { forgetWorkoutUi } from '../hooks/workout-ui-store';
import { ForgottenQuestion } from './forgotten-question';
import { TimerZero } from './timer-zero';

// What the phone's own code is told of a workout nobody touches, and what its buttons do (requirements 5.8), over
// the real dispatcher and SQLite: the workout began at 19:00, its last set was at 19:42 with a rest to 19:45.

const phone = vi.hoisted(() => ({
  zone: 0,
  question: { follow: vi.fn<(question: WorkoutQuestion) => Promise<void>>(), stop: vi.fn() },
  timer: { stop: vi.fn(), follow: vi.fn(), hasSounded: vi.fn<(at: number) => boolean | null>() },
  start: vi.fn(),
}));
const sink = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('@/lib/workout-question/workout-question-module', () => ({
  workoutQuestion: phone.question,
}));
vi.mock('@/lib/timer-signal/timer-signal-module', () => ({ timerSignal: phone.timer }));
vi.mock('@/lib/errors/error-sink', () => sink);
vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
vi.mock('@/lib/runtime/start-runtime', () => ({ startRuntimeOnce: phone.start }));
vi.mock('@/lib/runtime/system-clock', async (original) => ({
  ...(await original<typeof import('@/lib/runtime/system-clock')>()),
  systemZone: () => phone.zone,
}));
vi.mock('expo-linking', () => ({ createURL: (path: string) => `setvik-test:/${path}` }));

const { Workouts, WorkoutExercises, WorkoutSets, CurrentTimer, UserSettings } = TABLE_NAME;
const { FinishSheet, Paused } = WORKOUT_TEST_ID;
const EIGHT = [80, 8] as const;
const at = (time: string): string => `2026-01-05T${time}.000Z`;
const ms = (time: string): number => Date.parse(at(time));
const WORKOUT = makeWorkout({ startedAt: at('19:00:00'), lastActionAt: at('19:42:00') });
/** What the question after that set says it is about. */
const ABOUT = `${WORKOUT.id}_${String(ms('19:42:00'))}`;

let app: AppHarness;
let m: Mounted | null = null;
const listeners = new Set<(state: 'active' | 'background') => void>();
const activity = { now: 'active' as 'active' | 'background' };
const { find, byTestId, tap } = gesturesOn(() => document.body);
const beAt = (time: string) => vi.setSystemTime(ms(time));
const pass = (sec: number) => {
  act(() => {
    vi.advanceTimersByTime(sec * 1000);
  });
};
const goTo = (state: 'active' | 'background') => {
  activity.now = state;
  act(() => {
    for (const tell of [...listeners]) tell(state);
  });
};
const launch = (screen = <ForgottenQuestion />) => {
  m = mountWithToasts(screen);
  pass(1);
};
const speak = (locale: Locale) => {
  app.seed({ [UserSettings]: [makeSettings({ locale })] });
};
/** With a set done at 19:42 and its rest, or with none. */
const forget = (isAnyDone = true) => {
  app.seed({ [Workouts]: [WORKOUT] });
  seedCard(app, 0, SQUAT.slug, [EIGHT, EIGHT], isAnyDone ? [0] : []);
  if (!isAnyDone) return;
  const set = app.rows(WorkoutSets).find(({ id }) => id === setId(0, 0));
  if (set) app.seed({ [WorkoutSets]: [{ ...set, isDone: true, doneAt: at('19:42:00') }] });
  app.seed({
    [CurrentTimer]: [makeRestTimer({ setId: setId(0, 0), restEndsAt: at('19:45:00') })],
  });
};
const told = (): WorkoutQuestion => {
  const last = phone.question.follow.mock.calls.at(-1);
  if (last === undefined) throw new Error('nothing was told');
  return last[0];
};
/** The lines of the question, and of the pause in its stead. */
const lines = () => told().notices.map(({ title, text }) => [title, text]);
const moments = () => told().notices.map((notice) => new Date(notice.at).toISOString());

beforeEach(() => {
  vi.useFakeTimers({ now: ms('19:42:01') });
  vi.clearAllMocks();
  activity.now = 'active';
  phone.zone = 0;
  phone.start.mockResolvedValue({ ok: true });
  phone.timer.hasSounded.mockReturnValue(true);
  vi.spyOn(AppState, 'currentState', 'get').mockImplementation(() => activity.now);
  vi.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    const tell = listener as (state: 'active' | 'background') => void;
    listeners.add(tell);
    return { remove: () => listeners.delete(tell) };
  });
  router.setParams = vi.fn();
  vi.mocked(useNavigation).mockReturnValue(route);
  forgetWorkoutUi();
  app = startAppHarness(makeCatalog(1, SQUAT, PLANK), undefined, systemClock);
  app.seed({ [UserSettings]: [makeSettings()] });
});
afterEach(() => {
  m?.unmount();
  m = null;
  app.stop();
  vi.useRealTimers();
  vi.mocked(getCalendars).mockReset();
  vi.mocked(getCalendars).mockReturnValue([{ uses24hourClock: true }] as never);
  vi.restoreAllMocks();
});

describe('what the phone is told', () => {
  it('30 minutes after the rest the question, 5 minutes later the pause, with their links and buttons', () => {
    forget();
    launch();
    expect(told()).toEqual({
      notices: [
        {
          at: ms('20:15:00'),
          title: 'Тренировка ещё идёт?',
          text: 'Последний подход — 19:42',
          url: 'setvik-test://workout',
        },
        {
          at: ms('20:20:00'),
          title: 'Тренировка на паузе с 19:42',
          text: null,
          url: 'setvik-test://(tabs)/today',
        },
      ],
      channelName: 'Забытая тренировка',
      continueLabel: 'Продолжить',
      task: 'workout-question-answer',
      about: ABOUT,
      endLabel: 'Завершить',
      endUrl: `setvik-test://(tabs)/today?asked=${ABOUT}&end=finish`,
    });
    expect(phone.question.stop).not.toHaveBeenCalled();
  });

  it('of a workout from a program its name too', () => {
    forget();
    app.seed({
      [Workouts]: [
        {
          ...WORKOUT,
          programWorkoutId: testUuid(50),
          programWorkoutName: 'Ноги А',
          programName: 'Мой сплит',
        },
      ],
    });
    launch();
    expect(lines()).toEqual([
      ['Тренировка «Ноги А» ещё идёт?', 'Последний подход — 19:42'],
      ['Тренировка «Ноги А» на паузе с 19:42', null],
    ]);
  });

  it.each([
    [LOCALE.Ru, 'Тренировка ещё идёт?', 'Подходов пока нет', 'Отменить тренировку'],
    [LOCALE.En, 'Is the workout still on?', 'No sets yet', 'Cancel workout'],
    [LOCALE.Pl, 'Trening jeszcze trwa?', 'Nie ma jeszcze żadnej serii', 'Anuluj trening'],
  ])('without a done set the end is a cancel (%s)', (locale, title, text, label) => {
    forget(false);
    speak(locale);
    launch();
    expect(moments()).toEqual([at('20:12:00'), at('20:17:00')]);
    expect(lines()[0]).toEqual([title, text]);
    expect(told().endLabel).toBe(label);
    expect(told().endUrl).toBe(`setvik-test://(tabs)/today?asked=${ABOUT}&end=cancel`);
  });

  it('of a set that runs until «Стоп»: 30 minutes from the end of its plan, and it can be finished', () => {
    app.seed({ [Workouts]: [WORKOUT] });
    seedTimedCard(app, 0, [{ timeSec: 1200 }], { timerMode: SET_TIMER_MODE.UntilStopped });
    app.seed({
      [CurrentTimer]: [makeSetTimer({ setId: setId(0, 0), setStartsAt: at('19:42:00') })],
    });
    launch();
    expect(moments()).toEqual([at('20:32:00'), at('20:37:00')]);
    expect(lines()).toEqual([
      ['Тренировка ещё идёт?', 'Подход идёт с 19:42'],
      ['Тренировка на паузе с 20:02', null],
    ]);
    expect(told().endLabel).toBe('Завершить');
  });

  it('of sets that «По таймеру» does by itself: from the end of the last of them', () => {
    app.seed({ [Workouts]: [WORKOUT] });
    seedTimedCard(app, 0, [{ timeSec: 20 }, { timeSec: 20 }], { restSec: 60 });
    app.seed({
      [CurrentTimer]: [makeSetTimer({ setId: setId(0, 0), setStartsAt: at('19:42:05') })],
    });
    launch();
    expect(moments()).toEqual([at('20:13:45'), at('20:18:45')]);
    expect(lines()[0]).toEqual(['Тренировка ещё идёт?', 'Последний подход — 19:43']);
  });

  it('anew a second after a gesture, once for several, and at once when the app goes; of a finished one that there is nothing', () => {
    forget();
    launch();
    phone.question.follow.mockClear();
    beAt('19:43:00');
    act(() => {
      app.dispatch(
        {
          kind: COMMAND_KIND.EndRest,
          payload: { setId: setId(0, 0), endedAt: at('19:43:00'), goesOn: true },
        },
        { undoable: false },
      );
    });
    complete('19:43:00');
    expect(phone.question.follow).not.toHaveBeenCalled();
    pass(1);
    expect(phone.question.follow).toHaveBeenCalledTimes(1);
    expect(lines()[0]).toEqual(['Тренировка ещё идёт?', 'Последний подход — 19:43']);
    act(() => {
      app.dispatch(
        {
          kind: COMMAND_KIND.FinishWorkout,
          payload: { id: WORKOUT.id, finishedAt: at('19:50:00'), isLeft: false, lineup: null },
        },
        { undoable: false },
      );
    });
    goTo('background');
    expect(phone.question.stop).toHaveBeenCalledTimes(1);
    pass(5);
    expect(phone.question.stop).toHaveBeenCalledTimes(1);
  });

  it('nothing until the rows are read, and nothing while a 0 waits to be written', () => {
    appStore.setState(INITIAL_APP_STATE);
    launch();
    app.seed({ [Workouts]: [WORKOUT] });
    seedTimedCard(app, 0, [{ timeSec: 20 }, { timeSec: 20 }]);
    app.seed({
      [CurrentTimer]: [makeSetTimer({ setId: setId(0, 0), setStartsAt: at('19:41:00') })],
    });
    pass(1);
    expect(phone.question.follow).not.toHaveBeenCalled();
    expect(phone.question.stop).not.toHaveBeenCalled();
  });

  it('in the zone and the hours of the phone, which may change while the app is away', () => {
    forget();
    speak(LOCALE.En);
    launch();
    expect(lines()[1]).toEqual(['Workout paused since 19:42', null]);
    goTo('background');
    phone.zone = 60;
    vi.mocked(getCalendars).mockReturnValue([{ uses24hourClock: false }] as never);
    goTo('active');
    pass(1);
    expect(lines()[1]).toEqual(['Workout paused since 8:42 PM', null]);
  });

  it('a phone that could not be told is reported, and nothing else fails', async () => {
    forget();
    phone.question.follow.mockRejectedValueOnce(new Error('full'));
    launch();
    await act(() => Promise.resolve());
    expect(sink.reportError.mock.calls).toEqual([
      ['signal', 'the phone was not told of the question', new Error('full')],
    ]);
  });
});

describe('«Продолжить» of the notification', () => {
  const answer = (about = ABOUT) => act(() => answerQuestion({ about }));
  const workout = () => app.rows(Workouts)[0];

  it('goes on with the workout, ends the rest with its line, and is asked anew in 30 minutes', async () => {
    forget();
    beAt('20:50:00');
    await answer();
    expect(workout()).toMatchObject({ state: 'running', lastActionAt: at('20:50:00') });
    expect(app.rows(CurrentTimer)).toEqual([]);
    expect(phone.timer.stop).toHaveBeenCalledTimes(1);
    expect(moments()).toEqual([at('21:20:00'), at('21:25:00')]);
    expect(told().about).toBe(`${WORKOUT.id}_${String(ms('20:50:00'))}`);
  });

  it('writes the sets that were done without the app first', async () => {
    app.seed({ [Workouts]: [WORKOUT] });
    seedTimedCard(app, 0, [{ timeSec: 20 }, { timeSec: 20 }], { restSec: 60 });
    app.seed({
      [CurrentTimer]: [makeSetTimer({ setId: setId(0, 0), setStartsAt: at('19:42:05') })],
    });
    beAt('20:14:00');
    await answer(`${WORKOUT.id}_${String(ms('19:43:45'))}`);
    expect(app.rows(WorkoutSets).map(({ doneAt }) => doneAt)).toEqual([
      at('19:42:25'),
      at('19:43:45'),
    ]);
    expect(workout()).toMatchObject({ lastActionAt: at('20:14:00') });
  });

  it.each([
    [
      'after a set done in the app',
      () => {
        complete('20:16:00');
      },
      ABOUT,
    ],
    ['of another workout', () => undefined, `${testUuid(9)}_${String(ms('19:42:00'))}`],
  ])(
    '%s changes nothing more, and the phone is told what is so now',
    async (_name, before, about) => {
      forget();
      beAt('20:16:00');
      before();
      const stored = workout();
      phone.question.follow.mockClear();
      beAt('20:18:00');
      await answer(about);
      expect(workout()).toEqual(stored);
      expect(phone.question.follow).toHaveBeenCalledTimes(1);
    },
  );

  it('tapped twice goes on once', async () => {
    forget();
    beAt('20:50:00');
    await answer();
    const stored = workout();
    beAt('20:50:01');
    await answer();
    expect(workout()).toEqual(stored);
  });

  it('of a workout that ended takes the notification away', async () => {
    beAt('20:50:00');
    await answer();
    expect(app.rows(Workouts)).toEqual([]);
    expect(phone.question.stop).toHaveBeenCalledTimes(1);
  });

  it('leaves the notification when the database does not open', async () => {
    forget();
    beAt('20:50:00');
    phone.start.mockResolvedValue({ ok: false, error: new Error('refused') });
    await answer();
    expect(workout()).toMatchObject({ lastActionAt: at('19:42:00') });
    expect(phone.question.follow).not.toHaveBeenCalled();
    expect(phone.question.stop).not.toHaveBeenCalled();
  });
});

/** What the screen says of its own route. */
const route = { setParams: vi.fn() };
type Answer = { readonly asked?: string | undefined; readonly end?: string | undefined };

/**
 * «Сегодня» with the parameters of its route. As in expo-router, `router` drops them until the navigators are mounted,
 * which is after their screens, and what a screen asks of its own navigation object waits for that.
 */
const Route = ({
  first,
  onReady,
}: {
  first: Answer;
  onReady: (tap: (to: Answer) => void) => void;
}) => {
  const [params, setParams] = useState(first);
  route.setParams.mockImplementation((change: Answer) => {
    setParams((now) => ({ ...now, ...change }));
  });
  useEffect(() => {
    vi.mocked(router.setParams).mockImplementation(route.setParams);
    onReady(setParams);
  }, [onReady]);
  return <TodayScreen asked={params.asked} end={params.end} />;
};

describe('the end the notification offered', () => {
  let tapAgain: (to: Answer) => void;
  const open = (time: string, asked = ABOUT, end = 'finish') => {
    beAt(time);
    launch(
      <>
        <TimerZero />
        <Route
          first={{ asked, end }}
          onReady={(tapOn) => {
            tapAgain = tapOn;
          }}
        />
      </>,
    );
  };
  const FINISH = PART_TEST_ID.action(FinishSheet);

  it.each([
    ['while the question stands', '20:16:00'],
    ['while the workout is paused', '22:00:00'],
  ])('%s opens the sheet, which ends the workout at the last action', (_name, time) => {
    forget();
    open(time);
    expect(route.setParams).toHaveBeenCalledExactlyOnceWith({
      asked: undefined,
      end: undefined,
    });
    expect(app.rows(Workouts)).toMatchObject([{ state: 'running' }]);
    tap(FINISH);
    expect(app.rows(Workouts)).toMatchObject([{ state: 'finished', finishedAt: at('19:42:00') }]);
    expect(find(FinishSheet)).toBeNull();
  });

  it.each([
    ['the question', '20:16:00'],
    ['the pause', '20:21:00'],
  ])('finished from %s and undone, it is asked about again as before', async (_name, time) => {
    forget();
    beAt(time);
    launch(
      <>
        <ForgottenQuestion />
        <TodayScreen asked={ABOUT} end="finish" />
      </>,
    );
    const before = [Workouts, WorkoutExercises, WorkoutSets, CurrentTimer].map((table) =>
      app.rows(table),
    );
    const asked = told();
    tap(FINISH);
    pass(1);
    expect(phone.question.stop).toHaveBeenCalledTimes(1);
    phone.question.follow.mockClear();
    // The button of the finished one, left in the shade for that second.
    await act(() => answerQuestion({ about: ABOUT }));
    expect(app.rows(Workouts)).toMatchObject([{ state: 'finished' }]);
    expect(phone.question.stop).toHaveBeenCalledTimes(2);
    tap(PART_TEST_ID.action(TOAST_TEST_ID));
    pass(1);
    expect(
      [Workouts, WorkoutExercises, WorkoutSets, CurrentTimer].map((table) => app.rows(table)),
    ).toEqual(before);
    expect(told()).toEqual(asked);
    expect(find(FinishSheet)).toBeNull();
  });

  it('records the set that runs until «Стоп» with its plan, though the workout is not paused yet', () => {
    app.seed({ [Workouts]: [WORKOUT] });
    seedTimedCard(app, 0, [{ timeSec: 1200 }], { timerMode: SET_TIMER_MODE.UntilStopped });
    app.seed({
      [CurrentTimer]: [makeSetTimer({ setId: setId(0, 0), setStartsAt: at('19:42:00') })],
    });
    open('20:33:00');
    expect(byTestId(FinishSheet).textContent).toContain(
      'Подход, который ещё идёт, запишется как 20:00',
    );
    tap(FINISH);
    expect(app.rows(Workouts)).toMatchObject([{ state: 'finished', finishedAt: at('20:02:00') }]);
    expect(app.rows(WorkoutSets)).toMatchObject([{ timeSec: 1200, doneAt: at('20:02:00') }]);
  });

  it('«Отменить тренировку» cancels at once', () => {
    forget(false);
    open('20:13:00', ABOUT, 'cancel');
    expect(app.rows(Workouts)).toEqual([]);
    expect(find(FinishSheet)).toBeNull();
    expect(document.body.textContent).toContain('Тренировка отменена');
  });

  it('«Завершить» of a set whose signal never came opens only «Сегодня»: the set is not done, and nothing is cancelled', () => {
    app.seed({ [Workouts]: [WORKOUT] });
    seedTimedCard(app, 0, [{ timeSec: 20 }]);
    app.seed({
      [CurrentTimer]: [makeSetTimer({ setId: setId(0, 0), setStartsAt: at('19:42:05') })],
    });
    launch();
    expect(told().endLabel).toBe('Завершить');
    const { about } = told();
    m?.unmount();
    phone.timer.hasSounded.mockReturnValue(false);
    open('20:16:00', about);
    expect(app.rows(CurrentTimer)).toEqual([]);
    expect(app.rows(WorkoutSets)).toMatchObject([{ doneAt: null }]);
    expect(route.setParams).toHaveBeenCalledTimes(1);
    expect(app.rows(Workouts)).toMatchObject([{ state: 'running' }]);
    expect(find(FinishSheet)).toBeNull();
    expect(document.body.textContent).not.toContain('Тренировка отменена');
  });

  it.each([
    [
      'after an answer',
      ABOUT,
      () => {
        complete('20:20:00');
      },
    ],
    ['of another workout', `${testUuid(9)}_${String(ms('19:42:00'))}`, () => undefined],
    ['that is none of ours', 'nothing', () => undefined],
  ])('%s does nothing', (_name, asked, before) => {
    forget();
    before();
    const stored = app.rows(Workouts);
    open('20:21:00', asked);
    expect(find(FinishSheet)).toBeNull();
    expect(app.rows(Workouts)).toEqual(stored);
  });

  it('opens the sheet again on a second equal tap, though the rows were read before the first screen', () => {
    forget();
    open('20:16:00');
    tap(PART_TEST_ID.cancel(FinishSheet));
    expect(find(FinishSheet)).toBeNull();
    act(() => {
      tapAgain({ asked: ABOUT, end: 'finish' });
    });
    expect(byTestId(FinishSheet)).toBeTruthy();
  });

  it('waits until the rows are read', () => {
    forget();
    const read = appStore.getState();
    appStore.setState(INITIAL_APP_STATE);
    open('22:00:00');
    expect(route.setParams).not.toHaveBeenCalled();
    act(() => {
      appStore.setState(read);
    });
    expect(byTestId(FinishSheet)).toBeTruthy();
    expect(byTestId(Paused)).toBeTruthy();
  });
});

/** «Готово» of the second set. */
function complete(time: string): void {
  act(() => {
    app.dispatch(
      { kind: COMMAND_KIND.CompleteWorkoutSet, payload: { id: setId(0, 1), doneAt: at(time) } },
      { undoable: false },
    );
  });
}
