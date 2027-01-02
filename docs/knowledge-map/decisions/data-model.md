# Decisions — data model

What each entity holds and how it behaves: requirements 2, 3.2, 4, 6, 7 and 8. The rules below are
what the schema adds. The schema grows step by step from these rules; a table, a column or a
function named below that the code does not have is the target of the step that builds it. How the
database is opened, checked and migrated: `local-data.md`.

## Shape and integrity

- **Before every change of the schema** (owner, 23 Dec 2026) say, and show the owner before the
  code: the one owner of each fact (CLAUDE.md, "One source of truth"; what can be derived is not
  stored, an exception needs the owner's approval); what each new key does on a delete, and that
  "Undo" restores it exactly; what the change does to the file, to a restore and to a database
  already on a phone (`backup-file.md`, `local-data.md`).
- **The schema is normalized:** one table per entity with explicit columns, no JSON in place of
  fields.
- **A row of the user** has an `id` (a client uuid) or the natural key its rule below names. It
  has no owner and no clock: a time that is a fact (the start of a workout, the «Готово»
  of a set) is a column with a meaning of its own.
- **Table shapes have one owner**, the Zod row schema of the table (the user's tables:
  `ROW_SCHEMAS`, the catalog's: `CATALOG_TABLES`, `packages/shared/src/model/table-shape`; the
  service tables: `apps/mobile/src/lib/db`). What a schema does not say of a user's table is declared
  beside it, typed by its fields: its key, what is unique, also over the rows where a column holds a value,
  what it refers to and what a delete of that does, what else its rows are found by, and the
  operations a command may write (`TABLE_FACTS`). A rule between two
  columns of a row is in `ROW_RULES` (a weight needs its unit). The phone's tables are generated from
  these: the column names, storage types, nullability, keys, indexes, checks
  and references. Which fields an exercise of each type has and
  what the texts of the catalog may hold is checked on the catalog's source, not by the database.
- **Enum-like columns are text + check** under the `as const` constants of `packages/shared` (the
  owner), generated from them with the table's shape (`deliberate-twins.md`).
- **A number out of its range or with more decimals than its domain** is refused, never rounded
  (`decimalBetweenSchema`).

## Entities

- **Catalog and the user's changes are stored apart** (requirements 2.3). The catalog is reference
  data that ships with the app (`local-data.md`, "The catalog"); every exercise carries the
  `catalogVersion` of the source it came with. Own exercises are user rows that no catalog update
  touches.
- **The catalog's source owns retirement** (owner, 23 Dec 2026). A released entry never disappears:
  a retired one stays in the source, marked, with its names, so what the user recorded under it
  keeps its name on any phone and after a restore of an old file. The source is
  `packages/shared/src/catalog/catalog.json`.
- **A change of the catalog is held to what was released.** Released is the source on `develop`, since
  every merge there publishes an update to "Setvik Dev"; git keeps it, and there is no record of it
  beside. `pnpm catalog:check` compares the source with that one, and CI runs it on every pull request.
  Refused are a lost entry, another type or other cardio fields, changed content without a newer
  version, and an older version, a revert of a released change among them; an order says nothing
  (`packages/shared/src/catalog/release.ts`).
- **A save writes only what its form edits.** A command that saves a form never sends again a column
  the form does not edit: it would write back an old copy of a fact that has another writer. A fact
  with another writer that would stand on a row a form saves whole is a row of its own (the archive,
  below).
- **A published catalog entry keeps its type and its cardio fields**, a retired one too. They say
  what a set records, so under others the sets the user gave the exercise would lose numbers at the
  next save. An exercise that is to record something else is a new entry, and the old one is
  retired.
- **A catalog exercise is referred to directly** (owner, 16 Dec 2026). A card of a workout and a
  program workout name a catalog exercise by its catalog entry and an own exercise by its own row
  (requirements 3.2); a set names its card only. The user's edits of a catalog exercise are one
  separate user row, keyed by the catalog exercise: one per exercise (requirements 2.3). It holds
  only the changed fields of requirements 2.3 and exists only while it holds one
  (`saysAnything`, `packages/shared/src/exercise/exercise-parts.ts`): the first edit writes it, a
  reset and the last edit taken back delete it, and each inverse restores what was there. A reset
  that has to leave the exercise without a group (requirements 4.7) leaves that one edit.
- **Ready programs** are reference data that ships in the app (`local-data.md`, "The catalog");
  taking one copies it into the user's programs (requirements 6.5).
- **One group per exercise**, or none (requirements 2.2): a catalog muscle group or an own
  group. Two columns name it, of which at most one is filled, on an own exercise and on the edits of
  a catalog one; `packages/shared/src/model/group.ts` owns them, the one key a group has
  on the phone (`groupKeyOf`) and the two rules between them: `GROUP_RULES`, at most one, for what is in a
  group (an own exercise, the edits), and `GROUP_ROW_RULES`, exactly one, for a row about a group (its
  place, its archive). A muscle group is a value
  of a list, not a row; an own group is a row (`own_groups`) with a name of the user's. Every list of
  groups takes both kinds from one place, `packages/shared/src/exercise/groups.ts`: which there are,
  their order, which are in the archive, and under which list an exercise stands.
- **The place of a group is a row of its own** (`group_places`), of a muscle group as of an own one;
  a muscle group without a row stands at its place in requirements 2.2. A new own group is given the
  place after every other, those in the archive too, so a group that comes back stands where it
  stood. A new order of the groups outside the archive leaves each archived one its turn among all
  of them, and one function turns it into places (`movedGroups`,
  `packages/shared/src/exercise/groups.ts`): the turns keep the places they have, gaps too, and a
  turn without a place or not after the one before it gets the next. The places and the archive of
  the groups are the user's data, so they are in the file (requirements «4.1а»).
- **An archived group is a row of its own** (`archived_groups`; owner, 24 Dec 2026), and to bring the
  group back deletes it. Nothing is written to its exercises, and which went with it is not stored: they
  are the ones of the group, and the exercises archived one by one have their own rows (below), so the
  group comes back without them (requirements 4.9). The number of exercises of a group and the counter
  of «Архив» are counted from the rows. So an update of the catalog that moves an exercise to another group
  moves it for everyone who did not edit its group, into an archived group or out of one too.
- **Units and types are stored as recorded**: requirements 3.2 «Единицы» and «Тип в истории»
  say what each number and each past workout keep; body weight: requirements 7.1.
- **A workout is a row**, its cards are rows and their sets are rows (`workouts`, `workout_exercises`,
  `workout_sets`; `packages/shared/src/model/workout.ts`; owner, 24 Dec 2026).
  - **What a workout is stands apart from its times** (owner, 26 Dec 2026): it runs, is a draft or is
    finished, and no time is invented to say so. The state alone says that it runs (`RUNNING`,
    `packages/shared/src/model/workout.ts`): the index, the queries and the commands take it from there, and
    an empty end says nothing. The empty start and the draft come with step 12g.

    | State                             | Start | End     |
    | --------------------------------- | ----- | ------- |
    | Runs                              | known | none    |
    | Draft of a past workout           | none  | none    |
    | Finished live                     | known | known   |
    | Finished, the clock was set back  | known | unknown |
    | Recorded later (requirements 7.1) | none  | none    |

    The database refuses an end of a running workout, and one before the start, since it would hide a bug.
    A finish at a time before the start keeps the start, leaves the end and the duration unknown and is
    reported. One runs and one is a draft at most, and the two may be there together.

  - **A workout keeps its local day** (owner, 26 Dec 2026), set when it starts (`localDayOf`,
    `packages/shared/src/workout/local-day.ts`) from the clock and the time zone the app injects: a start in
    UTC does not give the day once the phone is in another time zone. One that starts before midnight and
    ends after it is of the day it started. One recorded later has the day the user chose.
  - **The duration of a workout recorded live is counted** from its start, its end and its pause and
    never stored (owner, 26 Dec 2026). Only one recorded later stores a duration, the minutes the user
    typed, if they did (step 12g); it has no start and no end, so no workout has both. The pause is one
    number of whole seconds, not a list of pauses (`pausedSec`; owner, 27 Dec 2026), and one function counts
    with it for the running time and for the duration (`runningSecondsOf`,
    `packages/shared/src/workout/running-time.ts`). Its minutes for every screen, and that there are none when the end is not
    known, are said by `durationMinutesOf` beside it.
  - **The running workout keeps when something was last done in it** (`lastActionAt`; requirements 5.8; owner,
    27 Dec 2026), and a finished one has none. That it is paused, and since when, is not stored: the last
    action, what runs and the clock say it (`workout-screen.md`, "A forgotten workout"). Who writes it:
    `commands.md`, "The last action is written in one place".
  - One workout runs at a time: a partial unique index refuses a second. The time of a running one is not
    stored, it is read from its start.
  - **What it is called and what it was started from** (owner, 26 and 29 Dec 2026, 2 Jan 2027): `name` is the title of the
    workout itself, and one of a program keeps the permanent id of the program workout (`programWorkoutId`) and the name of
    the program as well. The names are as they were that day and outlive the program. The id and the name of the program
    are there together or not at all, and never without `name`; that one may stand alone, for a repeated workout has the
    title of the past one and is of no program (`STARTED_FROM_RULES`, `packages/shared/src/model/program.ts`). Without a
    name the screen says «Тренировка».
  - A card names its exercise (above; the same one may stand in a workout twice) and keeps what the
    exercise was when it entered: its type, what cardio records, the units, the steps of a weight, and
    what the timer of a set does, and whether the sides are apart. All
    of it is resolved then (`cardSettingsOf`, `packages/shared/src/workout/entry.ts`), so none of it
    follows a later change of the library or of the app's settings. The name and the note are not kept
    on a card: they are the library's (requirements 5.5).
  - **That a set is done and when are two facts** (`isDone`, `doneAt`; requirements 7.1; owner, 2 Jan 2027): one that was
    added in the history is done at an unknown time, which no rest before it and no time of today is invented for. `isDone`
    alone says that it is done, for the code and the queries (`DONE_SET`, `packages/shared/src/workout/card-sets.ts`); only
    what needs the moment asks `doneAt`. «Готово» and the timer write both, and no later edit moves the time. The table
    refuses a time of a set that is not done (`WORKOUT_SET_RULES`).
  - A set has its place and its numbers. They are in the units of its card, so the set
    names none and every value is converted before it enters a card.
  - **A warm-up is a set with a mark** (`isWarmUp`; requirements «5.2а»; owner, 31 Dec 2026), in the table of the sets:
    it has the numbers, the «Готово», the rest and the timer of any other. That it stands on a card of «Вес × повторы»
    alone, and never to be done beside a working set that is done, is the commands' rule (`commands.md`, "A warm-up is
    put in by one command"), as the places are, and not of the tables. The program and the library have none.
  - **A set has one number of repetitions, or one for each side** (`reps`, or `repsLeft` and `repsRight`; requirements
    «5.2б»; owner, 31 Dec 2026), and the table refuses both kinds in one row (`SIDE_REPS_RULES`,
    `packages/shared/src/model/exercise.ts`) and a done set with one side alone (`WORKOUT_SET_RULES`,
    `packages/shared/src/model/workout.ts`); before «Готово» one alone is there while the user enters them. Equal sides
    are two equal numbers. The program and the library plan one number.
  - **A done set keeps the kind it was recorded in** (requirements «5.2б»; owner, 31 Dec 2026): its own numbers say it, and
    the card's mark (`sides`), never empty, says it of the sets not done alone. So a card may have both kinds, with no
    column for it. One function says in which kind a set is, for the commands and the screen (`cardOfSet`,
    `packages/shared/src/workout/card-sets.ts`). That the sets not done agree with the card is the commands' rule, and so
    is that a done set has repetitions where its exercise records them: an edit clears none, and a restore without them is
    refused (`isDoneWithoutReps`, the same file). The tables know neither rule.
  - **With how many repetitions a set counts is one function** (`countedReps`, `packages/shared/src/exercise/sides.ts`):
    the weaker side, and none while a side is empty. It is stored nowhere, and the measure, the hint and what comes to a
    plan ask it. Numbers of any time or plan come to a card through `inSidesOf` (the same file), so no history is
    rewritten. The number that «Вместе» leaves of a set not done with one side entered is another question
    (`repsTogether`, the same file): the number that is there.
  - **The place of a set is counted within its kind**, so each kind begins at 0. The order of a card is its warm-ups and
    then its working sets, and one function says it for the database and the commands (`inPlaceOrder`,
    `packages/shared/src/exercise/place-order.ts`). So a warm-up that comes or goes moves no working set, and the third
    working set of the last time is still the third of the program.
  - **The plan of a set is not stored** (owner, 26 Dec 2026). A finished workout keeps the sets that were
    not done of an exercise that was begun, as rows like the done ones, so «не сделано: 3» is counted from
    them; an exercise without a done set is not kept (requirements 5.5), one with a warm-up alone done is. A warm-up that
    was not done is not kept: it says nothing in the history, and the next time takes over the done ones only. The hint of requirements 5.2
    «Подсказка прогрессии» compares the last time with the program as it is now (`offeredWeight`,
    `packages/shared/src/program/weight-hint.ts`).
  - **A card without a place** is an exercise taken out of the running workout with done sets (requirements 5.5;
    owner, 27 Dec 2026). It is not shown, its turn never comes and nothing changes it, and its done sets count for
    the workout as any others. The empty place says all of it, so there is no column for it; one predicate reads
    it (`isStanding`, `packages/shared/src/model/workout.ts`). The finish gives it a place, so no finished workout
    has such a card: that is the rule of the finish, as the places are, and not of the tables.
  - **A card says which time in the history its numbers were taken from** (`numbersFrom`; owner, 27 Dec 2026):
    the best, the last, or none. It says where they began and not that they are still those: a number changed
    since leaves it. The menu marks the choice by it (requirements 5.5), and nothing else reads it. None is
    «Как в программе» on a card whose exercise the program still has, so the choice needs no value of its own. A
    finished workout keeps it as it was.
  - **A card names the exercise of the program it was made of** (`programExerciseId`; owner, 31 Dec 2026), the row of
    `program_exercises`, as a workout names its program workout: the id is no reference, so a delete in the program is
    neither refused nor changes the card, and a finished workout keeps it. One that was added by hand, or came in place
    of another, names none here. By it an exercise that stands twice in a program workout has two last times, and a card
    finds what the program says of it now ("Statistics"; `programRowOf`,
    `packages/shared/src/program/program-start.ts`).
  - **One that came in place of an exercise of the program names that one** (`replacedProgramExerciseId`; owner, 31 Dec
    2026), by an id of the same kind. Replaced again, it hands the id on, so A by B by C says that C stands for A. In
    place of an exercise that was added by hand it is empty, and a card never has both ids: the tables refuse it. The
    finish reads it ("The exercises of a workout against its program"), and a finished workout keeps it.
  - **The hint of more weight is answered once** (`isWeightHintAnswered`; requirements 5.2; owner, 31 Dec 2026), by
    «Взять 105 кг» or by «✕»: that it was cannot be told from the sets, and a killed app must not ask again. Only a card
    that was made of an exercise of the program has the mark.
  - **A superset is one mark on a card** (requirements 5.6; owner, 27 Dec 2026): that it goes with the exercise
    before it (`isWithPrevious`). Nothing else of a superset is stored: which exercises it has, their letters,
    the rounds left and the turn are counted from the mark, the places and the sets
    (`packages/shared/src/workout/superset.ts`). The first exercise and one without a place have none before
    them, so the tables refuse the mark there. That no superset is torn or has one exercise is the commands'
    rule (`commands.md`, "The exercises of a workout move as blocks"). A finished workout keeps the mark as it
    was, and the history reads the exercises one by one, without it.
  - The places of the cards and of the sets are not unique in the tables: they are the commands' rule
    (`commands.md`, "Cards stay at positions 0..n-1").
- **The exercises of a workout against its program** (requirements 3.2 «Состав в программу», 5.5; owner, 31 Dec 2026) are
  compared by one function (`lineupOf`, `packages/shared/src/program/lineup.ts`): the line of the finish sheet says its
  changes and the finish writes its exercises, so neither says or does what the other does not. Nothing of a difference is
  stored. The program is what it is at that moment, and of the workout every exercise with a place counts, also without a
  done set.
  - An exercise that the program has keeps its row there, with all that differs, wherever it came from: first by the row
    it was made of, then by the one it came in place of when that is the same exercise, then by a row of the same exercise
    that is left. So taken out and put in again, or replaced and replaced back, it is no change. Only then a row that none
    keeps is the one an exercise replaced, a new one or one that the program has: «A → B». When that row is kept by another
    one, a new exercise was added. One that was replaced with a done set stays in the workout beside the one that came, and
    is not in the program any more.
  - Supersets are compared by who is in them, one that came standing for the one it replaced, so a replacement alone is no
    change of a superset, and another order inside one is only another order.
  - An exercise that went to the archive during the workout does not enter a program (requirements 4.9): the one it
    replaced stays there, and one that was only added is left out. Neither is said. One that the program has stays.
- **A program is a row and its workouts are rows** (`programs`, `program_workouts`;
  `packages/shared/src/model/program.ts`; owner, 29 Dec 2026). Each has its name, as the user typed it or as
  the app gave it in the language of that moment, and its place in its list. A deleted program takes its
  workouts with it (requirements 6.1), and a deleted workout its exercises.
  - **What a program is now is one column, `status`** (`PROGRAM_STATUS`; owner, 31 Dec 2026): active, idle or in the
    archive. The three exclude each other, so a program that is active and in the archive cannot be written. Nothing
    else is stored for the archive (requirements 6.1): the program is kept whole, no time of it is shown, and its
    `position` stays its place among all programs, those of the archive included, so it comes back at its earlier place.
    A future order of the programs that are shown keeps the turns of the archived ones. Which are outside the
    archive says one function (`programsOutsideArchive`, `packages/shared/src/program/programs.ts`).
  - **Which is active and which is next are marks** on the rows themselves (`status`, `isNext`), never a
    column of a parent that names its child: two tables that name each other would need an order of writes and
    of deletes. The tables refuse a second active program and a second next workout of one program
    (`oneWhile` in `TABLE_FACTS`). That there is one whenever there is a program is the commands' rule
    (`commands.md`, "One program is active and each has a next workout"): no check of a row sees other rows.
  - **What was done in the round is a mark too** (`isDoneInRound`; owner, 31 Dec 2026), of each program its own, so
    another active program changes no round. It is not counted from the history: a new round begins by «Следующая», which
    the user moves and the history does not know. That a workout was passed over is not stored: it stands before
    «Следующая» and is not done (`roundPlacesOf`, `packages/shared/src/program/programs.ts`). When a mark is written
    and when all go: `commands.md`, "A workout ends in one of two ways".
  - **History does not hang on a program.** The id a workout keeps of its program workout ("A workout is a row",
    «What it is called and what it was started from») is no reference: a delete of the program is neither refused by a
    workout, running or finished, nor changes it.
- **Programs store differences only.** An exercise of a program workout is a row (`program_exercises`) that names
  the exercise as "A catalog exercise is referred to directly" says, its place and the mark of a superset, the same
  one as on a card (`packages/shared/src/model/superset-mark.ts`), and stores only what differs from the library
  (requirements 3.2, 6.3; owner, 29 Dec 2026). A finished workout names the program workout it
  started from by its permanent id, never by name (requirements 3.2 «История»).
  - **What may differ** (`programDifferencesShape`, `packages/shared/src/model/program.ts`): the units, the weight
    step, the set timer, the rest and the equipment, each a column of the row, and the sets, which are rows of their
    own (`program_exercise_sets`). An empty column is "as in the library". The sets are one difference together: all of
    them are the program's or none. A flag says that the equipment differs, as in the edits of a catalog exercise,
    since a program may also have none where the library has one.
  - **The library and the differences are joined in one place**, `exerciseInProgram` and `setsInProgram`, and what
    differs is said in one, `programDifferencesOf` (all in `packages/shared/src/program/program-exercise.ts`). The first
    lays a layer over an exercise by the function that lays the user's edits over the catalog (`laidOver`,
    `packages/shared/src/exercise/laid-over.ts`). So a change of the library is in every program at once and writes
    nothing to it, and no screen asks what a column of the row says.
  - **A save in a program changes only what the user changed in the form**. A part the form still shows as it was
    opened keeps what its row had, also when the library came to the same value since, and a save of the library
    takes no value either: the user chose it there. A part the user changed to what the library has is no difference,
    is not stored, and follows the library from then on. «Взять настройки из библиотеки» and a save leave nothing of
    the program's own, what waits (below) too. The parts are each unit, the timer, the rest, the step, the equipment
    and the sets together. Two values are compared as they apply: «Как в приложении» in kilograms and a chosen
    kilogram are one, a step is compared with the one the exercise would have there without a step of the program's,
    and the sets as they are read in the units of the program. Own sets with a number the exercise may not hold, which
    a catalog update or a restored file may leave, are the one thing not kept: they are saved as the form shows them.
  - **A number of the program says what it was typed as**: a set keeps the unit of its weight and of its distance, as
    every set does, so a change of the units in the library changes how it is read and not what is stored. A step says
    nothing in another unit than its own: while the exercise is in the other one, the program's step waits in its row
    and the library's applies. It waits through a save too, until the user chooses a step or a unit there.
  - **Only what the exercise does not have any more is taken from a program** (requirements 3.2 «Тип в истории»;
    owner, 29 Dec 2026; `differencesLeft`, `packages/shared/src/program/differences-left.ts`). Another type in the
    library takes the sets, which are the library's then, and the settings the new type does not have; the others
    stay. A field that cardio records no more takes its number from every set, and the rest of them stays with the
    program; when no set has a number then, the sets are the library's again. The unit of a distance and the timer
    wait in the row until the field is back, through a save in the program too.
  - The differences go with the row: a deleted program, program workout or own exercise takes them, and their
    «Отменить» brings back the very rows. A finished workout has a copy of what its cards began with ("A workout is a
    row") and names neither.
- **The rest before a set is a fact of the set**, stored with it as requirements 5.3
  «Что записывается» says, never a statistic: its whole seconds, and whether it is «примерно». Only a done
  set has one. None is one fact for every reason (the first set, the timer off, a clock set back). The
  planned rest stands on the card, which keeps what it entered with as it keeps its units. The rest that
  runs is a row of its own that is not of the user's history (`workout-screen.md`, "One current timer").
  Only a planned rest has a most (`restSecondsSchema`; owner, 27 Dec 2026): «+15 с» moves the one that runs past
  it, and the one that was taken is stored as long as it was.
- **The exercise note is a library field** (requirements 2.3); there is no workout note or note
  per workout card in the first version (requirements 9).
- **The number of workouts of an exercise is a statistic** (owner, 23 Dec 2026; requirements 3.2):
  it is counted from the history and stored in no row. Whether an own exercise may be deleted
  (requirements 4.7) is the same question, so `countFinishedWorkouts` of the read model answers both,
  for the command and once for the form when it opens (`apps/mobile/src/lib/store/history-reader.ts`).
- **A user merge** (requirements 4.10): every card and program workout that named the duplicate then
  names the chosen exercise, by its catalog entry or its own row (above); a past, running or program
  workout that had both keeps both cards, both naming the chosen exercise. «Отменить» gives back
  exactly the references there were (step 15).
- **An own exercise is one row and its sets are rows of their own** (`exercises`, `exercise_sets`;
  their fields: `packages/shared/src/model/exercise.ts`). An empty value is null, and an empty
  setting follows what applies without it, resolved in one place
  (`packages/shared/src/exercise/exercise-settings.ts`): the units and the rest follow the app's
  settings, the weight step the equipment, and the set timer runs as planned. A rest of 0 is a
  value. The sides (`sides`) are together until the user says another: null is that nothing was chosen, a choice
  wins over what applies without it, and a choice equal to that is stored as null (`chosenSides`, the same file).
  So the catalog may say it later, and the edits need no flag for it. The chosen and the own weight step carry the unit they are in and say nothing in the other
  one, so an exercise that follows the app's unit never reads a step of kilograms as pounds. The own
  step and the own equipment stay on the row while another one is chosen; a flag says which is used.
  A set keeps the unit of its weight and of its distance, and whether the user changed it by itself
  (requirements 4.6). The settings and the planned values are shapes of their own
  (`exerciseSettingsShape`, `plannedSetShape`), which the row of the user's edits of a catalog
  exercise reuses.
- **The edits of a catalog exercise are a row of differences** (`exercise_edits`,
  `packages/shared/src/model/exercise-edits.ts`), with sets of their own (`exercise_edit_sets`) that are
  one edit together: all of them are there once the user changed any, none before. An empty field is not
  edited. Where the catalog itself has a value, the user can also take it away, so a flag on the row
  says that the group, the equipment or what cardio records is edited, to a value or to none; the
  settings the catalog says nothing of need no flag. A name the user gave is one text for every
  language; one they did not is the catalog's in the language of the app. So a change of the catalog
  reaches everything the user did not edit.
- **The archive of exercises is rows of its own** (owner, 23 Dec 2026; requirements 4.9): `archived_exercises`
  (`packages/shared/src/model/archived-exercise.ts`) has a row for each exercise that is in the archive,
  of the catalog or an own one, and to bring one back deletes its row. The row names the exercise as a
  card does (`packages/shared/src/model/named-exercise.ts`). It is not a column of `exercise_edits`: their
  row is written whole by every save, and an archived exercise need not be edited. The row stores no
  time of its own, since no requirement shows one. An own
  exercise goes there instead of being deleted once it has a finished workout (owner, 26 Dec 2026), and
  is not deleted while it is there: the reference to it is NO ACTION. The library leaves the archive out in one place, `libraryIn`
  (`apps/mobile/src/features/library/lib/library.ts`), of an exercise by itself and of a whole group:
  the tiles, the counts, the types, the groups, the search and «Возможно, это» read it. Why an exercise
  is in the archive is said by `archiveOf` beside it, and the form that is only looked at asks it.
- **The catalog and the edits are joined in one place**, `exerciseAsEdited`
  (`packages/shared/src/exercise/catalog-edits.ts`): the library, the search and the form read an
  exercise from it, and no screen or query joins the two itself. The same file owns what counts as an
  edit (`catalogEditsOf`; requirements 4.7 «Сбросить свои правки»). While the catalog's group of an
  exercise is in the archive, "without a group" is no edit of it (`hasCatalogEdits`), and is one again
  once the group is back. A field that is as the form was
  opened with it stays what it was before, edited or not, without a comparison: the catalog may have
  caught up with an edit since, and a name may be the catalog's name of another language.
- **An own exercise holds only what its type records** (requirements 2.1, 2.3), and a cardio exercise
  only what its chosen fields do: `recordedForm`, `packages/shared/src/exercise/recorded-form.ts`. The
  open form may hold more, so a choice taken back finds the values that were there; the save leaves the
  rest out and the command refuses it. A number of a recorded field is never left out, only refused when
  it is out of its bounds. What cardio records is a flag per field, the same columns on a
  catalog entry and on an own exercise (`packages/shared/src/model/cardio-fields.ts`); no flag set means
  nothing of its own, which an own cardio exercise may not be. Between two columns the tables keep
  `ROW_RULES` only; what a type records is the command's.
- **Bounds** of a weight, a step, a distance, repetitions, a time, the number of sets and a note:
  requirements 2.3, named in `packages/shared/src/model/exercise-constants.ts`; of a number that has
  a unit, per unit, in `measure-bounds.ts` beside it. A value beyond one is refused, never clamped.
  The bound of the number's own unit, and of an added weight, is the command's (`weightBoundsOf`,
  `packages/shared/src/exercise/exercise-type.ts`); the column alone does not know the unit and
  holds the most of any. A conversion rounds to the nearest multiple of the step within the bound
  (of a distance: 0.1), so a number that fits still fits after a change of the unit (requirements
  2.3).

## Deletes

- **The delete of an exercise never cascades into programs, workouts or history.** A reference from
  a program or a card of a workout (running, finished or a draft) to `exercises` is NO ACTION, so
  the database refuses a delete that missed one, past the screen too. A row that is a
  part of another one goes with it (a set with its exercise or its card, a card with its workout),
  and the command still names every one of them (`commands.md`, "Apply seam").
- **Archive, not delete,** for catalog exercises, own exercises with workouts and groups
  (requirements 4.7, 4.9; how it is stored: "The archive of exercises is rows of its own"). Catalog rows are retired,
  never deleted. A program has both (requirements 6.1; its archive: "A program is a row and its workouts are rows"), and
  is not deleted from the archive.
- **Everything else is deleted for real**: an own exercise without workouts, a program, a
  program workout, a workout, a set, a body-weight entry (requirements 4.7, 6.1, 6.2, 7.1; which
  of them have an "Undo" or a sheet: requirements 1 and those sections). Where an "Undo"
  follows, the inverse brings the rows back (`commands.md`, "Restore = the same create
  command"); there is no trash and no soft delete.

## Statistics

- **The phone computes every statistic from the recorded sets** (CLAUDE.md, "Who owns what"): the
  graphs, the records, «Лучший раз», the «Рекорд» mark, the durations, the number of workouts. No
  total is stored, so an edit of an old workout changes every number at once. A slow query is made
  faster; no second store of totals is built (step 13).
- **One owner per formula** (the measure of each type, the estimated maximum, the week, the
  average), whichever screen or period asks for it, paid or not (requirements 7.3, 8.2). The calculation of
  «Лучший раз» is built in step 5b, for the start values, and reused in 13v. The measure of a set is
  `mainMeasureOf` and which measure a type has `mainMeasureNameOf`, for the texts too
  (`packages/shared/src/exercise/main-measure.ts`); which times count, which is the best
  and which the last is `pastTimesOf` (`packages/shared/src/workout/past-times.ts`). The measure stays one number, which
  a «Рекорд» compares (the exception, the first time without help: requirements 7.3); which of several sets is the
  strongest, with the repetitions of an equal maximum and the sets with help, only `strongestOf` says
  (`main-measure.ts`), over all the sets it is given: for «Лучший раз» those of the times
  that are compared (`bestAndLastOf`, `past-times.ts`). The database only finds
  the sets of an exercise (`getPastSets` of the read model): no formula is written in SQL, and of an order
  only the last day of equal sets (`getDifferentSets`, below).
- **The best over all time is the strongest set with the day it was done last** (requirements 5.2; owner, 31 Dec 2026:
  of equal sets the latest day, today included): `strongestDated`, `packages/shared/src/workout/strongest-set.ts`. For it the
  database gives each different set once (`getDifferentSets` of the read model, `DIFFERENT_SET`): the done working ones under the
  type the card has, with the last day of each, so ten years of an exercise are about a hundred rows. Which of them is the
  strongest is said by `strongestOf` alone. The sets of the running workout are compared with that one set in memory, of every
  card of the exercise there, one that was taken out with done sets too: they stay in the history. What a screen shows of an
  estimated maximum, and the numbers of «Как считается», is `maximumShown` (`main-measure.ts`).
- **The times of an exercise of a program are those of its program workout** (requirements 3.2 «Прошлый раз», 5.5;
  owner, 31 Dec 2026; `pastTimesInProgram`, the same file, over `getPastSetsOfProgramWorkout`): of the finished
  workouts that were started from it, by its id, the last one in which the exercise was done, also when it was skipped
  since. In each the card made of the same row of the program counts; without one the first of the others with that
  exercise, but never a card of another row the program has now. «Лучший раз» there is the best of the same times.
  The day «Сегодня» names is the last one of the program workout, whichever of its exercises were done (`lastDaysOf`,
  the same file).
- **A warm-up is in no number of the times** (requirements «5.2а»): a time is a card with a done working set, and only
  those sets are of it. The warm-up of today is read beside them (`PastTimes.warmUp`, the same file) and may be of another
  workout: the last one in which a set of the exercise was done; in a program the last one of the program workout,
  whether the exercise was done in it or not, so one that was skipped or left out has none the next time. Which sets are of which
  kind one place says for every rule (`packages/shared/src/workout/set-kinds.ts`).
- **«История» reads what it shows, a piece at a time** (requirements 7.1;
  `apps/mobile/src/lib/store/past-workouts.ts`): how long the history is and its first day, the workouts of a month, a page
  of the list, one workout whole. Nothing of it is kept: a screen reads when it opens, and again when
  `useHistoryVersion` gives another number. That number changes wherever what was read of the past is forgotten
  (`forgetHistory`, `history-reader.ts` beside it), so no caller has to tell a screen. What «Сегодня» and a running workout
  show of the remembered past follows the same number, in one place (`useShownHistory`, beside it), for a delete or a
  correction of a past workout changes nothing else they look at. A history that cannot be read is an answer of its own,
  never an empty one; a month that cannot be read keeps its name and ‹ ›, so the others stay in reach.
  - Which of two workouts is the later says one list of fields, for the code and for the query (`HISTORY_ORDER`,
    `packages/shared/src/workout/history-order.ts`): the day, the start, the id. The next page begins after the place of the
    last workout that is shown and not at a number, so one deleted meanwhile leaves no other out.
  - A list that was scrolled reads as many workouts again as it shows when the history changes, in one reading, so a delete
    and its «Отменить» do not take the user back to its first page (`useHistoryPages`,
    `apps/mobile/src/features/history/hooks/use-history-pages.ts`).
  - The workouts are looked through without an index of the day: over ten years of them, 1972 rows, a page takes about 1.5 ms on a
    computer. An index would be a change of the tables, and comes only when a phone needs it.
- **The duration over a period** (requirements 7.1; `durationsOf`, `packages/shared/src/workout/duration.ts`) is of the finished
  workouts that have one: a workout without an end is in no average, no count and no graph. The average is of the exact seconds
  and is rounded once, when it is shown, by the same rounding as one workout (`wholeMinutes`, `running-time.ts` beside it), so it
  may differ from the average of the minutes that are seen. Two averages are «столько же» when they are shown alike. The database
  gives the rows of the days and nothing counted.
  - Two workouts of one day stand apart in the graph, in their order and before the next day (`placesByDay`,
    `apps/mobile/src/features/history/lib/places-by-day.ts`). The scale of the values at its side never goes below the least
    difference that is written, so equal workouts have a line and no value is there twice (`graphPlaces`,
    `apps/mobile/src/components/ui/graph-places.ts`).
- **A period is days of the phone** (requirements 7.1; `packages/shared/src/workout/period.ts`). «Месяц» and «Год» end today, and
  the one before is as long and ends the day before it begins. A calendar year ends on 31 December, the one it is now too, and the
  one before is the whole year before. «Всё время» is every day, and has none before it.
  The chosen calendar year is kept as «the one it is now» until ‹ is tapped, so at New Year the screen goes on with the new one.
- **Numbers are exact until they are shown.** What is converted, compared and rounded, and when:
  requirements 3.2 «Единицы». An empty value is not counted (requirements 7.3).
- **A workout belongs to the day it was done**, not to the day it was recorded (requirements 7.1); it is
  stored ("A workout keeps its local day").
- **The draft of a past workout and the running one are in no statistic** (requirements 7.1).
