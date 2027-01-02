# Decisions — commands

Binding rules of the command vocabulary. What each gesture does: the requirements; command names:
`packages/shared/src/commands/vocabulary.ts` (`COMMAND_KIND`); each command's inverse: its applier.
This file holds only what the requirements leave to the implementation; a step that adds a command
adds its rules here.

- **A command is a kind and a payload.** It is applied on the phone at once, in one transaction with
  the rows it changes, and is neither stored nor sent: what lasts is the rows. All ids of new
  entities are UUID v4 inside the payload, and a time that is a fact is a field of the payload,
  taken when the command is made: applying a command makes neither.
- **Inverse = undo** (CLAUDE.md, "Invariants"). The applier returns the inverse with its changes; it
  restores every domain field (a restore carries the full rows; same-kind inverses carry the
  previous values of exactly the patched fields).
- **Inverse carries kind + payload only,** like every command; the undoing gesture dispatches it.
- **Apply seam.** An applier is pure: `(ReadModel, Command) → ApplyResult`, reading only
  through `ReadModel` and writing only `RowChange[]` (camelCase rows, `TABLE_NAME`). The phone's
  SQLite writer and `createMemoryModel` consume the same list with `mergeRowChange`: an upsert names
  every field of the row, an update the ones it changes. Children are deleted explicitly, never by
  relying on cascades, so the inverse knows every row it brings back.
- **Describe before apply.** `describeCommand(command, model)` reads the model the command is
  about to change (a deleted set is gone afterwards) and returns an i18n key + params. Only a kind whose gesture has an «Отменить» is
  described (`DESCRIBERS`); what another one did, its screen says. A gesture whose toast says what no
  command knows gives the text itself (`DispatchOptions.message`): how many exercises went to the archive
  with a group is what the library lists in it (`ArchiveGroup`). So do a save of the library and «Стороны» of a workout,
  which say what they did whether they have an «Отменить» or not (`applyAndSay`, `apps/mobile/src/lib/store/use-gesture.ts`). `toastMessageOf`
  (`apps/mobile/src/lib/store/toast-message.ts`) decides between the two, and that a gesture without an
  «Отменить» has neither.
- **Cards stay at positions 0..n-1.** A card entering at p moves the cards at or after p down
  by one, a card leaving p moves the cards after it up by one; a reorder names every
  card once. The sets of a card keep their places the same way, each kind its own (`data-model.md`, "The place of a set")
  (`packages/shared/src/commands/apply/place-changes.ts`). A card taken out of the running workout with
  done sets has no place (`data-model.md`, "A card without a place"): the others close up as if it were gone.
- **The exercises of a workout move as blocks** (requirements 5.6), those of a program workout too: a superset is one block, and an exercise
  that stands alone is a block of its own. Every command that puts a card in, takes one out or moves one makes
  new blocks, and one function writes the place and the mark of each card from them (`rowsInBlocks`,
  `packages/shared/src/commands/apply/block-changes.ts`). So a superset stays whole and one of a single
  exercise is none, whatever the gesture was. A card that comes back by an «Отменить» returns between those of
  its superset that are still in one, wherever they stand by then; the inverse says which they were. What a drag
  and the menu do to the rows, and why they are refused, is one core for both
  (`packages/shared/src/commands/apply/list-gestures.ts`); only the appliers know whose rows they are.
- **Restore = the same create command.** A create carries the whole entity (a card with its
  sets as rows), so the inverse of its delete restores it exactly, with its own ids and place.
  A create that is not destructive (a new own exercise) has no inverse. The delete of an own
  exercise has an inverse of its own kind, `RestoreExercise` (below): its create is a form, which checks
  more than the tables do. So has the delete of a set of a workout, `RestoreWorkoutSet`: the create of
  one takes its numbers from the last set.
- **An own exercise is deleted with its sets by one command.** `DeleteExercise` names every set the
  phone has of it (above, "Apply seam"), and every card it has in the running workout with its sets,
  done ones too (requirements 4.7); the other cards close up. Which cards those are the sheet and the
  applier ask one predicate (`isCardOfOwn`, `packages/shared/src/workout/entry.ts`), so the sheet names
  what goes. One that stands in a finished workout is not deleted (requirements 4.7): the applier asks
  `countFinishedWorkouts` of the read model, and past it the database refuses. `RestoreExercise` puts each
  card back at its place; it is refused once that workout runs no more. It says the rows as they were,
  each set at its place, and is held to the tables' rules only, so an «Отменить» brings back what was
  there whatever a form would say of it. The places the exercise has in the programs go and come back the same way
  with what differs there (`placesRemoved`, `packages/shared/src/commands/apply/program-exercises.ts`); a program workout that was deleted
  since has no place to give, and the exercise comes back without it. When the draft of a past workout (step 12g)
  names exercises, the delete and its restore carry those too (requirements 4.7).
- **A workout is written by its gestures** (requirements 5.1, 5.2). `StartWorkout` and
  `CompleteWorkoutSet` carry the time of the tap. `AddWorkoutExercise` carries the numbers its sets
  start with in the units they were entered in, chosen in one place (`startSets`,
  `packages/shared/src/workout/entry.ts`); the applier takes the rest of the card from the library,
  and converts and rounds the numbers once. The gesture chooses, not the applier: it names the id of every
  set, so it has to know how many there are, and later the user chooses the source (requirements 3.2
  «Откуда брать значения», «Повторить тренировку»), which no command could work out again. The applier
  trusts no number for that: one out of the bounds of the exercise is refused. `EditWorkoutSet` is one command per completed gesture and names the
  numbers that changed, of that set only. `CompleteWorkoutSet` writes the set and the later ones that
  its numbers fill in one command (`setsOnDone`, `packages/shared/src/workout/card-sets.ts`): what
  passes on is the plan the set holds, never what a timer measured (step 6b). Whether a set can be
  done the screen and the applier ask one predicate (`canBeDone`, the same file). A set that is done
  is not done again; `EditWorkoutSet` corrects its numbers, and it stays done since the same time. None
  of them is ever emptied (`editedNumbers`, the same file); one that is not there yet, as the distance of
  cardio that its timer ended (requirements 5.4), may stay so until it is entered. Which set is next is
  said by `nextTurn`
  (`packages/shared/src/workout/turns.ts`), and no command stores it. `AddWorkoutSet` names the card and
  the id of the set, and the applier takes the numbers from the last set of the card (`setToRepeat`,
  `packages/shared/src/exercise/set-editor.ts`, as the form does), a working one: the most sets a card may have are working
  ones too. `DeleteWorkoutSet` takes a set out, done
  or not, but never the only working one; its inverse carries the whole row, and is refused once the card is gone,
  is full or its workout runs no more. Of the gestures of this item no other has an inverse: the
  requirements give them no «Отменить».
- **A warm-up is put in by one command** (`AddWarmUp`; requirements «5.2а»; owner, 31 Dec 2026), which names the card and an
  id for each set there may be. The numbers are the applier's: one function says whether the button is there, why it is
  inactive and which sets it puts in (`warmUpOffer`, `packages/shared/src/workout/warm-up.ts`), for the screen too. The warm-up of
  the last time comes with the card instead, beside the numbers of its sets (`startSets`), and its later «+ Разминка» is
  there once all of it was deleted. It has no inverse, as «+ Подход» has none.
  - **A working set that is done takes the undone warm-ups of its exercise with it**, in the same command
    (`warmUpsSkipped`, `packages/shared/src/commands/apply/card-changes.ts`), and so does a finish of every exercise,
    whose inverse brings them back. No inverse brings one back to a working set that is done: the «Отменить» of
    its delete then changes nothing and is no refusal, and the «Отменить» that brings a done working set back takes
    a warm-up put in since. Nor does one come back once as many stand there as «+ Разминка» puts in: it was used since.
    When it left one out for its weight of 0, the deleted one does come back beside the other. A done warm-up always
    comes back.
  - The numbers of a warm-up pass on to no other set, and no command that takes or raises the numbers of a card
    (`TakeWorkoutNumbers`, `RaiseWorkoutWeights`) or writes its sets to the program touches it.
- **A workout ends in one of two ways,** and one predicate says which (`hasDoneSet`,
  `packages/shared/src/workout/card-sets.ts`), for the button and for the appliers; a warm-up will do. With a done set it is
  finished: `FinishWorkout` carries the time of the tap, takes the exercises without a done set away with
  their sets and leaves the undone working sets of the others (requirements 5.5). It gives those taken out with done
  sets their places again, after the others (`inPlaceOrder`, `packages/shared/src/exercise/place-order.ts`). A set that its timer had ended by
  that time, though the write at 0 failed, is recorded first, by the same rows as `EndTimedSet` writes and
  without a rest after it. Without a done set it is cancelled: `CancelWorkout` deletes it
  with its cards and their sets. Both have one inverse, `RestoreWorkout`, which carries the workout whole, every
  row as it was, so it need not know what the end deleted, moved or recorded. Of a finished one its rows come in
  place of those in the history, in one transaction. It is refused while a workout runs, that one or another, and
  once an own exercise of its cards was deleted. An end before the start is not written (`data-model.md`, "What a workout
  is stands apart from its times"): the applier says so with its changes (`APPLY_PROBLEM`), and the dispatch
  reports it.
  The finish of a workout of a program marks it done in the round and makes the one after it the next of that program,
  active or not (`circleAfter`, `packages/shared/src/commands/apply/program-circle.ts`; requirements 3.2, 5.1, 6.1). When
  that is the first one, the new round begins with no mark, in a program of one workout too (`circleOnceDone`,
  `packages/shared/src/program/programs.ts`; owner, 31 Dec 2026). Only its inverse and «Продолжить тренировку» (below) take
  a mark back; nothing else changes one: not «Сделать следующей»,
  a new order, or a workout that is added or deleted. The inverse carries the marks and from where to where
  «Следующая» went. It brings back exactly those marks, and «Следующая» unless the user moved it since or its workout is
  gone. A cancel changes nothing, and neither does a finish once the program workout was deleted.
  With «Записать эти изменения в программу» the same command writes the exercises of the workout to the program
  (`lineupAfter`, `packages/shared/src/commands/apply/program-lineup.ts`; requirements 3.2 «Состав в программу»; which they
  are: `data-model.md`, "The exercises of a workout against its program"). It carries an id and sets for each exercise that
  stands in the workout, and the applier says which of them are new: one with a row in the program keeps it with all that
  differs there, a new one takes the library's settings and sets, or those of today when nobody gave it any there
  (`setsOfCardInProgram`, `packages/shared/src/program/planned-sets.ts`; owner, 31 Dec 2026). The inverse carries the
  exercises, differences and sets of that program workout, and writes exactly those back whatever was edited there since,
  but for an own exercise that was deleted, and nothing once the program workout is gone. A finish that changed nothing in the program carries none of it back.
  A workout the user had left ends where its time stands, and the set nobody stopped in it is recorded with its
  planned time by those same rows (requirements 5.8). A paused one was left; of one that is only asked about the
  command says so (`isLeft`), since «Завершить» under the exercises ends it now. Cancelled in a pause it comes back
  paused.
- **A workout of the history is deleted whole by one command** (`DeleteWorkout`,
  `packages/shared/src/commands/apply/apply-delete-workout.ts`; requirements 7.1). Its rows are gone for good (`data-model.md`,
  "Deletes"), and only the inverse has them. It refuses one that runs, which is finished or cancelled. The inverse is
  `RestoreDeletedWorkout` and not `RestoreWorkout`, which makes a workout run: the same rows are in the history again, also
  while another workout runs. It is refused once an own exercise of its cards was deleted, which the delete may have
  made possible (requirements 4.7). Neither touches a program: the round stays where it is. What takes a workout whole
  and what brings it back is one code for these and for the two ends of a running one
  (`packages/shared/src/commands/apply/whole-workout.ts`).
- **A past workout is corrected by commands of its own** (`EditPastSet`, `AddPastSet`, `DeletePastSet`;
  `packages/shared/src/commands/apply/apply-past-sets.ts`; requirements 7.1; owner, 2 Jan 2027). Those of the running
  workout go on refusing a finished one, and these refuse one that runs: a kind says which workout it may change, and
  no flag has to. What a gesture makes of the sets of a card is one code for both
  (`packages/shared/src/commands/apply/card-set-changes.ts`). They ask no timer and no pause, and touch no program. Only a done set is
  corrected or deleted, for the history only counts the others.
  - What goes along with the last done set is decided once, for the applier and for what the toast says
    (`goesWithPastSet`, `packages/shared/src/commands/apply/past-of.ts`). «Отменить» is `RestorePastSet`,
    `RestorePastExercise`, or for the whole workout the one of «Удалить тренировку».
  - «Отменить» of a finish writes every set back as it was then, so the message of it goes once a set of that workout is
    corrected, added or deleted (`dropStaleUndo`, `apps/mobile/src/lib/store/stale-undo.ts`). A number that a tap on that
    very «Отменить» takes from its field is such a correction too: it is saved, and nothing is undone.
- **The last workout of the history runs again by a command of its own** (`ReopenWorkout`,
  `packages/shared/src/commands/apply/apply-reopen-workout.ts`; requirements 7.1 «Продолжить тренировку»; owner, 2 Jan 2027), not by
  `RestoreWorkout`, which brings every set back as it was at the finish: here what was corrected since stays. That it is the
  last one and its end is known, without which its pause could not be counted, the gesture and the applier ask of one function
  (`endOfLast`, `packages/shared/src/workout/reopened.ts`). The gesture alone asks whether it ended today (`canRunAgain`, the same
  file), for only the phone knows the day. While another workout runs it is refused, as every start is. The time
  since the end is added to its pause. No rest and no timer comes back with it.
  - Its round goes back only while «Следующая» is where that finish brought it (`circleOnceReopened`,
    `packages/shared/src/program/programs.ts`), since the finish leaves no trace of what it changed: after the last workout of a
    round its marks are gone and stay so (owner, 2 Jan 2027). What the finish wrote into the program stays there.
  - It destroys nothing, so it has no inverse. An «Отменить» still on the screen that is of this workout would be refused once it
    runs, so its message goes (`dropStaleUndo`).
- **A workout of a program begins by one command** (`StartProgramWorkout`; requirements 3.2, 6.2). It carries a card
  for each exercise of the program workout with the numbers its sets start with and where they are from (`programStart`,
  `packages/shared/src/program/program-start.ts`): as many sets as the program has, each with what was done in its place
  the last time, or with what the program says. The gesture is one, `useStartWorkout`, from «Сегодня» and from the
  program workout; a history it cannot read begins nothing. The applier takes
  the exercises, their places and supersets from the program and the rest of each card from the exercise as the program
  has it (`exerciseInProgram`; `newCardRows`, which `AddWorkoutExercise` uses too). So it is one transaction with as many
  statements whatever the number of the exercises (`libraryFieldsOf`,
  `packages/shared/src/commands/apply/library-exercise-of.ts`). An exercise of the archive begins too (requirements
  4.9). It writes nothing of the program: «Следующая» moves at the finish.
- **A past workout is repeated by one command** (`RepeatWorkout`; requirements 3.2; owner, 2 Jan 2027). Of the past workout
  the applier takes only the name, the exercises, their order and supersets; the numbers come with the command and are those of
  the last time of each exercise in any workout, and not of the repeated one, which may be long ago: one repeats the workout, at
  today's strength. So the same `startSets` chooses them, and only the order in which it asks the times differs from «+ Упражнение»
  (`START_FROM`, `packages/shared/src/workout/entry.ts`). It is of no program, so its finish moves no round. The rows of
  its cards are made by the code of `StartProgramWorkout` (`packages/shared/src/commands/apply/apply-start-workout.ts`); a history that cannot
  be read begins nothing.
- **The last action is written in one place** (`withLastAction`,
  `packages/shared/src/commands/apply/last-action.ts`; requirements 5.8), after the applier of every command:
  one that changed a row of the running workout is an action, whatever its kind. So a new command is one
  without a word, and no applier and no caller has to remember it. `applyCommand` takes the time of the
  command for it, which the dispatch reads once.
  - What the app writes by itself is no action of the user. A 0 that is written late counts from the 0
    (`actionAt` of the result), since that is when the set or the rest was over, and a chain that is only
    stopped does not count.
  - The settings change no workout, though they may end its rest. A command of the library that does change its
    cards is an action.
  - In the same place a paused workout refuses every command but `ResumeWorkout`, `FinishWorkout` and
    `CancelWorkout` (`REFUSAL_REASON.WorkoutPaused`).
  - `ResumeWorkout` adds the pause and has no inverse: the requirements give it no «Отменить». Of a workout that
    is only asked about it adds nothing, nor of one whose set in «До остановки» runs. Of a paused workout and of one
    that is asked about it ends the rest the user left in, and one that waits to be recorded: both rows go, so the
    next set records none, as after no rest. While a set runs the rows stay, for they are that set's. Of a workout
    that is neither paused nor asked about it changes nothing.
  - Any other command that changes the workout while the question stands is that answer too, so the same rows go before
    it (`appliedWithout`, `rest-left.ts` beside the appliers): «Готово» then records no rest. «+15 с»,
    «Начать подход» and «Перейти к этому упражнению» of that very rest are no more than the answer, and after the last
    one the other exercise is open and free; in a pause that button is refused, as every gesture. Any other gesture
    in an exercise of another block is refused by the lock of that rest, as while it runs, and so is no answer: the
    user leaves the rest, goes back to it or taps «Продолжить».
  - An «Отменить» is an action too, so it brings back every row but this one time. That of a finish is none: the
    workout is back as if it had never ended (requirements 5.5), so the question and the pause come when they
    would have come.
  - What is done to a finished workout is none of the running one: its applier says so (`actionAt` null), so a past
    workout is deleted or corrected beside one that is paused or asked about, which stays as it is (`appliedInPast`,
    `packages/shared/src/commands/apply/past-of.ts`).
- **The rest is begun and recorded by the set that is done** (requirements 5.3;
  `packages/shared/src/workout/rest.ts`), by «Готово» or by its timer, in the one transaction of
  `CompleteWorkoutSet`, `EndTimedSet` or `ChangeWorkoutTimerMode` (`setDone`,
  `packages/shared/src/commands/apply/set-done.ts`): the set takes the rest before it, and the next one takes
  the row of the timer that ended. None begins while «Таймер отдыха» is off, for a planned rest of none and after the
  last set to do of the workout. `EditWorkoutSet` of a done set touches no rest.
  - `MoveRestEnd` («−15 с», «+15 с») and `EndRest` («Начать подход», «Перейти к этому упражнению») carry the
    time of the tap and name the set the rest follows, so a late tap never reaches the rest after it. Neither has an
    inverse: the requirements give them no «Отменить».
  - What takes a set along takes the timer and the ended rest of that set, and carries their rows in its inverse
    (`RestoreWorkoutSet`, `RestoreExercise`, `RestoreWorkout`, one shape: `storedTimersShape`,
    `packages/shared/src/commands/payloads/timers.ts`). The restore leaves a timer out while another one
    runs; a rest also once a set was done since the delete (a later set would record it), and one that
    ran while «Таймер отдыха» is off. The rows of the workout come back all the same.
  - While the timer of one card runs, the commands on the sets, the weight step, the timer mode and the source
    of the numbers of another refuse, but for a restore
    (`packages/shared/src/commands/apply/changeable-of.ts`). The commands that add, replace or take out a card or
    delete an own exercise do not.
  - `UpdateSettings` that switches «Таймер отдыха» off ends the rest that runs, unrecorded, and its inverse
    does not bring it back (owner, 26 Dec 2026). One that «Начать подход» ended is over already and is
    still recorded.
- **A set with a time is done by its timer, never by «Готово»** (requirements 5.4;
  `packages/shared/src/workout/timed-set.ts` says how it ends, `apply-timed-set.ts` beside the other appliers
  writes it).
  - `StartTimedSet` («Старт», with the time of the tap) puts the timer of the set in the row, and a rest that runs
    is over, exact. The row of one timer refuses a second; the applier refuses it first.
  - `EndTimedSet` is «Стоп» and 0 alike: it carries when that was, and the applier decides what is recorded. So the
    planned time done at 0 is written whether the app was open or was opened an hour later. A set that is not
    recorded stays to be done, and the rest before it waits for the next «Старт».
  - `ChangeWorkoutTimerMode` carries the time of the tap too: «По таймеру» past the plan ends the set in the same
    command. What happens at 0 is read from the card then, not at «Старт».
  - `DropTimedSet` takes the timer of a set away and records nothing: its signals broke off while the app was
    closed (requirements 5.4), so nobody knows how it went.
  - None of them has an inverse: the requirements give them no «Отменить».
  - While a set runs, its planned time cannot be edited and it cannot be deleted, its other numbers can be
    entered, and the other sets of its card refuse every command but a restore.
- **«По таймеру» goes on one command at a time** (requirements 5.4; what follows what:
  `packages/shared/src/workout/timer-chain.ts`). `EndTimedSet` begins the rest, or without one the next set, and
  `EndRest` ends it and begins the next set in one transaction. At its own end the rest takes that end, not the
  time it was seen at, so an app that was closed writes the rows that an open one does. Whether the timer goes
  on is `goesOn` in its row; whether the next set begins by itself is asked of the card when the rest ends.
  - «Старт» begins a chain while «Таймер отдыха» is on, and nothing else does. «Стоп», the setting switched off,
    «Перейти к этому упражнению» (below) and `StopTimerChain` end it for good; after the last one the timer that runs
    goes on. The app sends that one as the sheet of the finish opens, at the end of a rest that did not lead on, and
    in a rest whose signals broke off. In a set whose signals broke off it sends `DropTimedSet`: the set is still to
    be done.
  - «Перейти к этому упражнению» is `EndRest` with `goesOn` false: the chain ends with the rest, in one command, so
    there is no state between the two in which the next set could begin. The rest is recorded up to the tap, also when
    its 0 is not written yet.
  - Any other `EndRest` during such a rest begins the next set at the tap, and so does `MoveRestEnd` when «−15 с» goes
    past the end; any other «−15 с» or «+15 с» only moves the start of that set.
- **The weight step of a workout is of its card.** `ChangeWorkoutWeightStep` carries one choice of the row
  «Шаг веса» (`StepChange`, `packages/shared/src/exercise/step-change.ts`), which the form of an exercise
  applies to its settings (`withStepChange`) and a workout to the card; the library never follows. A card
  keeps the offered step under an own one, so an own step that is emptied returns to it.
- **What the timer of a set does is of the card too** (requirements 5.4; owner, 27 Dec 2026):
  `ChangeWorkoutTimerMode` changes it for this workout only, and the library never follows.
- **The sides are of the card and of the library in one command** (requirements 5.5, «5.2б»; owner, 31 Dec 2026).
  `ChangeWorkoutSides` changes every set of this card that is not done, the warm-ups too, and writes the choice to the own
  exercise or to the edits of the catalog one, as a save of the form does: with an id for a row of edits there is not
  yet, and with no row left that says nothing. No other card changes, no timer holds it up, and the side the card has
  already changes nothing. A save of the form changes no running workout. A done set keeps what was recorded, whichever way
  the sides go (`data-model.md`, "A done set keeps the kind it was recorded in").
  - «Отдельно» loses nothing and has no inverse. That of «Вместе», `UndoChangeWorkoutSides`, carries the two numbers of
    each set not done and what the library said. A set changed or added since has what it has now on both sides, one
    done since keeps what was recorded, and a choice made in the library since stays. It is refused once the sides are apart again.
  - Numbers that are taken after a switch, the set of «+ Подход» and a set not done that comes back enter in the sides the
    card has then (`inSidesOf`); a done set comes back as it was.
  - An edit of a done set is checked by the kind the stored set has, not by the card nor by what the edit makes of it. So it
    neither clears its repetitions nor changes the kind.
- **The numbers of a time are taken by one command** (requirements 3.2 «Откуда брать значения», 5.5; owner,
  27 Dec 2026). `TakeWorkoutNumbers` carries the source and its numbers, as `AddWorkoutExercise` does and for
  the same reason, with an id for each set that may be added. No source is «Как в программе», which is refused once the
  program has the exercise no more. What it makes of the sets one function says
  (`setsTaking`, `packages/shared/src/workout/taken-numbers.ts`). It refuses while the timer of another
  exercise runs and while a set of this one does, as the screen shows it (`useNumbersLock`,
  `apps/mobile/src/features/workout/hooks/use-numbers-lock.ts`). It has no inverse: another choice undoes it.
- **The hint of more weight is answered by one of two commands** (requirements 5.2). `RaiseWorkoutWeights` names the card
  only: the step is the card's, and it goes to every set with a weight (`raisedSets`,
  `packages/shared/src/program/weight-hint.ts`). When one of them would pass the most there is, the hint is not offered and
  the command is refused; nothing is cut. It waits for the timer of another exercise as `TakeWorkoutNumbers` does. Its
  inverse carries what each set had and got: a set done, changed or deleted since stays as it is, and the hint is there
  again. `HideWeightHint` is «✕», without a message or an «Отменить». After either both are refused.
- **A superset is made by one gesture and taken apart by another** (requirements 5.6). `JoinSuperset` is
  «Суперсет с…» and the drag onto an exercise; which of the two moves is its rule (`joinedBlocks`). Its inverse
  puts back only the exercise that moved, so what was done since stays. An exercise from the library is added
  and joined in one group, so there is one message and one «Отменить». `LeaveSuperset` has no inverse: the requirements give it
  none. Neither touches a timer nor is refused by one: a rest belongs to the set it follows, and
  «По таймеру» leads on in no superset, where every set waits for its «Старт»
  (`packages/shared/src/workout/timer-chain.ts`).
- **An exercise created from a workout is created and added by one group** (`writeEntry`,
  `apps/mobile/src/features/exercise-list/hooks/write-entry.ts`; the workout of a program enters its own by the
  same function): `CreateExercise`, then the same `AddWorkoutExercise` as of one that was in the library, made from
  the sets just written. The requirements
  give it no «Отменить» (5.5), and when one of the two fails neither is left. One created in place of
  another is the same group with `ReplaceWorkoutExercise`: its «Отменить» takes the replacement back and the
  new exercise stays in the library (`GroupOptions.stays`, `apps/mobile/src/lib/store/dispatch-group.ts`). The form knows no workout:
  what differs by where it was opened from is one value (`ExercisePlace`,
  `apps/mobile/src/features/exercise/lib/exercise-draft.ts`).
- **A gesture that names a workout which ended or went says so** (`failureMessageOf`,
  `apps/mobile/src/lib/store/toast-message.ts`), and so does one on a card or a set whose workout is
  there but ended. One on a card or a set that is itself gone is refused before its workout is looked at,
  and gets the general message. Either changes nothing, and a form opened from the workout stays with
  what was typed.
- **The form of an own exercise is one command.** `CreateExercise` and `SaveExercise` carry the
  whole form with its sets in their order (`exerciseFormPayloadSchema`); a set's place is its place
  in the list, a set the form has no more is deleted. `CreateExercise` has no inverse, and a save has one only when
  it took something from a program ("A save of the library is undone when a program lost something by it", below).
  What a set of each type records and which type has equipment is the
  payload's rule (`packages/shared/src/exercise/exercise-type.ts`), not the tables'.
- **The form of a catalog exercise is saved as its edits.** The form and its save are those of an
  own exercise; `SaveCatalogExercise` then carries every edit of the exercise and, when they are
  edited, every set, again whole (`catalogEditsOf`: `data-model.md`, "The catalog and the edits are
  joined in one place"). An exercise without an edit has no row (`data-model.md`, "A catalog
  exercise is referred to directly"); a row that stays keeps its id. The applier refuses edits that
  over the catalog do not make an exercise a form could save (`exerciseFormPayloadSchema`). It has
  an inverse when `SaveExercise` has one. `ResetCatalogExercise` takes the edits back with their sets (what
  then becomes of the row: the same section); its inverse, `RestoreCatalogExercise`, brings all of
  them back as the rows were, the sets in the shape `RestoreExercise` has (`storedSetsSchema`: a set
  too many and two at one place too), and is not checked against the catalog, so that a change of
  the catalog never keeps an «Отменить» from bringing back what was there. It is refused once the exercise
  is edited anew, but for a new choice of no group, which a reset may have left by itself.
- **A save of the library is undone when a program lost something by it** (requirements 4.7; owner, 30 Dec 2026), and
  only then (`isSaveUndoable`, beside `placesFollowing`). The inverse of `SaveExercise` is `UndoSaveExercise`, that of
  `SaveCatalogExercise` is `RestoreCatalogExercise`, as of a reset. Both carry the exercise with its sets as the rows
  were, held to the tables' rules only, every place as it was, and what was saved: the undo is refused once the
  exercise is not exactly that any more (edited again, reset, deleted). It is refused in the archive too, where an
  exercise is not changed, and when the group its stored rows name is there by then, whether its type then has one or
  not, as the save itself would be: nothing is put into such a group. A first edit of a catalog exercise leaves no row when it is undone. The programs get back what they lost
  as after a reset ("A change of the library writes to the programs what they lose by it", below).
- **The archive is no edit.** `ArchiveExercise` and its inverse `UnarchiveExercise`, of an exercise of
  the catalog and of an own one, write and delete one row of their own (`data-model.md`, "The archive of
  exercises is rows of its own"), never the exercise or its edits, and no save, reset or «Отменить» of a reset writes
  that row. An exercise in the archive is neither saved, reset nor deleted, nor does it enter a workout:
  the applier refuses (`openExerciseOf`, `packages/shared/src/commands/apply/library-exercise-of.ts`).
  One that stands in the running workout stays there. The «Отменить» of a reset made before the exercise
  went there still brings the edits back, and the exercise stays in the archive. One case writes more:
  an exercise that comes back while its group is in the archive comes back without a group, in the same
  command, which is an edit of one of the catalog and is written to the row of an own one. Its inverse,
  `RearchiveExercise`, puts back both the row of the archive and that row, or the edits, as they were,
  none when there were none; it is refused once they are no longer what the return left, so that nothing
  edited since is lost. A first row of edits has an id of its own (`editsId`), never the id of the row
  of the archive: in a restored file that id may be taken by the edits of another exercise.
- **A group is archived without a word to its exercises.** `ArchiveGroup` and its inverse
  `UnarchiveGroup` write and delete one row of the group (`data-model.md`, "An archived group is a row of
  its own"), so they cost the same for a group of any size. An exercise in a group of the archive is
  neither saved, reset, archived nor deleted, and nothing is put into such a group: the appliers refuse.
  `CreateGroup` writes the group and its place together and has no inverse, as `RenameGroup` (the
  requirements give them no «Отменить»).
- **One program is active and each has a next workout** (requirements 6.1; owner, 29 Dec 2026; the marks:
  `data-model.md`, "A program is a row and its workouts are rows"). While there is a program one is active, and
  the commands keep it so: `CreateProgram` writes the program with its first workout, which is its next one, and
  makes it active; `ActivateProgram` moves the mark; `DeleteProgram` and `ArchiveProgram` of the active one give it
  to the first of the others outside the archive (`activeWithout`, `packages/shared/src/program/programs.ts`, which the
  sheet and the message ask too) and refuse the only program outside the archive, whose menu has neither entry. The
  programs, and the workouts of each, stand at places 0..n-1. The row that loses a mark is written before the one that
  gets it (`programsListed`), or the table refuses. A new order or another active program leaves every program of the
  archive in it.
  `RestoreProgram` brings back the rows of a deleted program: its place (the last one when the list is
  shorter by then), its workouts, the next one, and the active mark if it had it. `CreateProgram`, `RenameProgram`, `AddProgramWorkout`, `RenameProgramWorkout` and
  `OrderProgramWorkouts` have no inverse: the requirements give them no «Отменить».
  - `MakeProgramWorkoutNext` moves «Следующая»; its inverse is the same command for the one that was next.
    `DeleteProgramWorkout` takes the exercises along and refuses the only workout. When the next one goes, the one
    behind it in the circle is next, after the last the first (`workoutAfter`, beside `activeWithout`).
    `RestoreProgramWorkout` brings back the rows and the place, limited the same way (`placeOfReturn`), and the mark too, unless another workout was made next
    since the delete: the later choice stays.
- **The archive of a program writes the programs alone** (requirements 6.1; owner, 31 Dec 2026). `ArchiveProgram` and
  `UnarchiveProgram` are the «Отменить» of each other and touch no workout, exercise or history. One that comes back is not
  active; the «Отменить» of the archiving of the active one makes it active again, unless the user made another one
  active since: the later choice stays.
  - **The user does not change a program in the archive**: it is not started, renamed, made active, archived or deleted, nor
    are its workouts and exercises written. The appliers find what they change by one lookup, which refuses
    (`openProgram`, `packages/shared/src/commands/apply/known-programs.ts`), as `openExerciseOf` does.
  - Not refused, as in "The archive is no edit": the finish of a workout that was started from it, which moves its round
    and writes its exercises when the user asks for that; the «Отменить» of this and of what was done before the program
    went there; and what a change or a delete of an exercise of the library writes to every program.
  - The messages that name the programs of an exercise, of its archiving and of its delete, name those of the archive
    too, since the delete takes it out of them.
- **A ready program is taken by one command** (`TakeReadyProgram`; requirements 6.5): the program is the last and the active
  one, its first workout next, its exercises with their sets as their own. The gesture chooses what comes along
  (`takenProgramOf`, `packages/shared/src/program/ready-program.ts`), the names in the language of the moment included,
  and the command carries it, so nothing stored points at the source. An exercise comes from the archive too and stays there;
  of its sets comes what its type of now records, and when no number is left they are the library's (`setsLeft`, which
  `differencesLeft` asks too). Its inverse, `UndoTakeReadyProgram`, takes the program with all that it has by then, the only one
  included, which `DeleteProgram` refuses, and makes the one that was active so again; a program made active since
  stays so (`activeWithout`). It refuses when only programs of the archive would be left. It has no inverse of its own.
- **An exercise of a program is written by its own commands** (requirements 6.2; owner, 29 Dec 2026).
  `AddProgramExercise`, `RemoveProgramExercise`, `ReplaceProgramExercise`, `OrderProgramExercises`,
  `JoinProgramSuperset` and `LeaveProgramSuperset` are saved at once, touch no workout and are refused by no timer.
  The one that replaces another takes its place and its superset. When it was never done and nobody gave it any sets in
  the library, it takes the sets of the other one too, as many and with their repetitions, as in a running workout
  (requirements 5.5; `takesReplaced`, `packages/shared/src/workout/entry.ts`); in a program they are a difference
  (`setsOfReplaced`, `packages/shared/src/program/planned-sets.ts`). The gesture chooses them and the command carries
  them, as `AddWorkoutExercise` does. Nothing else that differed there passes to it. `RestoreProgramExercise`
  is the «Отменить» of a removal and of a replacement: the row as it was, in its superset wherever that stands by
  then. It is refused once the program workout, the own exercise or the one that came instead is gone. An exercise
  of the archive stays and comes back as it stood, but none enters (requirements 4.9). `DeleteProgram` carries the
  exercises of its workouts in its inverse; one of the user's own that was deleted between the two does not come
  back with the program, as it is in no program any more.
- **What differs in a program is saved whole** (`SaveProgramExercise`; requirements 6.3). The form says all that
  differs (`programDifferencesOf`; `data-model.md`, "Programs store differences only"), and the command writes the
  row and its sets so. It has no «Отменить»: the requirements give it none. An exercise of the archive is saved
  like any other (owner, 29 Dec 2026). A difference the exercise does not have is refused, unless it is the one that
  waits in the row (`absentDifferences`, beside `differencesLeft`). Every inverse that brings back an exercise of a
  program carries it with its sets as one thing (`storedProgramExerciseOf`).
- **The form of an exercise is one, and whose exercise it is says what it may change** (`OpenedForm.origin`,
  `apps/mobile/src/features/exercise/lib/exercise-draft.ts`; requirements 4.6, 4.7, 6.3): of one in a program the
  settings and the sets, which are the same sections there as of one of the library. It keeps the library's settings it
  was opened with. «Взять настройки из библиотеки» puts them into the form and saves nothing, so its «Отменить» has no
  command: the form itself gives the values from before the tap back (`showUndoable`,
  `apps/mobile/src/lib/store/show-message.ts`), and the message goes with the form. The button is there only while
  a save would leave something of the program's own by `programDifferencesOf`, the rule of the save; after the tap the
  form is one that was opened with nothing of its own.
- **A change of the library writes to the programs what they lose by it, in its own transaction**
  (`placesFollowing`, `packages/shared/src/commands/apply/places-following.ts`; what that is: `data-model.md`, "Programs
  store differences only"). `SaveExercise`, `SaveCatalogExercise` and `ResetCatalogExercise` ask it with the exercise as
  it was and as it is now, and only a place that loses something is written; the places are read and written in as many
  statements whatever their number. The inverse of each carries every place as it was, also one that lost nothing
  (`placesGivenBack`, beside it): one that nobody changed since is exactly as before, with what waited there too, where
  it stands by then; one the user set or added since keeps what they chose, but for what the exercise does not have
  again; one that is gone stays so. The
  running workout is written by none of them, nor by their inverses: a card keeps the settings it entered with (requirements 3.2).
- **A new thing in a numbered list is named by one function** (`newNumberedName`,
  `packages/shared/src/program/new-name.ts`): «Программа 3», «Тренировка 5». The number is the next one by the
  count, and a name that is taken is passed over (requirements 6.1). The programs of the archive count too, so one
  that comes back meets no second program of its name. The name is stored as it was given: the
  language of the app does not translate it later.
- **A new order is one command per completed drag.** `OrderGroups` names every group outside the
  archive once, in the new order, and brings the ids for the places that have no row yet;
  `OrderWorkoutExercises` names every exercise that stands in the running workout once, and
  `OrderProgramWorkouts` every workout of a program, `OrderProgramExercises` every exercise of a program workout. The applier refuses
  what there is not or what has no place (a group in the archive, an exercise that was taken out with done
  sets), one named twice, one left out and an order that tears a superset: the list on the screen was another one then
  (`packages/shared/src/commands/apply/partial-order.ts`). It writes only the places that change
  (`data-model.md`, "The place of a group is a row of its own"), so the order they already have writes
  nothing. None has an inverse: the requirements give the order no «Отменить» («4.1а», 5.2, 6.1). An exercise
  that comes back by the «Отменить» of its own menu after a drag stands at the number it had, and the others
  keep the new order.
- **What the form shows is not what it saves.** A weight stored in the other unit is shown converted and
  rounded, so the form takes the stored sets through `openedSets` and gives them to the command through
  `savedSets` (`packages/shared/src/exercise/exercise-form.ts`): a weight that is still the one it
  opened with keeps its stored number and unit, unless the exercise now has another type. The settings
  go through the form as they are stored; a step of the other unit is only not used
  (`resolveSettings`).
- **One set editor.** What a gesture makes of a list of planned sets, and the conversion of a weight,
  are pure functions of `packages/shared/src/exercise`, over the shape every planned set shares
  (`plannedSetShape`). The list itself is `SetEditor` (`apps/mobile/src/features/exercise`): it takes
  the sets and says what the user did, and knows neither a command nor whose sets they are. The form
  of an exercise uses both. A workout takes from there the open set with its numbers and buttons, the row
  «Шаг веса» and, when its sets are spread out, the list of rows (`SetList`) and «+ Подход»
  (`AddSetButton`); what a gesture does to the sets of a card is the workout's (above), since there an
  edit changes its own set only.
- **A form keeps its changes to itself until it is saved.** Nothing of it is a command before
  «Создать» or «Сохранить», so leaving it needs no undo, and it is not among the actions that ask
  first (requirements 1 «Общее»). A save takes the field that is still being typed in first, and a
  value refused there stops the save. What changes behind it does not reach an open form, except the
  «Отменить» of a save or a reset: a form of that exercise, in the library or in a program, opened since, opens again
  with what is back, and what was typed in it is given up, or its save would write that away
  (`noteRestored`, `apps/mobile/src/features/exercise/hooks/exercise-ui-store.ts`).
- **Replace and remove keep done sets.** A card with done sets is never deleted by replace or
  remove: its done sets go to history as that exercise's (requirements 5.5).
  - `RemoveWorkoutExercise` and `ReplaceWorkoutExercise` take the undone sets away, and the card too when no
    set of it was done. Replaced with done sets it keeps its place and the new one is right after it; removed
    with done sets it has no place. The numbers of the new card are chosen by the gesture (`startSets`), as of
    one that is added. No timer refuses either of them (requirements 5.5).
  - The timer of the card goes with it, a set that runs too. The rest that «Начать подход» ended stays: the done
    set it followed does, and the next set done records it.
  - One inverse for both, `RestoreWorkoutExercise`: the card with its sets and its timer as they were, and the
    one that came instead goes. The timer comes back by the rule of every restore (above). It is refused once a
    set of the one that came instead is done, once an own exercise it names was deleted, and once the workout runs
    no more. The done sets that stayed are left as they are now: a changed one is not changed back, and one deleted
    since does not return, nor does the rest that followed it.
- **Order ties break by id.** Cards on one position are ordered by id in binary order, in SQL and in
  TypeScript alike.
- **Storable text.** Text a payload carries is storable (`isStorableText`: no NUL, no lone
  surrogate, which would not come back from the file as they were, `backup-file.md`); a text the
  user types is a `filledTextSchema`, which bounds its length in characters as well and refuses a
  blank one: an empty field is null. Validation refuses, it never cleans or trims.
- **Catalog references.** How a card of a workout and a program workout name a catalog exercise:
  `data-model.md`, "A catalog exercise is referred to directly". A command naming an unknown catalog
  entry is refused (`getCatalogEntry`).
- **«Мои данные» are not commands:** `backup-file.md`, "Restore, add mine, go back, erase".
