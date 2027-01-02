# Decisions — workout

What the workout, its timers, the lock screen and a forgotten workout do: requirements 3.2 and 5. The rules below are what the implementation adds.

- **Every data gesture is one command, or one gesture group** with one toast and one "Undo"
  (`.claude/rules/state-model.md`). Expanding a set, collapsing the stack and open sheets are
  screen state, never commands.
- **The other workout chosen on «Сегодня» lives in memory** (requirements 5.1; owner, 31 Dec 2026; `useShownDay`,
  `apps/mobile/src/features/today/hooks/use-shown-day.ts`): it is no command and changes nothing of the program. The
  start of a workout, another active program, another day and a new start of the app forget it, and so does the end of
  that workout in the program. The card draws every workout of the program at once, each over the same place
  (`SteadyPlace`, `apps/mobile/src/components/ui/steady-place.tsx`), so its height is that of the highest one and a tap
  in the strip moves nothing. The days for the line of the last time are one read for all of them; one that fails is
  reported and leaves the line out.
- **The open exercise and set are not stored.** The user opens an exercise, and «Готово» opens the
  one whose turn comes next (requirements 5.2); it lives in memory for as long as the app does. After
  a start of the app the workout opens at the turn after the set done last (`turnNow` and `nextTurn`
  in `packages/shared/src/workout/turns.ts` say whose turn it is, for both). Which set of an exercise
  that is, and so at which one its card opens, one function says for all of them (`openingSet`, the
  same file): the exercise of the working set done last goes on after that set, then with one passed by; any
  other begins at its first set not done. A warm-up to do goes before all of them. With every set done the exercise done last stays open,
  after a start too (`openingCard`, the same file). While a set runs, the app opens at that set, wherever the
  turn is (`selectOpenCardId`, `selectOpenSetId`, `apps/mobile/src/features/workout/lib/read-workout.ts`).
- **What each exercise shows is remembered with it**, in the same memory
  (`apps/mobile/src/features/workout/hooks/workout-ui-store.ts`): the set it stands at, whether its stack
  is spread out, and whether «Шаг веса» shows its choices. An exercise that is left keeps its set, though
  a set done elsewhere would have it open at another one; the turn that comes to an exercise opens the set
  of the turn. «Готово» leaves the set it was for. With every set done and none opened there is nothing to
  stack them under, so they are shown spread. All of it goes when the workout is finished or cancelled, and
  comes back with the «Отменить» of either (`useWorkoutEnd`,
  `apps/mobile/src/features/workout/hooks/use-workout-end.ts`).
- **A workout that ends takes its screen along** (`LeaveScreen`,
  `apps/mobile/src/components/ui/leave-screen.tsx`): the screen leaves to «Сегодня» once no
  workout runs, and no gesture leads there by itself. «Завершить тренировку» and «Отменить тренировку»
  take the number that is being typed first, as every control does. The sheet of the first counts the sets as
  they are, for one may end by its timer under it (requirements 5.5). The «Отменить» of either end opens the workout again.
- **A done set that is open is only corrected.** Each change of it is written at once, as of any other;
  «Сохранить» takes the number still being typed and says so. The set to go on with (`readSetToDo`,
  `apps/mobile/src/features/workout/lib/read-workout.ts`) stays the one whose turn it is: «Свернуть» and
  «+ Подход» open that one. With every set done «Свернуть» leaves the done one on top, and «+ Подход»
  opens the new one among the spread sets.
- **«+ Подход» is under the open set while there is no stack** (requirements 5.2 «Подход у упражнения один»), and in the
  stack from the second set on: one component for both (`AddSets`,
  `apps/mobile/src/features/workout/components/add-sets.tsx`). The set it adds comes into a folded stack, so the open
  set stays under the finger.
- **«+ Разминка» stands beside it while it is offered** (requirements «5.2а»; `warmUpOffer`), under it when a large font or a
  long word leaves the two no room side by side (`AddButtons`, `apps/mobile/src/components/ui/add-buttons.tsx`). As «Готово»,
  it counts the weight that is still being typed. What it adds opens in a stack or among the spread sets, as they were.
- **What a set is called is of its kind** (requirements «5.2а»): its number and how many there are come from `setPlaceOf`
  (`packages/shared/src/workout/set-kinds.ts`), its words from `setTitleMessage`, `setOfCountMessage` and `setSavedMessage`
  (`packages/shared/src/i18n/workout-messages.ts`). The letter in place of a number is of the language of the app, and
  TalkBack says the word and never the letter. A name of a set that runs is always of a working one: no warm-up has a time.
- **The sides apart are two fields of the open set, never a screen of their own** (requirements «5.2б»): what a set
  records names its rows and columns (`setFieldLooks`, `apps/mobile/src/features/exercise/lib/set-fields.ts`), and a
  plan has its own list, always with one number (`plannedFieldLooks`, the same file).
  - **The kind is of each set and not of its card** (`useLooksOf`, `apps/mobile/src/features/exercise/hooks/use-looks-of.ts`,
    which asks `cardOfSet`: `data-model.md`, "A done set keeps the kind it was recorded in"). A done set is opened, checked
    and saved in the rows it was recorded with, and it is the stored set that says which those are, so a field that is
    emptied or typed in changes no row.
  - The spread list has «лев · прав» only when every set of it is by the sides (`columnsOf`, in `set-fields.ts`). Otherwise
    such a set has both numbers in the one column, «5/5» too, and TalkBack says each side by its name.
  - Every line that writes a set asks one function (`setText`, `apps/mobile/src/features/exercise/lib/set-text.ts`), which
    takes the repetitions as the set itself has them and not as its card has them now. So a past time is written as it was
    done, also after the switch. TalkBack says the two sides by their names in place of the stroke (`useSidesSaid`).
  - «Стороны» in «⋯» waits for no timer. «Отдельно» loses nothing, so its message has no «Отменить»; a tap on the one that is
    chosen already only closes the sheet.
- **A set that is deleted leaves its place to the next one,** and the last one to the one before it, done
  or not (`placeAfterRemoved`, `packages/shared/src/exercise/set-editor.ts`, for the form of an exercise
  too). When it was the last one to do, the exercise is done and shown spread, as after «Готово». Its
  «Отменить» opens it again in its exercise, and leaves the exercise that is open by then.
- **What is done in the open exercise keeps it open** (`useCardGesture`,
  `apps/mobile/src/features/workout/hooks/use-card-gesture.ts`), though the turn goes to another one: only
  «Готово» and the user open another.
- **An «Отменить» takes the number that is being typed first**, as every control does, since it may take
  its page away (`apps/mobile/src/components/shown-toast.tsx`). A refused text returns to the number before
  it and its reason is shown; the «Отменить» is done all the same.
- **The running time is counted, never stored.** It is the phone's clock minus the start of the
  workout and minus its pauses (`data-model.md`, "Entities"). One hook moves it and the rest (`useNow`,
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
  that comes in its place, nor the other way round; nor one on «Перейти к этому упражнению» for the «Готово» that
  comes there.
- **A set of an exercise with a time has a card of its own until it is done** (requirements 5.4; `TimedSet`,
  `apps/mobile/src/features/workout/components/timed-set.tsx`): its time is stepped and never typed, and it is
  not done by «Готово». Once done, and while the timer of another exercise or set runs, it is a set as any other
  (`CurrentSet`). A second renders only its name and its time (`RunningTime`, beside it), which TalkBack reads
  when it is asked.
- **«Стоп», 0 and the switch past the plan end a set by the same rules** (`packages/shared/src/workout/timed-set.ts`),
  and the screen goes on as after «Готово» (`followEnd`, `apps/mobile/src/features/workout/hooks/follow-end.ts`).
  A set that is not recorded stays open. «Стоп» ends the set even when a number that is typed in it is refused.
- **«По таймеру» goes on by itself one step at a time** (requirements 5.4; what follows what:
  `packages/shared/src/workout/timer-chain.ts`). One place waits for the 0 of the timer that runs and writes
  what follows it (`useTimerZero`, `apps/mobile/src/features/workout/hooks/use-timer-zero.ts`), whichever screen
  is open. Each write brings the next 0, so an app opened after an hour goes through the same steps as one that
  was in front, and records the same times. A write that failed is said, and is tried again when the app is next
  in front. The set that begins opens though another exercise is open.
- **Only a 0 that nobody saw is asked about.** One that passed while the app was not in front counts
  when its signal came, which the phone's own code says (below). It came: the set is recorded as of 0.
  It did not: the set that ran is still to be done (`DropTimedSet`), and a rest whose next set did not
  start is an ordinary one that is over. While it may still come, the timer stays at 0:00 and nothing
  is written. The answer is never copied into a row, and without one no set is made up. A set in
  «До остановки» asks nothing: only «Стоп» ends it.
- **The screen scrolls only when the open set changes, or moves as the sets are spread out or stacked,
  and is not wholly visible then**, and at once when the phone asks for less motion; a changed number, or
  the screen being opened, moves nothing. While an exercise is dragged only the drag scrolls: a set that
  opens meanwhile is shown once the finger is up. In a past workout it scrolls for the same reason and in the same way
  (`useReveal`; owner, 2 Jan 2027).
- **What a list of exercises is does not know whose it is**: a workout of a program shows the same list as the running
  one (requirements 6.2). The feed with its drag, the frame of a superset, the sheets that add an exercise and join one
  to a superset, the lines of «⋯» and how an exercise enters are in `apps/mobile/src/features/exercise-list`, which reads
  no row of a workout. The running workout and the workout of a program give it their blocks, what they draw of one, and
  their commands. The workout and the program import nothing of each other.
- **A workout of a program shows what one begun from it would start with** (requirements 3.2, 6.2): the
  exercise as the program has it (`data-model.md`, "Programs store differences only") with its own sets or those the
  library has now, never the best or the last time (`programSets`, `packages/shared/src/program/planned-sets.ts`). Its
  rows, the rounds of its supersets and «Начать эту тренировку» ask that one function.
- **A workout of a program is a screen in the tab «Программа»**, and the forms it opens stand over the tabs. Only another
  tab brings «Программа» back to the active program and closes the workout (`popToTopOnBlur`,
  `apps/mobile/app/(tabs)/_layout.tsx`). Each sheet over it keeps the id of the exercise or the workout it was opened
  for (`useListSheets`), and once the workout is gone the screen leaves by itself (`LeaveScreen`).
- **A past workout is a screen in the tab «Прогресс»**, over «История» (requirements 7.1;
  `apps/mobile/src/features/history`), and another tab closes it the same way. «Удалить тренировку» only sends its command:
  the screen leaves because there is no such workout then, and shows the deleted one as it was until it has left, so nothing
  blinks (`usePastWorkout`). The sheet of a day with several workouts stays open under the one
  chosen from it, so that «Назад» and a delete lead back to it, and shows what the day has by then; a day with nothing left
  is forgotten, and an «Отменить» does not open it (`useDaySheet`). What an «Отменить» brings back stands in «История», and
  no screen opens for it. One that runs again, by «Продолжить тренировку» or by «Отменить» of its finish, is no past workout any
  more. It opens over «Сегодня», where ‹ leads, and not over the tab it was brought back from (`goToRestored`): that tab is
  left, and with it go the screen of the past workout and the sheet of its day. So that screen does not leave by itself then, for
  its way back would close the running workout too (`useLeavePast`). Neither
  «Продолжить тренировку» nor «Повторить тренировку» is there when it cannot be used (`usePastOffers`).
- **A past exercise is shown from its card, with the name and the sign it has now** (requirements 3.2): its sets are written
  by the one writer of a set (`useSetInLine`, `apps/mobile/src/features/exercise`) in the type and the units of the card,
  and what the exercise has otherwise now is only named beside them (`usePastExercise`).
  - **A tap opens it in place, in the one editor of sets** (requirements 7.1; `OpenPastExercise`, `usePastGestures`). Only
    its done sets stand there, so none is marked as done, as a row of the workout is; what was not done and the units are
    said in the closed line alone. What is open is remembered by the screen and by nothing else.
  - The screen of a deleted workout that is still drawn takes no gesture, for a refused command would put its own message in
    the place of «Отменить».
- **The exercises are put in another order by ⠿** (requirements 5.2; `useOrderCards`,
  `apps/mobile/src/features/workout/hooks/use-order-cards.ts`; the command: `commands.md`, "A new order is one
  command per completed drag"; the drag itself: `platform.md`, "One drag, two ways to lay the elements out").
  What is open, its page, the rest, the set that runs, «По таймеру» and the notification belong to an exercise
  or a set by id and never to a place, so they stay with it; an exercise that was open only because the turn was
  in it stays open. The turn goes on in the new order. A number being typed is taken first. There is no other
  way to change the order, as for the groups.
  - One drag opens what it moved: to the first place, while no set of the workout is done and none runs
    (`selectIsToBegin`, `apps/mobile/src/features/workout/lib/read-workout.ts`), since the workout begins with it. So the
    list says what was dragged beside the new order, which alone does not tell it from a neighbour that gave way.
- **The rules of a superset are those of an exercise** (requirements 5.6). The turn, the round, the rest, the
  lock and the reminder of an exercise that is begun are asked of a block (`commands.md`, "The exercises of a
  workout move as blocks"), and one that stands alone is a block of one. So the turn, the round, the lock and
  the reminder have one rule each, which does not ask whether there is a superset. What a superset has of its
  own does ask: that nothing goes on by itself in one (`waitsForStart`), where a closed one opens
  (`readTurnToOpen`), and how its card looks.
  - After «Готово» the turn goes to the next exercise of the block that has a set to do, and round again
    (`nextTurn`). The rest begins when none after it in the round has one (`isRoundOver`).
  - The bar of the rest, «К отдыху», «Перейти к этому упражнению», «К подходу» and «Открыть» lead to the exercise of
    the superset whose turn it is, and to a set that runs. While a set of one exercise runs, the others of its
    superset may be prepared, and «Готово» or «Старт» waits for the timer (`isSetHeldUp`,
    `packages/shared/src/workout/current-timer.ts`).
  - Its warm-ups are no part of the rounds (requirements «5.2а»): all of the first exercise, all of the second, then the
    rounds go on after the working set done last in it. After a warm-up the rest is that of its own exercise
    (`isRestAfterWarmUp`), and none on the way to the warm-up of an exercise after it.
  - A superset that was just made opens at the first of its exercises with a set to do (`firstTurnInBlock`), and
    goes on there after another exercise was looked at or the app was started again. Nothing is stored for it: a
    rest that followed the working set done last in the block, whether it runs, waits or is recorded, says that a
    round is over (`turnCardsOf`, `packages/shared/src/workout/turns.ts`), and then the turn is the first exercise's;
    a rest after a warm-up says nothing of a round.
    Without that rest (the timer off, a planned rest of 0:00, the set deleted, the rest ended by «Продолжить» of a
    forgotten workout) a set done before the superset was made is taken for one of its round, so opened again it
    goes on with the exercise after that one. When an exercise joined to it brings a warm-up, that is so every time,
    not only once it is opened again: the superset opens at the warm-up, and after it goes on with that exercise's
    first working set.
  - An exercise that is spread beside the open one is looked at and its sets are chosen in it; a tap on one opens
    the exercise at that set.
- **An exercise dragged onto another is joined with it** (requirements 5.6; the drag: `platform.md`, "A list
  where one element may be dropped onto another"). What is around the target stands over the lifted exercise,
  which would hide it. A superset is lifted by the ⠿ of its head and only changes its place.
- **The dots of an open exercise stand under its name** (requirements 5.2; owner, 27 Dec 2026), as wide as the
  name: with them beside it a name was broken inside a word. A closed exercise has them beside it.
  - Each is in the place of its set and lime when that one is done; a set by the sides is a diamond (`SetDot`,
    `apps/mobile/src/features/workout/components/set-dot.tsx`; owner, 31 Dec 2026).
  - In the open card each is a button with the name of its set (`OpenSetDots`, beside it), and a tap does what one on the
    row of that set does. In a closed row they are none: the row is one button. The touch zone goes up over the name,
    which takes no tap, and shares each gap with its neighbour, the dots of the next line, ⠿ and the edges of the stack
    (`dotRoom`, `apps/mobile/src/features/workout/lib/dot-room.ts`), so it is narrower than the least one.
- **The foot of the open card is one line: «Расч. максимум» with ⓘ, and the arrow ▾** (requirements 5.2; owner, 31 Dec 2026).
  The numbers of the other sets are not in it: they are in the list the sets spread to (`StackFoot`, `MaximumLine`,
  `apps/mobile/src/features/workout/components/`). The edges of the stack and ▾ spread the sets; the rest of the line takes no tap.
  - The line of the maximum follows the sets by itself, so a stronger set, an edit, a deletion and its «Отменить» draw it at once
    and not the card. The history is read for it once until it changes, with the other times (`readStrongest`,
    `apps/mobile/src/lib/store/history-reader.ts`); when it cannot be read, that is reported once and the line is left out, also
    after a set of today: a maximum «за всё время» of today alone would be wrong.
  - «Как считается» is told the set, its day and the numbers and reads nothing (`MaximumSheet`), so the statistics show the same sheet.
- **A message stands above the bar of the rest** (requirements 1; owner, 27 Dec 2026). A screen puts such a bar
  into `ToastFloor` (`apps/mobile/src/components/toast-floor.tsx`), which measures it, and the host of the
  messages asks only how high it is. So a message moves when the bar comes, grows with the font or goes, and a
  screen that covers the workout has it in the usual place. A sheet is a window over the screens, so one that stays
  open after a gesture draws the message itself (`SheetToast`, `apps/mobile/src/components/sheet-toast.tsx`); every
  other sheet closes first.
- **A timer that comes to 0 during a drag is recorded as always.** The drag goes on, unless it is of the very
  exercise that closes or opens then: its ⠿ is another one from then on, and the drag ends with the order as it
  was.
- **Start values are written when the exercise enters the workout** (requirements 3.2; which source
  comes first is said there): from the program, «Прошлый раз», «Лучший раз» or the library, all read
  on the phone. A source without data is an inactive choice of the menu (requirements 5.5).
- **The menu «⋯» of the open exercise reads both times when it opens** (requirements 5.5; `NumberChoice`,
  `apps/mobile/src/features/workout/components/number-choice.tsx`), through the cache the entry of the exercise
  filled. A choice is inactive with its reason under its name, or, while a timer stands in its way, with the
  reason under the list. An inactive one keeps what it says at full contrast, only its name and its mark are
  faint. An exercise of the program takes from each choice as many sets as the program has now, and its sheet offers
  all three; which times are its own: `data-model.md`, "Statistics". «Как в программе» reads the program as it is now,
  since the plan of a set is not stored. One that was added by hand has the times of any workout, and «Как в программе»
  is inactive.
- **After «Убрать из тренировки» the exercise whose turn it is opens**, the one that came instead after
  «Заменить упражнение», and the one that is back after either «Отменить».
- **«Изменить в библиотеке» is the form of the library opened over the workout** (`StoredExercise` with
  `returnTo`, `apps/mobile/src/features/exercise/components/stored-exercise.tsx`). «Сохранить» and leaving it
  return to the workout, which shows the new name at once. What would take the exercise away from under the
  workout is not in it: «Убрать в архив» and «Удалить».
- **«Прошлый раз» stands over the spread sets**, in the units and by the step the card has now, under the
  day the workout stands in and not the moment it began (`LastTime`,
  `apps/mobile/src/features/workout/components/last-time.tsx`); a set that was not done is a dash in its
  place. A last time that cannot be read is reported and leaves the line out: the workout goes on.
  - Only the day is in the line; the sets are a hint by a tap (requirements 5.2; owner, 31 Dec 2026): `TapHint`,
    `apps/mobile/src/components/ui/tap-hint.tsx`. The frame lies over the rows and moves none. The host around all
    screens (`TapHintHost`) sees every touch as it begins, closes the hint and takes nothing from the touch, so «+» under a
    hint is one tap and not two. A touch on the frame closes it as well.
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
    a set was done by then: a newer rest stays, and without one none runs. «Отменить» of the finish brings the rest
    back too, as if never interrupted (requirements 5.5). How each command treats it: `commands.md`, "The rest is
    begun and recorded by the set that is done" and "A workout ends in one of two ways".
- **While the timer of one exercise runs, another is only looked at; while a set runs, so are the others of its
  exercise** (requirements 5.2 «Пока идёт отдых», «Пока идёт таймер подхода»). One predicate for each says so to
  the screen and to the commands (`isCardLocked`, `isSetLocked`, `packages/shared/src/workout/current-timer.ts`).
  «К подходу» at another exercise opens the exercise at the set it was left at, as in the prototype. A set has to be
  stopped where it runs; a rest is left from the exercise that waits (owner, 30 Dec 2026).
  «Перейти к этому упражнению» ends it as «Начать подход» does, but in either mode of the timer nothing begins after
  it, and opens this exercise at a set to do (`openToDo`,
  `apps/mobile/src/features/workout/hooks/open-other-card.ts`). When another gesture had ended the rest by the tap, or
  it had led to its next set, it is refused and opens nothing; a rest past its 0 that still waits is ended as any
  other. «Удалить» stays at the set that runs; the command refuses it, and the reason is what is said
  (`REFUSED_TEXT`, `apps/mobile/src/lib/store/toast-message.ts`).
- **The bar of the rest stands under the scrolled exercises, not over them** (`RestBar`,
  `apps/mobile/src/features/workout/components/rest-bar.tsx`), so it covers no control of theirs. A
  second renders only what it changes (`RunningRest`, beside it). It says «Следующий подход через»
  exactly when the next set would begin by itself, and never that such a rest is over: until its end is
  written it stays at 0:00. TalkBack reads the time when it is asked and is not told of each second.
- **On Android the app's own native code plays the signals** of requirements 5.4, vibration and
  sound, with alarm usage (`apps/mobile/modules/timer-signal`; how each signal feels and sounds:
  `SignalPlayer.kt` there, after the prototype). They are never left to a notification channel, which the
  system mutes ("What the device showed", below). They ask for no audio focus, so the user's music goes on.
  iOS has none of it yet: there no signal comes, the example of the settings included, and nothing else
  changes.
- **The lock-screen card** (requirements 5.7) is the Android persistent notification first; the iOS
  Live Activity comes with iOS, after it is checked on a device. Its buttons and the notification's
  buttons call the same commands as the screen (CLAUDE.md, "Invariants"). The notification libraries
  checked draw no layout of our own, so the card is a small Expo module of this repository. A button
  that needs no unlock runs the command in a headless JS task; a button with the lock opens the app
  through an activity intent, and the system asks to unlock. A button of an old notification changes
  neither another workout nor restored data (step 18).
- **A forgotten workout is never finished by itself**: it pauses and waits for the user
  (requirements 5.8); nothing finishes a workout automatically.
  - **Nothing runs to pause it and nothing is written.** One function answers from the last action, what runs and
    the clock (`activityOf`, `packages/shared/src/workout/activity.ts`): whether the workout goes on, is asked
    about or is paused, when each comes, and where the time stands. The screens, the commands and the notification
    ("How a forgotten workout is asked about", below) ask it, so a killed app and one in front agree.
  - A rest counts as activity to its end by the plan, and a set in «До остановки» to the end of its planned time;
    the time stands at the last action in the first case and at that end in the second. What ends by itself is
    never paused: once its 0 is written, that 0 is the last action. `afterChain` (the same file) says ahead where
    «По таймеру» will come to when nobody does anything.
  - «Продолжить» is one gesture on both cards of «Сегодня» (`useContinueWorkout`,
    `apps/mobile/src/features/workout/hooks/use-continue-workout.ts`): on the running one it answers the question while
    it stands, and only opens the workout otherwise. What it does to the rest: `commands.md`, "The last action is
    written in one place".
  - «Продолжить» with such a set running adds no pause, and «Завершить» records the set as planned (`recordedIfLeft`,
    `packages/shared/src/workout/activity.ts`). The sheet says so, and its count has that set.
  - A screen waits for the pause with one timer, only while the app is in front (`usePausedSince`,
    `apps/mobile/src/features/workout/hooks/use-paused-since.ts`). «Сегодня» shows the card in place of the
    running one. The screen of the workout leaves to it, as from a workout that ended, also when it is opened by
    its address or by «Отменить» of the cancel or of the finish.
  - The time on the card is in the zone and by the clock of the phone (12 or 24 hours) and follows both
    (`useWallTime`, `apps/mobile/src/lib/i18n/use-wall-time.ts`). The day beside it, when it is not today, is
    counted between two days of the phone's calendar (`daysBetween`, `packages/shared/src/workout/local-day.ts`) and
    read again when the app returns: nothing waits for midnight.
- **Steppers are action-sized** (`TOUCH.actionDp`) like every button of the set editor
  (decision of the author): the touch zone is that size; the button is drawn as in the prototype.

## How the signals of a timer are played

- **The phone is told at once of all that will come by itself**: every signal with its moment, and what
  the line says from when, to the end of the exercise (`timerPlan`,
  `packages/shared/src/workout/timer-signals.ts`). It walks the steps that the commands write, so there
  is one description of the chain. The native code knows no set, no rest and no mode: only moments and
  three names. The longest exercise is a list of a few hundred.
- **The foreground service starts the signals, and no alarm does** (`TimerSignalService.kt`). It keeps the
  processor awake and counts the time down itself. Android gives exact alarms only with a permission that is
  off by default, and the app never asks for it; the exact alarm that needs none lives in the process as the
  service does and waits in deep idle, so it would add nothing. Once the last signal has played the service
  is gone and nothing keeps the processor awake.
- **Its type is `specialUse`.** The other types do not fit: `shortService` ends after about three minutes and
  may not sound in the background from Android 17; `health` asks for a permission to a sensor or to
  activity, `mediaPlayback` is for media the user plays, `systemExempted` needs the exact alarms.
  Google Play reviews this type: the reason is in the manifest of the module, and the Play Console asks for a
  description and a video before the first release there.
- **The service keeps the list in a file of its own** (`TimerStore.kt`, over `KeptFile` of `modules/native-shared`) and is `START_STICKY`: Android
  starts it again about a second after it killed the process, and it goes on from the file. Android
  also offers to hand back what a service was started with, and then waits twice as long as the oldest
  of those starts is old (`ActiveServices.scheduleServiceRestartLocked` in its source; measured below):
  the app killed at 1:40 of a rest of 3:00 would be back at 5:00. A file that is cut, or whose classes are not those
  of the build that reads it (`KeptFile.kt`), is reported and thrown away, and no signal comes of it. The file and the
  next one are not the user's data and not in a backup. What the user stops in the system's list of active apps stays
  stopped, with its signals, until the app is opened.
- **It remembers the last moment it signalled**, but for the short ones: the time that signal was told for, not
  the one it came at, so the app compares it with the times of its rows exactly. A signal that did not begin to
  play is not remembered. A clock set back forgets it.
- **Late is silent.** A signal that could come only more than `LATE_MS` after its moment does not come,
  and neither does any after it: the chain broke off there. A short one has half a second. Of several that are due at once the newest
  is played. The app never has a signal played that passed before the phone was told of the timer:
  after a start of the app, or an «Отменить» that brings it back. «−15 с» that ends a rest signals at
  once, as in the prototype.
- **One place tells the native code of a timer that runs** (`useTimerSignals`,
  `apps/mobile/src/features/workout/hooks/use-timer-signals.ts`), whichever screen is open. It follows the
  store, which has only what was written, so a gesture that rolled back changes no signal. Until the rows
  are read, and while a 0 waits to be written, it says nothing, so a start of the app puts no old list over
  the one that plays. That none runs is said by one function (`stopWithoutTimer`, beside it), which «Продолжить» of the
  notification calls too: it ends a rest with no screen that would say so. A failure of the native code fails no gesture;
  it is reported.
- **The app and the service meet at each 0.** The app may write it and tell the next list before the
  service has played its signal. So the new list still has the signal that has just come
  (`signalsToTell`, `apps/mobile/src/features/workout/lib/signals-to-tell.ts`), the service leaves out
  what came already, and a new list never cuts what sounds. What was told last wins at once: after
  «Стоп», «Начать подход» of an ordinary rest or «Перейти к этому упражнению» of any rest nothing comes and no
  line is left.
- **Until step 18 a quiet line stands among the notifications** (owner, 26 Dec 2026): what the screen
  says, with the time, and «Отдых окончен» after the end of a rest. It has no buttons and no sound, a
  tap opens the workout, and it goes with the timer. It is a makeshift that Android's service needs:
  neither the requirements nor the prototype have it, and the card of step 18 takes its place.
- **The notifications are asked for once, as the first timer begins**, or with the rest timer off at the first
  «Готово», since the question of a forgotten workout needs them too. Refused, the line is missing and that
  question does not come; the card «На паузе» of «Сегодня» is then all there is.

## How a forgotten workout is asked about

The question of requirements 5.8 and the pause in its stead are one Android notification of the app's own native code
(`apps/mobile/modules/workout-question`). iOS has none of it yet.

- **The phone is told ahead, and the app need not run when the moment comes.** After every change of what is stored
  one place (`tellQuestion`, `apps/mobile/src/features/workout/hooks/tell-question.ts`) says what becomes of the workout
  if nobody touches it again: two moments, each with a title, the line under it (the pause has none) and a link, and the
  two buttons. The moments are those of `activityOf` at the end of all that goes on by itself (`forgottenOf`,
  `packages/shared/src/workout/forgotten.ts`); the native code knows no workout, no set and no rule. A
  gesture does not wait for it: the phone is told a second later, once for several gestures, and at once when the app
  goes to the background.
- **The alarm is inexact and allowed in idle** (`setAndAllowWhileIdle`). No permission is asked for, and nothing runs in
  the 30 minutes. Android holds such an alarm back by up to three quarters of the time that was left when it was set,
  and in idle by all of that (measured below): asked for once, the question could come after 52 minutes, when the pause
  has taken its place. So the phone is woken a few times on the way, each time at the latest at the moment itself
  (`wakeAtNext`, `WorkoutQuestions.kt`), and the last step is short. This was proven on Android 16 only. In deep idle
  Android also limits how often such an alarm comes: on Android 8–11 to about one in 9 minutes, so there the question may
  be lost and only the pause come. Late is harmless otherwise: the pause is counted from the rows, never from the
  notification. When both moments have passed, only the pause is shown.
- **What was told is in a file**, as the timer's is, together with the moment of the notice shown last. From it the
  alarm is set again, without the app, after a restart of the phone, an update of the app and a change of the clock
  or of the zone (`QuestionReceiver.kt`). After a restart that begins with a lock, Android tells the app only once the
  phone is unlocked. After a force stop in the settings of the phone nothing comes until the app is opened. The next
  build reads the file of the one before it: the classes in it keep their names and numbers (`KeptFile.kt`).
- **It rings once.** Its channel is its own, of the default importance. The pause that takes the place of a question
  which was shown comes without a sound, and so does one that the app itself shows when it is opened. A notification
  the user swiped away does not come back by itself, though the pause still comes after the question. After a restart of
  the phone or an update of the app it does, without a sound: Android has taken all of them away by then, and does not say
  which the user had.
- **It names what it is about**: the workout and the last action (`AskedAbout`, the same shared file). A button answers
  only while that workout runs, nothing was done in it since, and it is asked about or paused (`isStillAsked`).
  Otherwise it changes nothing, and the notification goes, or says what is so now.
- **«Продолжить» runs without a screen**: a headless task (`answerQuestion`,
  `apps/mobile/src/features/workout/hooks/answer-question.ts`) over the runtime that the screens use too, so the store and
  the screens follow when the app is open. What «По таймеру» did without the app is written first. The task is
  registered in the entry of the bundle (`apps/mobile/index.ts`), since without a screen the layout of the app is never
  loaded. When the database does not open, the notification stays, to be tapped again.
- **The other button is a link** to «Сегодня» with what was asked and which end was offered (`APP_ROUTES.endForgotten`), and
  the system asks to unlock. One predicate says ahead which end that is, and at the tap whether there is something to finish
  (`canFinishLeft`, `packages/shared/src/workout/forgotten.ts`).
  The screen waits for the rows and for the 0s that passed, takes the answer once (`useAnsweredEnd`,
  `apps/mobile/src/features/workout/hooks/use-answered-end.ts`). «Отменить тренировку»
  cancels at once; «Завершить» opens the sheet and never cancels: a set that was counted ahead may not be done after all,
  when its signal never came, and then only «Сегодня» opens.
- **A link of a notification is followed once, by a killed app too** (`LinksPackage.kt`, `modules/native-shared`). Without
  it the tap was lost, or an earlier answer was given again, when Android made the activity of a killed app anew: Expo
  drops a link that comes before the app is loaded, and Android keeps the one the activity was first opened by, for the
  list of the recent apps too. The old one is dropped from Android 10 on; before that it may be followed again.
- **«Отменить» of a finish, or of a cancel in a pause**, gives the workout back with its last action, so the phone is told
  of the same question again. That of a cancel made while the question stood is an action as any other
  (`applyRestoreWorkout`): the question comes 30 minutes after it.
- **The lock screen shows it whole**, for «Продолжить» to be there. It says a time, and what a workout from a program is
  called, as requirements 5.8 write it. The name is no secret of that screen: the live card of requirements 5.7 is to
  show it there with the exercise and its numbers.
- **What a workout is called one hook says** (`useWorkoutName`,
  `apps/mobile/src/lib/i18n/use-workout-name.ts`): its own name (`data-model.md`, "A workout is a row", «What it is called
  and what it was started from»), and without one «Тренировка». The notifications have a text of their
  own for each (`stillOnMessage`, `isPausedMessage`).
- **Its texts are made when it is told.** The clock and the zone they were made for stay in them until the app is
  opened again, and the pause names no day.
- **A failure of the native code** goes the way of the signals' (`SignalFailures`, `modules/native-shared`): to the app
  while it runs, and to the phone's log always. `modules/native-shared` has all that the two modules share: that, the
  kept file, the list of the notifications with their channels (`NotificationPlace.kt`), the sign and the opening of a
  link.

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

The rest of 3:00 of 6a, killed at a real length, was not measured then. With the service handed back by Android
it would have signalled minutes late ("How the signals of a timer are played").

Step 6b, 27 Dec 2026: release builds on the same emulator; in the first row the vibrator's own log also had
each signal once. The chain is 3 × 0:20 with a rest of 0:15, 15 signals, at 2, 3, 4, 5, 25, 37, 38, 39, 40, 60, 72,
73, 74, 75 and 95 s after «Старт»; every moment was exactly that.

| Question                                                                | What was seen                                                                                                                    |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| The chain with the app in front                                         | 0–4 ms late; the line and the bar changed with each step                                                                         |
| App swiped away, screen off, process killed at 0:26                     | Back after about 1 s; all 15 signals once, 0–16 ms late; opened afterwards, the three sets were done and nothing signalled again |
| Notifications refused, sound chosen, swiped away, screen off            | 0–14 ms late, no line                                                                                                            |
| Phone restarted in the first rest, opened after its end                 | No signal; set 1 done, the rest over, set 2 waited for «Старт»                                                                   |
| Phone restarted in a set of 2:00, opened before its end                 | The set went on, its end signalled 64 ms late, and the chain ran to its last set                                                 |
| Rest of 3:00, process killed at about 1:35, swiped away, screen off     | Back after 2.6 s; the end 17 ms late                                                                                             |
| Stopped as in the system's list in a set, opened 4 s after its 0        | 0:00 until 10 s had passed, then the set was to be done; no signal                                                               |
| «Начать подход» within about 0.2 s around the 0 of a rest, 26 times     | One start each time and no signal twice; none left out                                                                           |
| 50 sets of 0:05 with a rest of 0:05                                     | 250 signals told in 27 ms; each 0 written in 9–54 ms, the ones passed while the app was away one after another                   |
| 12 such sets in forced deep idle, app away, screen off                  | 60 signals at most 8 ms late; no service, line or wake lock left, and all sets done when it was opened                           |
| «До остановки» tapped in a rest that leads on; a set in it              | The bar became «Отдых · …» at once, one ordinary end and no next set; the set signalled its plan once and counted on             |
| The sheet of the finish opened over a set                               | The set was recorded under it, an ordinary rest followed and signalled its end, and no set began                                 |
| Font at 200%, Russian                                                   | The bar and the switch wrap; taps 9 px from the border between the two options choose each its own                               |
| A file of the service cut in half (a build made for it), process killed | No crash and no signal; reported                                                                                                 |

Step 8b, 28 Dec 2026: release builds on the same emulator, notifications in English and, once, in Russian. "Late" is from the moment told to
the app noticing it. But for the real waits the clock was set to about a minute before the moment, so what an alarm
is late by was measured on its last step only.

| Question                                                                                  | What was seen                                                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A real wait: killed, screen off, on battery, in forced deep idle from the 3rd minute      | The question 0.4 s late, the pause in its stead 0.1 s late                                                                                                                                                                  |
| Question, screen on: in front, in the background, killed                                  | 7.5–8.1 s late                                                                                                                                                                                                              |
| Question, killed, screen off, locked                                                      | 2.5 s late                                                                                                                                                                                                                  |
| Pause: in front; in the background                                                        | 15.5 s; 7.8 s late                                                                                                                                                                                                          |
| The alarm once and not in steps, forced deep idle, killed, screen off                     | Held to the end of its window: 44 s late of 60 s, and the pause 192 s late of 4 min 16 s. Not in idle, the pause came 84 s late of about 4 min. For 30 minutes `dumpsys alarm` showed a window of 22.5 min. Hence the steps |
| Phone restarted before the question, not opened; killed again                             | The alarm was set again at the start; the question 29 s late                                                                                                                                                                |
| Phone restarted between the two                                                           | The question stood again, without a sound; the next alarm was set                                                                                                                                                           |
| Phone off over the pause                                                                  | The pause alone, as soon as the phone had started                                                                                                                                                                           |
| App updated, not opened                                                                   | The notification stood again                                                                                                                                                                                                |
| Clock set 36 min ahead, then back, killed                                                 | The pause at once; then no notification, and the alarm set again                                                                                                                                                            |
| Zone changed, killed                                                                      | The alarm set again for the same moment                                                                                                                                                                                     |
| Stopped by `am force-stop`, past the moment                                               | Nothing until the app was opened; then without a sound                                                                                                                                                                      |
| «Продолжить»: in front, in the background, killed; locked, but not in front               | One answer each time, also of two taps; killed and locked, about 0.7 s after the start of the process, and the phone stayed locked                                                                                          |
| «Завершить»: in front, in the background, killed; locked, but not in front                | «Сегодня» with the sheet, after the PIN where it was locked                                                                                                                                                                 |
| «Завершить», killed, twice; then opened by the launcher and from the recent apps          | The sheet each time; no sheet when opened otherwise                                                                                                                                                                         |
| «Завершить» in the sheet, then «Отменить»                                                 | No notification after the first; the same question again after the second                                                                                                                                                   |
| «Отменить тренировку», killed                                                             | Cancelled at once, with its message                                                                                                                                                                                         |
| Tap on the text, the workout in front                                                     | The workout; the notification stayed                                                                                                                                                                                        |
| Notifications refused, then allowed                                                       | Nothing came and nothing was reported; after they were allowed, shown when the app was opened                                                                                                                               |
| A set in «До остановки» of 0:20, begun 30 minutes before, then «Завершить» and «Отменить» | The question names its start; the sheet, that it will be recorded as 0:20; after «Отменить» it runs again and the question stands                                                                                           |
| The question in two lines, and the pause, collapsed                                       | The time is whole: of both in Russian and in English with 12 hours, of the pause in Polish too. Opened, the pause has it at a 200% font too                                                                                 |
| `92ea267`, a real wait: killed, phone restarted, app never opened, screen off             | The question 0.04 s late, the pause 0.01 s late; then the card «На паузе» with the right time                                                                                                                               |
| `92ea267`: installed over a build whose question was shown (`install -r`)                 | The question came back without a sound. The first update from a build before `7e12869` lost the one that waited, until the app was opened                                                                                   |
| The two lines installed over `92ea267`, whose question of one line was shown              | It came back as it was, on one line; the two lines stood once the app was opened                                                                                                                                            |
| `92ea267`: «Продолжить», «Завершить», «Отменить тренировку», killed                       | The workout went on; the sheet; cancelled at once                                                                                                                                                                           |
| `92ea267`: «Завершить», «Отмена», Back, then opened from the recent apps                  | No second sheet                                                                                                                                                                                                             |
| «Продолжить», killed; at the next question «Завершить», «Отмена», «Завершить»             | The EAS build of `a8097bb`: the second «Завершить» opened nothing. `14eae9f`: the sheet each time                                                                                                                           |
| EAS build of `a8097bb`, installed clean: the question, both buttons, «Отменить»           | The question came, both buttons did theirs, and «Отменить» took the finish back                                                                                                                                             |
