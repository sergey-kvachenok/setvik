import { type ProgramLevel, type ReadyProgram, readyProgramsSchema } from '@setvik/shared/model';
import source from '@setvik/shared/ready-programs.json';

let read: readonly ReadyProgram[] | null = null;

/** The ready programs the app ships with, in their order; the file is read when they are first asked for. */
export const readyPrograms = (): readonly ReadyProgram[] =>
  (read ??= readyProgramsSchema.parse(source).programs);

/** Those of a level; null: all of them. */
export const readyProgramsOf = (level: ProgramLevel | null): readonly ReadyProgram[] =>
  readyPrograms().filter((program) => level === null || program.level === level);
