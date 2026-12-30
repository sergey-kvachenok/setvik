# Decisions — voice

**Voice and AI are put off by the owner (30 Dec 2026; requirements 9): nothing below is built and no
step of the plan builds it.** What follows are the decisions made before that, kept for the day the
owner returns to voice; all of them are reviewed then. The model they name was to be asked through a
server, and the app has none (requirements 1): how a model is asked, and its limits, are open.

- **A short phrase** in the running workout (owner, 25 Dec 2026): the phone turns speech into text,
  and our own narrow grammar in ru/en/pl reads it, offline where the phone has a language pack. A
  model is asked, online, only for a phrase the grammar did not understand. No network and no match
  → "Didn't get it. Say it like '100 for 10'".
- **A dictated workout** (owner, 25 Dec 2026): one recording of up to 3 minutes, one call of the
  model, a draft, «Сохранить». The speech may name the day («3 дня назад»); the model marks the
  words and the phone computes the date (proposed).
- **Commands, not content.** Both ways of reading a phrase output a vocabulary command or `unclear`
  / `offtopic`; the model's JSON schema is the command Zod schema. Off-topic replies come from a
  fixed on-device phrase list, never from the model.
- **Dry-run first.** A voice command is validated and applied on a copy, then dispatched and
  shown as a filled active row; the toast offers "Undo" when the command has an inverse.
- **Voice flag.** One registry of the vocabulary, built with voice, says what voice may call: a
  command is allowed when an inverse exists. Whether some without an inverse are allowed too (filling
  a set, «Готово») is open and decided before voice is built. Commands it does not allow are never
  called by voice.
- **Withheld voice.** Withheld although an inverse exists (the registry does not allow them):
  device-bound, history- or undo-only, spatial, structural and automatic commands, and deleting
  a workout.
- **Accuracy** of both ways is measured on the grammar fixtures; the grammar is asserted in CI, the
  model run is recorded in `docs/ai-native/eval-prompts.md`. Voice is promised to the user only after
  10 real dictations.
- **Recognition** (proposed): Android `SpeechRecognizer` via expo-speech-recognition with
  `EXTRA_PREFER_OFFLINE`; a missing offline pack is detected and the user is pointed to system
  settings.
