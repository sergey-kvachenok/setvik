import { COMMAND_KIND } from '../vocabulary';
import {
  archiveExercisePayloadSchema,
  rearchiveExercisePayloadSchema,
  unarchiveExercisePayloadSchema,
} from './archive-exercise';
import {
  catalogEditsPayloadSchema,
  resetCatalogExercisePayloadSchema,
  restoreCatalogExercisePayloadSchema,
} from './catalog-edits';
import { deleteExercisePayloadSchema, restoreExercisePayloadSchema } from './delete-exercise';
import { exerciseFormPayloadSchema } from './exercise-form';
import {
  archiveGroupPayloadSchema,
  createGroupPayloadSchema,
  orderGroupsPayloadSchema,
  renameGroupPayloadSchema,
  unarchiveGroupPayloadSchema,
} from './groups';
import {
  addProgramExercisePayloadSchema,
  joinProgramSupersetPayloadSchema,
  leaveProgramSupersetPayloadSchema,
  orderProgramExercisesPayloadSchema,
  removeProgramExercisePayloadSchema,
  replaceProgramExercisePayloadSchema,
  restoreProgramExercisePayloadSchema,
  saveProgramExercisePayloadSchema,
  undoJoinProgramSupersetPayloadSchema,
} from './program-exercises';
import {
  addProgramWorkoutPayloadSchema,
  deleteProgramWorkoutPayloadSchema,
  makeProgramWorkoutNextPayloadSchema,
  orderProgramWorkoutsPayloadSchema,
  renameProgramWorkoutPayloadSchema,
  restoreProgramWorkoutPayloadSchema,
} from './program-workouts';
import {
  activateProgramPayloadSchema,
  createProgramPayloadSchema,
  deleteProgramPayloadSchema,
  renameProgramPayloadSchema,
  restoreProgramPayloadSchema,
} from './programs';
import {
  endRestPayloadSchema,
  moveRestEndPayloadSchema,
  stopTimerChainPayloadSchema,
} from './rest';
import {
  joinSupersetPayloadSchema,
  leaveSupersetPayloadSchema,
  undoJoinSupersetPayloadSchema,
} from './supersets';
import {
  changeWorkoutTimerModePayloadSchema,
  dropTimedSetPayloadSchema,
  endTimedSetPayloadSchema,
  startTimedSetPayloadSchema,
} from './timed-set';
import { undoSaveExercisePayloadSchema } from './undo-save-exercise';
import { updateSettingsPayloadSchema } from './update-settings';
import {
  addWorkoutExercisePayloadSchema,
  addWarmUpPayloadSchema,
  addWorkoutSetPayloadSchema,
  cancelWorkoutPayloadSchema,
  changeWorkoutSidesPayloadSchema,
  changeWorkoutWeightStepPayloadSchema,
  completeWorkoutSetPayloadSchema,
  deleteWorkoutSetPayloadSchema,
  editWorkoutSetPayloadSchema,
  finishWorkoutPayloadSchema,
  hideWeightHintPayloadSchema,
  orderWorkoutExercisesPayloadSchema,
  raiseWorkoutWeightsPayloadSchema,
  removeWorkoutExercisePayloadSchema,
  replaceWorkoutExercisePayloadSchema,
  restoreWorkoutExercisePayloadSchema,
  restoreWorkoutPayloadSchema,
  restoreWorkoutSetPayloadSchema,
  resumeWorkoutPayloadSchema,
  startProgramWorkoutPayloadSchema,
  startWorkoutPayloadSchema,
  takeWorkoutNumbersPayloadSchema,
  undoChangeWorkoutSidesPayloadSchema,
  undoRaiseWorkoutWeightsPayloadSchema,
} from './workout';

// Payload schema per implemented kind. A kind joins the typed union by one row here and one
// applier in APPLIERS (the type system refuses a missing one), and, when its gesture has an «Отменить»,
// one describer in DESCRIBERS.

export const COMMAND_PAYLOADS = {
  [COMMAND_KIND.UpdateSettings]: updateSettingsPayloadSchema,
  [COMMAND_KIND.CreateExercise]: exerciseFormPayloadSchema,
  [COMMAND_KIND.SaveExercise]: exerciseFormPayloadSchema,
  [COMMAND_KIND.UndoSaveExercise]: undoSaveExercisePayloadSchema,
  [COMMAND_KIND.DeleteExercise]: deleteExercisePayloadSchema,
  [COMMAND_KIND.RestoreExercise]: restoreExercisePayloadSchema,
  [COMMAND_KIND.SaveCatalogExercise]: catalogEditsPayloadSchema,
  [COMMAND_KIND.ResetCatalogExercise]: resetCatalogExercisePayloadSchema,
  [COMMAND_KIND.RestoreCatalogExercise]: restoreCatalogExercisePayloadSchema,
  [COMMAND_KIND.ArchiveExercise]: archiveExercisePayloadSchema,
  [COMMAND_KIND.UnarchiveExercise]: unarchiveExercisePayloadSchema,
  [COMMAND_KIND.RearchiveExercise]: rearchiveExercisePayloadSchema,
  [COMMAND_KIND.CreateGroup]: createGroupPayloadSchema,
  [COMMAND_KIND.RenameGroup]: renameGroupPayloadSchema,
  [COMMAND_KIND.ArchiveGroup]: archiveGroupPayloadSchema,
  [COMMAND_KIND.UnarchiveGroup]: unarchiveGroupPayloadSchema,
  [COMMAND_KIND.OrderGroups]: orderGroupsPayloadSchema,
  [COMMAND_KIND.StartWorkout]: startWorkoutPayloadSchema,
  [COMMAND_KIND.StartProgramWorkout]: startProgramWorkoutPayloadSchema,
  [COMMAND_KIND.ResumeWorkout]: resumeWorkoutPayloadSchema,
  [COMMAND_KIND.FinishWorkout]: finishWorkoutPayloadSchema,
  [COMMAND_KIND.CancelWorkout]: cancelWorkoutPayloadSchema,
  [COMMAND_KIND.RestoreWorkout]: restoreWorkoutPayloadSchema,
  [COMMAND_KIND.AddWorkoutExercise]: addWorkoutExercisePayloadSchema,
  [COMMAND_KIND.RemoveWorkoutExercise]: removeWorkoutExercisePayloadSchema,
  [COMMAND_KIND.ReplaceWorkoutExercise]: replaceWorkoutExercisePayloadSchema,
  [COMMAND_KIND.RestoreWorkoutExercise]: restoreWorkoutExercisePayloadSchema,
  [COMMAND_KIND.OrderWorkoutExercises]: orderWorkoutExercisesPayloadSchema,
  [COMMAND_KIND.JoinSuperset]: joinSupersetPayloadSchema,
  [COMMAND_KIND.UndoJoinSuperset]: undoJoinSupersetPayloadSchema,
  [COMMAND_KIND.LeaveSuperset]: leaveSupersetPayloadSchema,
  [COMMAND_KIND.TakeWorkoutNumbers]: takeWorkoutNumbersPayloadSchema,
  [COMMAND_KIND.RaiseWorkoutWeights]: raiseWorkoutWeightsPayloadSchema,
  [COMMAND_KIND.UndoRaiseWorkoutWeights]: undoRaiseWorkoutWeightsPayloadSchema,
  [COMMAND_KIND.HideWeightHint]: hideWeightHintPayloadSchema,
  [COMMAND_KIND.ChangeWorkoutWeightStep]: changeWorkoutWeightStepPayloadSchema,
  [COMMAND_KIND.ChangeWorkoutTimerMode]: changeWorkoutTimerModePayloadSchema,
  [COMMAND_KIND.ChangeWorkoutSides]: changeWorkoutSidesPayloadSchema,
  [COMMAND_KIND.UndoChangeWorkoutSides]: undoChangeWorkoutSidesPayloadSchema,
  [COMMAND_KIND.AddWorkoutSet]: addWorkoutSetPayloadSchema,
  [COMMAND_KIND.AddWarmUp]: addWarmUpPayloadSchema,
  [COMMAND_KIND.EditWorkoutSet]: editWorkoutSetPayloadSchema,
  [COMMAND_KIND.CompleteWorkoutSet]: completeWorkoutSetPayloadSchema,
  [COMMAND_KIND.DeleteWorkoutSet]: deleteWorkoutSetPayloadSchema,
  [COMMAND_KIND.RestoreWorkoutSet]: restoreWorkoutSetPayloadSchema,
  [COMMAND_KIND.StartTimedSet]: startTimedSetPayloadSchema,
  [COMMAND_KIND.EndTimedSet]: endTimedSetPayloadSchema,
  [COMMAND_KIND.DropTimedSet]: dropTimedSetPayloadSchema,
  [COMMAND_KIND.MoveRestEnd]: moveRestEndPayloadSchema,
  [COMMAND_KIND.EndRest]: endRestPayloadSchema,
  [COMMAND_KIND.StopTimerChain]: stopTimerChainPayloadSchema,
  [COMMAND_KIND.CreateProgram]: createProgramPayloadSchema,
  [COMMAND_KIND.RenameProgram]: renameProgramPayloadSchema,
  [COMMAND_KIND.ActivateProgram]: activateProgramPayloadSchema,
  [COMMAND_KIND.DeleteProgram]: deleteProgramPayloadSchema,
  [COMMAND_KIND.RestoreProgram]: restoreProgramPayloadSchema,
  [COMMAND_KIND.AddProgramWorkout]: addProgramWorkoutPayloadSchema,
  [COMMAND_KIND.OrderProgramWorkouts]: orderProgramWorkoutsPayloadSchema,
  [COMMAND_KIND.RenameProgramWorkout]: renameProgramWorkoutPayloadSchema,
  [COMMAND_KIND.MakeProgramWorkoutNext]: makeProgramWorkoutNextPayloadSchema,
  [COMMAND_KIND.DeleteProgramWorkout]: deleteProgramWorkoutPayloadSchema,
  [COMMAND_KIND.RestoreProgramWorkout]: restoreProgramWorkoutPayloadSchema,
  [COMMAND_KIND.AddProgramExercise]: addProgramExercisePayloadSchema,
  [COMMAND_KIND.RemoveProgramExercise]: removeProgramExercisePayloadSchema,
  [COMMAND_KIND.ReplaceProgramExercise]: replaceProgramExercisePayloadSchema,
  [COMMAND_KIND.RestoreProgramExercise]: restoreProgramExercisePayloadSchema,
  [COMMAND_KIND.SaveProgramExercise]: saveProgramExercisePayloadSchema,
  [COMMAND_KIND.OrderProgramExercises]: orderProgramExercisesPayloadSchema,
  [COMMAND_KIND.JoinProgramSuperset]: joinProgramSupersetPayloadSchema,
  [COMMAND_KIND.UndoJoinProgramSuperset]: undoJoinProgramSupersetPayloadSchema,
  [COMMAND_KIND.LeaveProgramSuperset]: leaveProgramSupersetPayloadSchema,
} as const;

export type ImplementedKind = keyof typeof COMMAND_PAYLOADS;
export const IMPLEMENTED_KINDS = Object.keys(COMMAND_PAYLOADS) as readonly ImplementedKind[];
