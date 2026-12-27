# Decisions — workout

What the workout, its timers, the lock screen and a forgotten workout do: requirements 3.2 and 5. The rules below are what the implementation adds.

- **Every data gesture is one command, or one gesture group** with one toast and one "Undo"
  (`.claude/rules/state-model.md`). Expanding a set, collapsing the stack and open sheets are
  screen state, never commands.
- **The open exercise and set are not stored.** The user opens an exercise, and «Готово» opens the
  one whose turn comes next (requirements 5.2); it lives in memory for as long as the app does. After
  a start of the app the workout opens at the turn after the set done last (`turnNow` and `nextTurn`
  in `packages/shared/src/workout/turns.ts` say whose turn it is, for both). Which set of an exercise
  that is, and so at which one its card opens, one function says for all of them (`openingSet`, the
  same file): the exercise of the set done last goes on after that set, then with one passed by; any
  other begins at its first set not done. With every set done the exercise done last stays open,
  after a start too (`openingCard`, the same file). While a set runs, the app opens at that set, wherever the
  turn is (`selectOpenCardId`, `selectOpenSetId`, `apps/mobile/src/features/workout/lib/read-workout.ts`).
- **What each exercise shows is remembered with it**, in the same memory
  (`apps/mobile/src/features/workout/hooks/workout-ui-store.ts`): the set it stands at, whether its stack
  is spread out, and whether «Шаг веса» shows its choices. An exercise that is left keeps its set, though
  a set done elsewhere would have it open at another one; the turn that comes to an exercise opens the set
  of the turn. «Готово» leaves the set it was for. With every set done and none opened there is nothing to
  stack them under, so they are shown spread. All of it goes when the workout is finished or cancelled; one
  brought back opens as after a start of the app.
- **A workout that ends takes its screen along** (`WorkoutOver`,
  `apps/mobile/src/features/workout/components/workout-over.tsx`): the screen leaves to «Сегодня» once no
  workout runs, and no gesture leads there by itself. «Завершить тренировку» and «Отменить тренировку»
  take the number that is being typed first, as every control does. The sheet of the first counts the sets as
  they are, for one may end by its timer under it (requirements 5.5). The «Отменить» of a cancelled one opens the workout again.
- **A done set that is open is only corrected.** Each change of it is written at once, as of any other;
  «Сохранить» takes the number still being typed and says so. The set to go on with (`readSetToDo`,
  `apps/mobile/src/features/workout/lib/read-workout.ts`) stays the one whose turn it is: «Свернуть» and
  «+ Подход» open that one. With every set done «Свернуть» leaves the done one on top, and «+ Подход»
  opens the new one among the spread sets.
- **A set that is deleted leaves its place to the next one,** and the last one to the one before it, done
  or not (`placeAfterRemoved`, `packages/shared/src/exercise/set-editor.ts`, for the form of an exercise
  too). When it was the last one to do, the exercise is done and shown spread, as after «Готово». Its
  «Отменить» opens it again in its exercise, and leaves the exercise that is open by then.
- **What is done in the open exercise keeps it open** (`useCardGesture`,
  `apps/mobile/src/features/workout/hooks/use-card-gesture.ts`), though the turn goes to another one: only
  «Готово» and the user open another.
- **An «Отменить» takes the number that is being typed first**, as every control does, since it may take
  its page away (`apps/mobile/src/components/toast-host.tsx`). A refused text returns to the number before
  it and its reason is shown; the «Отменить» is done all the same.
- **The running time is counted, never stored.** It is the phone's clock minus the start of the
  workout and, from step 8, minus the pause. One hook moves it and the rest (`useNow`,
  `apps/mobile/src/features/workout/hooks/use-now.ts`), each at its own whole second, only while its screen
  is in front and the app is in the foreground; coming back shows the time that passed.
- **«Готово» takes the number that is still being typed**, and is inactive until the set can be
  done with its numbers (`canBeDone`, `packages/shared/src/workout/card-sets.ts`). A second fast tap
  is not for the next set, which comes under the same finger; nor is one on a weight step for «Готово»,
  which comes there as the choices fold; nor one on «Создать» of the form over the workout for «Готово»
  or an exercise that is there once the form is gone (`useGuardOnReturn`,
  `apps/mobile/src/lib/navigation/use-guard-on-return.ts`); nor one on «Завершить тренировку» for
  the «Завершить» of its sheet, which would end the workout unread; nor one on that «Завершить» for the
  tab that is under it once the workout is gone (the same hook, in the tab bar). Nor is one on «Готово» for
  «−15 с» or «+15 с» of the bar it brings, nor one on «Начать подход» for a − or + that is there once the bar
  is gone. Those are tapped fast on purpose: they wait for another gesture, and never for one another
  (`isRepeated`, `apps/mobile/src/components/ui/use-one-at-a-time.ts`). Nor is one on «Старт» for the «Стоп»
  that comes in its place, nor the other way round.
- **A set of an exercise with a time has a card of its own until it is done** (requirements 5.4; `TimedSet`,
  `apps/mobile/src/features/workout/components/timed-set.tsx`): its time is stepped and never typed, and it is
  not done by «Готово». Once done, and while the timer of another exercise or set runs, it is a set as any other
  (`CurrentSet`). A second renders only its name and its time (`RunningTime`, beside it), which TalkBack reads
  when it is asked.
- **«Стоп», 0 and the switch past the plan end a set by the same rules** (`packages/shared/src/workout/timed-set.ts`),
  and the screen goes on as after «Готово» (`followEnd`, `apps/mobile/src/features/workout/hooks/follow-end.ts`).
  A set that is not recorded stays open. «Стоп» ends the set even when a number that is typed in it is refused.
- **One place waits for 0** (`useTimedSetZero`, `apps/mobile/src/features/workout/hooks/use-timed-set-zero.ts`),
  whichever screen is open. It asks the clock again as the app comes back to the foreground and as it is opened,
  and the set is written as done at 0 however late that is. A write that failed is said, and is tried again when
  the app is next in front. The turn passes to the next set though another exercise is open, as in the prototype.
- **The screen scrolls only when the open set changes, or moves as the sets are spread out or stacked,
  and is not wholly visible then**, and at once when the phone asks for less motion; a changed number, or
  the screen being opened, moves nothing.
- **Start values are written when the exercise enters the workout** (requirements 3.2; which source
  comes first is said there): from the program, «Прошлый раз», «Лучший раз» or the library, all read
  on the phone. A source without data is an inactive choice of the menu (requirements 5.5).
- **«Прошлый раз» stands over the spread sets**, in the units and by the step the card has now, under the
  day the workout stands in and not the moment it began (`LastTime`,
  `apps/mobile/src/features/workout/components/last-time.tsx`); a set that was not done is a dash in its
  place. A last time that cannot be read is reported and leaves the line out: the workout goes on.
- **One current timer**, persisted on the phone: a table of one row for a rest or for a set with a time
  (`packages/shared/src/model/current-timer.ts`), so the database refuses a second timer of either kind. It
  says which set, one of two times (when the rest ends, or when the time of the set begins), and whether it goes
  on by itself (`goesOn`, 27 Dec 2026): a rest after «Стоп» is stored as one after 0, and only the second leads to
  the next set (requirements 5.4). Everything else is counted, never stored (owner, 26 Dec 2026): a rest began with the «Готово» of its set,
  every «−15 с» and «+15 с» is in its end, and the exercise is the one of the set. A killed app
  resumes from it when reopened; it is not in the file (`backup-file.md`).
  - A rest that was ended before the next set is done waits in a row of its own, with the time it ended
    (`packages/shared/src/model/ended-rest.ts`): a set may run meanwhile. The rest recorded with a set is
    computed when the set is done, exact from that row (requirements 5.3). A clock set back since the rest
    began leaves it unrecorded: how long it was is not known.
  - What deletes the set takes the rest that follows it along, and the finish of the workout ends it.
    «Отменить» of the delete brings both back as if the rest had never stopped (owner, 26 Dec 2026), unless
    a set was done by then: a newer rest stays, and without one none runs. How each command treats it: `commands.md`, "The rest is
    begun and recorded by «Готово»".
- **While the timer of one exercise runs, another is only looked at; while a set runs, so are the others of its
  exercise** (requirements 5.2 «Пока идёт отдых», «Пока идёт таймер подхода»). One predicate for each says so to
  the screen and to the commands (`isCardLocked`, `isSetLocked`, `packages/shared/src/workout/current-timer.ts`).
  «К подходу» at another exercise opens the exercise at the set it was left at, as in the prototype. «Удалить»
  stays at the set that runs; the command refuses it, and the reason is what is said (`REFUSED_TEXT`,
  `apps/mobile/src/lib/store/toast-message.ts`).
- **The bar of the rest stands under the scrolled exercises, not over them** (`RestBar`,
  `apps/mobile/src/features/workout/components/rest-bar.tsx`), so it covers no control of theirs. A second
  renders only what it changes (`RunningRest`, beside it). TalkBack reads the time when it is asked and is
  not told of each second.
- **On Android the app's own native code plays the signals** of requirements 5.4, vibration and
  sound, with alarm usage (`apps/mobile/modules/timer-signal`; how each signal feels and sounds:
  `SignalPlayer.kt` there, after the prototype). They are never left to a notification channel, which the
  system mutes ("What the device showed", below). They ask for no audio focus, so the user's music goes on.
  The three short and the long one of a timed set are one pattern started before the set, not four alarms.
  iOS has none of it yet: there no signal comes, the example of the settings included, and nothing else
  changes. How the forgotten-workout question of 5.8 is delivered is settled in step 8.
- **The lock-screen card** (requirements 5.7) is the Android persistent notification first; the iOS
  Live Activity comes with iOS, after it is checked on a device. Its buttons and the notification's
  buttons call the same commands as the screen (CLAUDE.md, "Invariants"). The notification libraries
  checked draw no layout of our own, so the card is a small Expo module of this repository. A button
  that needs no unlock runs the command in a headless JS task; a button with the lock opens the app
  through an activity intent, and the system asks to unlock. A button of an old notification changes
  neither another workout nor restored data (step 18).
- **A forgotten workout is never finished by itself**: it pauses and waits for the user
  (requirements 5.8); nothing finishes a workout automatically.
- **Steppers are action-sized** (`TOUCH.actionDp`) like every button of the set editor
  (decision of the author): the touch zone is that size; the button is drawn as in the prototype.

## How the end of a rest is signalled

- **The foreground service starts the signal, and no alarm does** (`RestSignalService.kt`). It keeps the
  processor awake and counts the rest down itself. Android gives exact alarms only with a permission that is
  off by default, and the app never asks for it; the exact alarm that needs none lives in the process as the
  service does and waits in deep idle, so it would add nothing. Once the signal has played the service
  is gone and nothing keeps the processor awake.
- **Its type is `specialUse`.** The other types do not fit: `shortService` ends after about three minutes and
  may not sound in the background from Android 17; `health` asks for a permission to a sensor or to
  activity, `mediaPlayback` is for media the user plays, `systemExempted` needs the exact alarms.
  Google Play reviews this type: the reason is in the manifest of the module, and the Play Console asks for a
  description and a video before the first release there.
- **Android starts the service again after it killed the process**, with the rest it was told, and the signal
  comes on time if the service is back by then; Android decides when (measured below). What the user stops in
  the system's list of active apps is stopped with its signal until the app is opened.
- **Late is silent.** A signal that could come only more than `LATE_MS` after the end does not come. Neither
  does one for a rest that was over when the phone was first told of it: a start of the app, or an
  «Отменить» that brings it back. «−15 с» that ends a rest signals at once, as in the prototype.
- **One place tells the native code of the rest** (`useRestSignal`,
  `apps/mobile/src/features/workout/hooks/use-rest-signal.ts`), whichever screen is open. It follows the
  store, which has only what was written, so a gesture that rolled back changes no signal, and until the rows
  are read it says nothing. A failure of the native code fails no gesture; it is reported.
  What was told last wins at once: an end that comes due while a stop or another rest is on its way does not
  sound and leaves no line (`RestSignalService.kt`).
- **Until step 18 a quiet line stands among the notifications** (owner, 26 Dec 2026): the exercise with the time
  running down, and «Отдых окончен» after the end. It has no buttons and no sound, a tap opens the workout, and
  it goes with the rest. It is a makeshift that Android's service needs: neither the requirements nor the
  prototype have it, and the card of step 18 takes its place.
- **The notifications are asked for once, as the first rest begins.** Refused, only the line is missing.

## What the device showed

Step 4 of the earlier plan, 22 Dec 2026: a probe build (not merged) on the Android 16 emulator. An
emulator cannot show how the vibration feels, a manufacturer's battery saver or a processor that
really sleeps: those wait for the owner's phone (`docs/acceptance.md`, step 17v).

| Question                                                     | What was seen                                                                                                                                 |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Exact alarm, screen off, app swiped away                     | Fired at most about 0.2 s late; an inexact alarm was up to 15 s late                                                                          |
| Exact alarm and foreground service in forced deep idle       | Both fired within 10 ms                                                                                                                       |
| Exact alarms not allowed                                     | Scheduling throws; the foreground service still fired on time, after a swipe too                                                              |
| Vibration through a notification channel                     | Unreliable: the system muted most of the signals; the cause was not found                                                                     |
| Vibration and sound played by the app, app killed            | Three short and a long one played to the end                                                                                                  |
| Sound while music plays                                      | The music went on. The music player was the probe's own; a real music app was not tried                                                       |
| «−15 с», «+15 с», «Начать подход» without unlock, app killed | The headless JS task ran and wrote to SQLite in under 0.1 s                                                                                   |
| «Готово»                                                     | Asked for the PIN, then recorded the set; with the PIN cancelled nothing was recorded                                                         |
| A JS service started from the background without a tap       | Refused by Android                                                                                                                            |
| The look of the card                                         | Our layout works inside the system's frame. The card arrives collapsed; what the collapsed row shows is requirements 5.7 (owner, 22 Dec 2026) |

Step 6a, 27 Dec 2026: release builds of the app on the same emulator, without a permission for exact
alarms and with no alarm of the app in `dumpsys alarm`. "Late" is from the end of the rest to the service noticing it; the
vibration or the sound began within 20 ms after that.

| Question                                               | What was seen                                                                                                                                   |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Screen off, notifications refused                      | 27 ms late                                                                                                                                      |
| Screen off, app swiped away                            | 8 ms late                                                                                                                                       |
| Process killed (`am crash`), screen off                | Android started the service again after 9.5 s; 22 ms late                                                                                       |
| Forced deep idle, screen off                           | 19 ms late; the wake lock of the service was not disabled                                                                                       |
| Sound while a test tone played as music                | The tone lost no frame, and the app took no audio focus. A real music app was not tried                                                         |
| Sound, ringer silent, process killed, screen off       | Started 23 ms late                                                                                                                              |
| «−15 с», «+15 с», «Начать подход»                      | The end moved each time; «−15 с» past the end signalled once; after «Начать подход» no service, no line and no signal                           |
| «Начать подход» within 250 ms around the end, 24 times | No line, no service and no wake lock left. With the main thread held up on purpose, 4 of 4 were left clean; before the fix 4 of 4 left the line |
| Stopped as in the system's list of active apps         | No signal and no line until the app was opened again; then the rest went on and signalled                                                       |
| Tap on the line, the app killed                        | The app opened at the workout, with no signal for the rest that was over                                                                        |
