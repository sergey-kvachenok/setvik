// What the pure appliers refuse a command with.

export const REFUSAL_REASON = {
  SettingsNotFound: 'settings_not_found',
  ExerciseNotFound: 'exercise_not_found',
  ExerciseExists: 'exercise_exists',
  CatalogExerciseNotFound: 'catalog_exercise_not_found',
  NothingEdited: 'nothing_edited',
  /** The edits are no longer what the command to undo left. */
  EditsChanged: 'edits_changed',
  ExerciseArchived: 'exercise_archived',
  ExerciseNotArchived: 'exercise_not_archived',
  /** An own exercise of a finished workout is archived, never deleted. */
  ExerciseHasHistory: 'exercise_has_history',
  GroupNotFound: 'group_not_found',
  GroupExists: 'group_exists',
  GroupArchived: 'group_archived',
  GroupNotArchived: 'group_not_archived',
  PlaceIdMissing: 'place_id_missing',
  WorkoutNotFound: 'workout_not_found',
  WorkoutFinished: 'workout_finished',
  WorkoutExists: 'workout_exists',
  /** Only a workout of the history is deleted, repeated or run again. */
  WorkoutRuns: 'workout_runs',
  /** Only the last workout of the history runs again, and only when its end is known. */
  WorkoutOver: 'workout_over',
  /** It waits for «Продолжить», «Завершить» or «Отменить тренировку». */
  WorkoutPaused: 'workout_paused',
  /** Without a done set a workout does not go to the history. */
  WorkoutNothingDone: 'workout_nothing_done',
  WorkoutCardExists: 'workout_card_exists',
  WorkoutCardNotFound: 'workout_card_not_found',
  /** The two exercises are of one superset already. */
  ExercisesTogether: 'exercises_together',
  /** The exercise to leave a superset is in none. */
  ExerciseAlone: 'exercise_alone',
  WorkoutSetNotFound: 'workout_set_not_found',
  WorkoutSetExists: 'workout_set_exists',
  /** The set is done; or, of a workout to cancel, one of its sets. */
  WorkoutSetDone: 'workout_set_done',
  /** In the history only a done set is corrected or deleted. */
  WorkoutSetNotDone: 'workout_set_not_done',
  /** A number of the set the exercise records is empty. */
  WorkoutSetIncomplete: 'workout_set_incomplete',
  /** The card has as many working sets as it may. */
  WorkoutSetsFull: 'workout_sets_full',
  /** The only working set of a card stays. */
  WorkoutSetOnly: 'workout_set_only',
  /** The exercise has a warm-up, a working set of it is done, or its type has none. */
  WarmUpNotOffered: 'warm_up_not_offered',
  /** The weight of the first working set leaves none for a warm-up. */
  WarmUpTooLight: 'warm_up_too_light',
  /** The timer of another exercise runs, so this one is only to be looked at. */
  WorkoutCardLocked: 'workout_card_locked',
  /** Another set of the exercise runs. */
  WorkoutSetLocked: 'workout_set_locked',
  /** The set runs: it is stopped before it goes, starts again or gets another planned time. */
  WorkoutSetRuns: 'workout_set_runs',
  /** More weight was taken on the exercise already, or was not wanted. */
  WeightHintAnswered: 'weight_hint_answered',
  /** A set with a time is done by its timer, never by «Готово». */
  WorkoutSetTimed: 'workout_set_timed',
  /** The rest the gesture is about does not run any more. */
  RestNotFound: 'rest_not_found',
  /** The set to end does not run any more. */
  TimedSetNotFound: 'timed_set_not_found',
  /** The timer the gesture is about does not run any more. */
  TimerNotFound: 'timer_not_found',
  ProgramNotFound: 'program_not_found',
  ProgramExists: 'program_exists',
  /** The program to make active is active already. */
  ProgramActive: 'program_active',
  /** The program is in the archive: it is brought back before anything else is done with it. */
  ProgramArchived: 'program_archived',
  ProgramNotArchived: 'program_not_archived',
  /** The only program outside the archive is neither deleted nor put there. */
  ProgramOnly: 'program_only',
  ProgramWorkoutNotFound: 'program_workout_not_found',
  ProgramWorkoutExists: 'program_workout_exists',
  /** The workout to make next is next already. */
  ProgramWorkoutNext: 'program_workout_next',
  /** A workout of a program without an exercise is not begun. */
  ProgramWorkoutEmpty: 'program_workout_empty',
  /** The only workout of a program is not deleted. */
  ProgramWorkoutOnly: 'program_workout_only',
  ProgramExerciseNotFound: 'program_exercise_not_found',
  ProgramExerciseExists: 'program_exercise_exists',
  /** The exercise records no such number, or not in these bounds; the same of a weight step. */
  ValueNotRecorded: 'value_not_recorded',
  /** A new order names each of what it orders once: one is named again, or not at all. */
  OrderNamesTwice: 'order_names_twice',
  OrderLeavesOut: 'order_leaves_out',
  /** An order of the exercises that takes a superset apart, or puts it in another order. */
  OrderTearsSuperset: 'order_tears_superset',
  /** Sets the exercise does not record, or the group of an exercise that has none. */
  InvalidPayload: 'invalid_payload',
  /** A second running workout. */
  ActiveWorkoutExists: 'active_workout_exists',
} as const;
export type RefusalReason = (typeof REFUSAL_REASON)[keyof typeof REFUSAL_REASON];
