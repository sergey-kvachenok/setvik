import type { ImplementedKind } from '../payloads';
import { COMMAND_KIND } from '../vocabulary';
import {
  applyArchiveExercise,
  applyRearchiveExercise,
  applyUnarchiveExercise,
} from './apply-archive';
import {
  applyResetCatalogExercise,
  applyRestoreCatalogExercise,
  applySaveCatalogExercise,
} from './apply-catalog-edits';
import { applyDeleteExercise, applyRestoreExercise } from './apply-delete-exercise';
import { applyDeleteWorkout, applyRestoreDeletedWorkout } from './apply-delete-workout';
import {
  applyCreateExercise,
  applySaveExercise,
  applyUndoSaveExercise,
} from './apply-exercise-form';
import {
  applyArchiveGroup,
  applyCreateGroup,
  applyOrderGroups,
  applyRenameGroup,
  applyUnarchiveGroup,
} from './apply-groups';
import {
  applyAddPastSet,
  applyDeletePastSet,
  applyEditPastSet,
  applyRestorePastExercise,
  applyRestorePastSet,
} from './apply-past-sets';
import {
  applyAddProgramExercise,
  applyJoinProgramSuperset,
  applyLeaveProgramSuperset,
  applyOrderProgramExercises,
  applyRemoveProgramExercise,
  applyReplaceProgramExercise,
  applyRestoreProgramExercise,
  applyUndoJoinProgramSuperset,
} from './apply-program-exercises';
import {
  applyAddProgramWorkout,
  applyDeleteProgramWorkout,
  applyMakeProgramWorkoutNext,
  applyOrderProgramWorkouts,
  applyRenameProgramWorkout,
  applyRestoreProgramWorkout,
} from './apply-program-workouts';
import { applySaveProgramExercise } from './apply-program-differences';
import {
  applyActivateProgram,
  applyArchiveProgram,
  applyCreateProgram,
  applyDeleteProgram,
  applyRenameProgram,
  applyRestoreProgram,
  applyUnarchiveProgram,
} from './apply-programs';
import { applyTakeReadyProgram, applyUndoTakeReadyProgram } from './apply-ready-program';
import type { Applier } from './apply-result';
import { applyEndRest, applyMoveRestEnd, applyStopTimerChain } from './apply-rest';
import { applyJoinSuperset, applyLeaveSuperset, applyUndoJoinSuperset } from './apply-supersets';
import {
  applyChangeWorkoutTimerMode,
  applyDropTimedSet,
  applyEndTimedSet,
  applyStartTimedSet,
} from './apply-timed-set';
import { applyReopenWorkout } from './apply-reopen-workout';
import { applyResumeWorkout } from './apply-resume-workout';
import { applyUpdateSettings } from './apply-update-settings';
import {
  applyRepeatWorkout,
  applyStartProgramWorkout,
  applyStartWorkout,
} from './apply-start-workout';
import {
  applyHideWeightHint,
  applyRaiseWorkoutWeights,
  applyUndoRaiseWorkoutWeights,
} from './apply-weight-hint';
import {
  applyAddWorkoutExercise,
  applyChangeWorkoutWeightStep,
  applyTakeWorkoutNumbers,
} from './apply-workout';
import {
  applyOrderWorkoutExercises,
  applyRemoveWorkoutExercise,
  applyReplaceWorkoutExercise,
  applyRestoreWorkoutExercise,
} from './apply-workout-cards';
import { applyChangeWorkoutSides, applyUndoChangeWorkoutSides } from './apply-workout-sides';
import { applyCancelWorkout, applyFinishWorkout, applyRestoreWorkout } from './apply-workout-end';
import {
  applyAddWarmUp,
  applyAddWorkoutSet,
  applyCompleteWorkoutSet,
  applyDeleteWorkoutSet,
  applyEditWorkoutSet,
  applyRestoreWorkoutSet,
} from './apply-workout-sets';

/** Applier per implemented kind; the mapped type refuses a kind without one. */
export const APPLIERS: { readonly [K in ImplementedKind]: Applier<K> } = {
  [COMMAND_KIND.UpdateSettings]: applyUpdateSettings,
  [COMMAND_KIND.CreateExercise]: applyCreateExercise,
  [COMMAND_KIND.SaveExercise]: applySaveExercise,
  [COMMAND_KIND.UndoSaveExercise]: applyUndoSaveExercise,
  [COMMAND_KIND.DeleteExercise]: applyDeleteExercise,
  [COMMAND_KIND.RestoreExercise]: applyRestoreExercise,
  [COMMAND_KIND.SaveCatalogExercise]: applySaveCatalogExercise,
  [COMMAND_KIND.ResetCatalogExercise]: applyResetCatalogExercise,
  [COMMAND_KIND.RestoreCatalogExercise]: applyRestoreCatalogExercise,
  [COMMAND_KIND.ArchiveExercise]: applyArchiveExercise,
  [COMMAND_KIND.UnarchiveExercise]: applyUnarchiveExercise,
  [COMMAND_KIND.RearchiveExercise]: applyRearchiveExercise,
  [COMMAND_KIND.CreateGroup]: applyCreateGroup,
  [COMMAND_KIND.RenameGroup]: applyRenameGroup,
  [COMMAND_KIND.ArchiveGroup]: applyArchiveGroup,
  [COMMAND_KIND.UnarchiveGroup]: applyUnarchiveGroup,
  [COMMAND_KIND.OrderGroups]: applyOrderGroups,
  [COMMAND_KIND.StartWorkout]: applyStartWorkout,
  [COMMAND_KIND.StartProgramWorkout]: applyStartProgramWorkout,
  [COMMAND_KIND.RepeatWorkout]: applyRepeatWorkout,
  [COMMAND_KIND.ReopenWorkout]: applyReopenWorkout,
  [COMMAND_KIND.ResumeWorkout]: applyResumeWorkout,
  [COMMAND_KIND.FinishWorkout]: applyFinishWorkout,
  [COMMAND_KIND.CancelWorkout]: applyCancelWorkout,
  [COMMAND_KIND.RestoreWorkout]: applyRestoreWorkout,
  [COMMAND_KIND.DeleteWorkout]: applyDeleteWorkout,
  [COMMAND_KIND.RestoreDeletedWorkout]: applyRestoreDeletedWorkout,
  [COMMAND_KIND.EditPastSet]: applyEditPastSet,
  [COMMAND_KIND.AddPastSet]: applyAddPastSet,
  [COMMAND_KIND.DeletePastSet]: applyDeletePastSet,
  [COMMAND_KIND.RestorePastSet]: applyRestorePastSet,
  [COMMAND_KIND.RestorePastExercise]: applyRestorePastExercise,
  [COMMAND_KIND.AddWorkoutExercise]: applyAddWorkoutExercise,
  [COMMAND_KIND.RemoveWorkoutExercise]: applyRemoveWorkoutExercise,
  [COMMAND_KIND.ReplaceWorkoutExercise]: applyReplaceWorkoutExercise,
  [COMMAND_KIND.RestoreWorkoutExercise]: applyRestoreWorkoutExercise,
  [COMMAND_KIND.OrderWorkoutExercises]: applyOrderWorkoutExercises,
  [COMMAND_KIND.JoinSuperset]: applyJoinSuperset,
  [COMMAND_KIND.UndoJoinSuperset]: applyUndoJoinSuperset,
  [COMMAND_KIND.LeaveSuperset]: applyLeaveSuperset,
  [COMMAND_KIND.TakeWorkoutNumbers]: applyTakeWorkoutNumbers,
  [COMMAND_KIND.RaiseWorkoutWeights]: applyRaiseWorkoutWeights,
  [COMMAND_KIND.UndoRaiseWorkoutWeights]: applyUndoRaiseWorkoutWeights,
  [COMMAND_KIND.HideWeightHint]: applyHideWeightHint,
  [COMMAND_KIND.ChangeWorkoutWeightStep]: applyChangeWorkoutWeightStep,
  [COMMAND_KIND.ChangeWorkoutTimerMode]: applyChangeWorkoutTimerMode,
  [COMMAND_KIND.ChangeWorkoutSides]: applyChangeWorkoutSides,
  [COMMAND_KIND.UndoChangeWorkoutSides]: applyUndoChangeWorkoutSides,
  [COMMAND_KIND.AddWorkoutSet]: applyAddWorkoutSet,
  [COMMAND_KIND.AddWarmUp]: applyAddWarmUp,
  [COMMAND_KIND.EditWorkoutSet]: applyEditWorkoutSet,
  [COMMAND_KIND.CompleteWorkoutSet]: applyCompleteWorkoutSet,
  [COMMAND_KIND.DeleteWorkoutSet]: applyDeleteWorkoutSet,
  [COMMAND_KIND.RestoreWorkoutSet]: applyRestoreWorkoutSet,
  [COMMAND_KIND.StartTimedSet]: applyStartTimedSet,
  [COMMAND_KIND.EndTimedSet]: applyEndTimedSet,
  [COMMAND_KIND.DropTimedSet]: applyDropTimedSet,
  [COMMAND_KIND.MoveRestEnd]: applyMoveRestEnd,
  [COMMAND_KIND.EndRest]: applyEndRest,
  [COMMAND_KIND.StopTimerChain]: applyStopTimerChain,
  [COMMAND_KIND.CreateProgram]: applyCreateProgram,
  [COMMAND_KIND.TakeReadyProgram]: applyTakeReadyProgram,
  [COMMAND_KIND.UndoTakeReadyProgram]: applyUndoTakeReadyProgram,
  [COMMAND_KIND.RenameProgram]: applyRenameProgram,
  [COMMAND_KIND.ActivateProgram]: applyActivateProgram,
  [COMMAND_KIND.ArchiveProgram]: applyArchiveProgram,
  [COMMAND_KIND.UnarchiveProgram]: applyUnarchiveProgram,
  [COMMAND_KIND.DeleteProgram]: applyDeleteProgram,
  [COMMAND_KIND.RestoreProgram]: applyRestoreProgram,
  [COMMAND_KIND.AddProgramWorkout]: applyAddProgramWorkout,
  [COMMAND_KIND.OrderProgramWorkouts]: applyOrderProgramWorkouts,
  [COMMAND_KIND.RenameProgramWorkout]: applyRenameProgramWorkout,
  [COMMAND_KIND.MakeProgramWorkoutNext]: applyMakeProgramWorkoutNext,
  [COMMAND_KIND.DeleteProgramWorkout]: applyDeleteProgramWorkout,
  [COMMAND_KIND.RestoreProgramWorkout]: applyRestoreProgramWorkout,
  [COMMAND_KIND.AddProgramExercise]: applyAddProgramExercise,
  [COMMAND_KIND.RemoveProgramExercise]: applyRemoveProgramExercise,
  [COMMAND_KIND.ReplaceProgramExercise]: applyReplaceProgramExercise,
  [COMMAND_KIND.RestoreProgramExercise]: applyRestoreProgramExercise,
  [COMMAND_KIND.SaveProgramExercise]: applySaveProgramExercise,
  [COMMAND_KIND.OrderProgramExercises]: applyOrderProgramExercises,
  [COMMAND_KIND.JoinProgramSuperset]: applyJoinProgramSuperset,
  [COMMAND_KIND.UndoJoinProgramSuperset]: applyUndoJoinProgramSuperset,
  [COMMAND_KIND.LeaveProgramSuperset]: applyLeaveProgramSuperset,
};
