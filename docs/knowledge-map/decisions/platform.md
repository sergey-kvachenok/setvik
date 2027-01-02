# Decisions — platform

- **Stack.** React Native + Expo (development build via EAS; Expo Go is not supported because of
  native modules), TypeScript, expo-router, SQLite on the phone; Android first, iOS after the public
  release (the plan). There is no server of ours (requirements 1).
- **The dev project of Supabase**, left over from the old server, was deleted on 30 Dec 2026 (owner):
  no Supabase project exists any more.
- **Two environments on one phone.** `APP_ENV` (dev / prod) selects `app.setvik.dev` / `app.setvik`,
  the name "Setvik Dev" / "Setvik" and the EAS Update channel, which is named as it is. Keys live in GitHub /
  EAS Secrets.
- **Runtime version policy**: `fingerprint`. An OTA update never reaches an incompatible
  native build. CI builds natively only when EAS has no usable build of the profile for the
  commit's runtime version (`apps/mobile/deploy/native-build.ts`), not when the fingerprint differs
  from the previous push: that misses a failed run and a build made by hand. The profiles and steps
  are the deploy workflows' (`.github/workflows/deploy-dev.yml`, `deploy-prod.yml`).
- **pnpm with `nodeLinker: hoisted`.** Metro expects a flat `node_modules`; the workspace
  package `@setvik/shared` is consumed from TypeScript sources through its `exports` map.
- **TypeScript 6.0.x, not 7.** typescript-eslint's type-aware rules support `<6.1`; the
  native compiler (7.x) is adopted when that range opens. Re-check each quarter
  (`docs/dependencies.md`).
- **Themes.** The themes, each light and dark: requirements 1 and 8, registry `THEMES`
  (`apps/mobile/src/lib/theme/themes/index.ts`). For now the themes differ by palette only (requirements 1);
  the colours of all but the first are not approved yet (requirements 8.3). A theme stays one
  `ThemeTokens` file that can carry its own fonts and shapes, and no code assumes a palette-only
  theme; the token files still carry their own fonts and radii (`themes/chalk.ts`, `clay.ts`,
  `steel.ts`, `night.ts`). The look is requirements 10; the prototype's look in «Мел» is the
  reference the screenshots are compared with (owner, 16 Dec 2026).
- **Fonts are vendored** (`apps/mobile/assets/fonts`, OFL-1.1) and registered by the
  `expo-font` config plugin; font family names equal file names without extension.
- **Icons.** The app icon is the approved logo, an SVG file used as it is
  (`apps/mobile/assets/icons/logo.svg`); nothing draws or transcribes the sign. The PNG files
  beside it are for the launchers, which accept only raster icons, and are renders of the files
  the logo was approved with: the icon, of the logo itself; the Android adaptive foreground (the
  sign alone in the safe zone, on the logo's ground colour, which `app.config.ts` reads from the
  SVG) and the monochrome layer for Android 13+ themed icons, of `android-foreground.svg` and
  `android-monochrome.svg` in `.handoff/logos/setvik-final`. They are replaced together with the
  SVG. Both apps use the same icon files; the dev app is told apart by its name.
- **Dependency policy:** `docs/dependencies.md`.
- **Branches** (owner, 16 Dec 2026). Each part of a step is a branch and a pull request of its own.
  The orchestrator pushes it and opens the pull request into `develop`, so CI
  (`.github/workflows/ci.yml`) runs at its head; developer agents never push, and pushing a step
  branch needs no separate approval. `develop` is protected on GitHub, so nothing reaches it but a
  merged pull request (what the protection requires: `docs/setup.md`, "GitHub"); `main` does not
  exist on the remote yet and is protected when it is first pushed. The orchestrator merges a part
  by merging its pull request on GitHub with a merge commit, never a squash, so its commits keep
  their SHAs, as soon as the merge gate (CLAUDE.md, "Definition of done") is met, without asking the
  owner each time (owner, 26 Dec 2026); the local `develop` is then fast-forwarded from the remote.
  Deployment runs only through the deploy workflows: a merge into `develop` runs
  `.github/workflows/deploy-dev.yml`; `main` deploys to prod (`deploy-prod.yml`), and anything that
  reaches it is a release (merging `develop` → `main`) that needs the owner's approval.
- **First install.** The first build on which the owner logs real workouts, a development build
  included. It ends rewritable migrations (`local-data.md`, "Migrations") and free changes of the
  file's format (`backup-file.md`). The owner records it here with its date and build (step 17v); an
  agent reads this line before rewriting a migration or the format. Recorded: none (25 Dec 2026).
- **The pilot** runs from the first install to the public release, with everything open and no
  purchase (requirements 8.2).
  - Putting a release on the owner's phone is an act of its own, with the owner's word. An
    unfinished step is not released; what is new is tried in "Setvik Dev". Steps 21 and 22 reach the
    owner as one release, when both are ready.
  - An update that changes the database first passes on a copy of the previous released version with
    data. After it the old version never returns: a mistake is corrected by a new release. An urgent
    fix starts from the released version.
  - The file is the only protection for the whole pilot, until the public release: the owner saves it
    outside the phone once a week and before every update that changes the database.
- **The "Setvik" build for direct install** (step 17b) has the permanent name, signing key and build
  numbers that Google Play will accept later, and is never submitted to a store by itself.
- **The system's own backup.** What goes into Android's cloud backup and what into a transfer from
  phone to phone is set apart, decided by the owner before step 17 and proven by a real restore.
  Data set aside for «Вернуть как было» and the snapshots go into neither.
- **What an installation over the old one does** (step 4 of the earlier plan, 22 Dec 2026, a probe build
  on the Android 16 emulator). A new build over the old one kept the SQLite rows, the exact-alarm
  permission and the scheduled alarms. A build signed with another key was refused
  (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`), and the old app and its rows were kept.
- **Native modules and the fingerprint.** Adding or removing a native module changes the
  fingerprint, so the first merge after it needs a new development build
  (`eas build --profile development`) before OTA updates reach phones; when CI makes its own build:
  "Runtime version policy" above.
- **Haptics, the lock screen, notifications and sound** (what they do: `workout-screen.md`)
  need native modules: each arrives with its step, as a package with its row in `docs/dependencies.md`
  or as code of ours in `apps/mobile/modules`, and changes the fingerprint (a new development build).
  CI does not compile the Kotlin of a pull request: a local build does, and then the build of EAS.
- **React Compiler is not enabled:** `app.config.ts` sets no `reactCompiler` (the Babel plugin
  arrives only through `babel-preset-expo`), and enabling it is a build change of its own. Memo,
  stable callbacks and per-id selectors are written by hand and held by render tests.
- **Sentry and the updates through Expo are for the pilot only** (owner, 30 Dec 2026): both are removed
  before the public release (step 24). Then the public app uses the network only for the purchase
  (requirements 1), and Google Play brings the updates and tells of crashes.
- **Error reporting: Sentry.** `@sentry/react-native` (version bundled by SDK 58) is a native
  module plus the `@sentry/react-native/expo` config plugin: it changes the fingerprint, so a
  new development build (`eas build --profile development`) is needed before it reaches a
  phone. Metro runs through `getSentryExpoConfig` (debug ids), so source maps uploaded by EAS
  Build (plugin) and after `eas update` (`sentry-expo-upload-sourcemaps dist` in the deploy
  workflows) match the bundles. Org, project and auth token exist only in the build
  environment (`SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN`); without the token the
  upload is skipped. The sentry-cli binary comes from its per-platform optional package; no
  install script runs (`pnpm-workspace.yaml` `permissions`).
- **Dragging: `react-native-gesture-handler` takes the touch, `Animated` moves the element**
  (`components/ui/sortable-grip.tsx`, `sortable-cell.tsx`). React Native's own touch responder answers
  through JavaScript, after Android's native list has decided: on the emulator (24 Dec 2026) the list took
  the finger in 9 of 12 drags. The pan of an element is decided on the native side at the first move, so a
  finger on what lifts an element never scrolls the list and a finger beside it does. Its callbacks run in
  JavaScript: the drag needs no worklets. It needs the root view of the library, in `app/_layout.tsx`.
  Near the top or the bottom edge the list (`use-drag-scroller.ts`) scrolls by itself; the place of the
  element is the way of the finger plus the way of the list. Every list the user orders has this drag; the
  order it ends in is one command.
  The graph (`use-graph-touch.ts`) takes the finger the same way: a sideways one is its own, a vertical one is the page's.
- **One drag, two ways to lay the elements out** (`components/ui/use-sorting.ts` is the drag of both).
  `SortableList` measures each element once and puts it at its place itself: tiles beside one another that
  keep their size, each lifted by the whole of it. `SortableColumn` leaves the elements where the layout
  of the phone puts them, one under another, and only a drag moves them from there: they may be of any
  height, and when one changes at rest the layout alone moves the others: JavaScript only notes the height
  for the next drag. A height that changes during a drag moves the others, and the drag goes on. Its
  elements are lifted by ⠿ alone (`DragHandle`), so a finger beside it scrolls and taps as in any list. A
  handle that goes away under the finger, since its element is drawn another way, ends the drag with the
  order as it was: the phone says nothing more of such a finger.
- **A list where one element may be dropped onto another** (`dropUnder`, `components/ui/drop-under.ts`) goes by
  the finger and not by the middle of what is dragged, and asks where the elements stood when the drag began.
  Around the middle of an element the finger means that element, which stays where it is; past that zone the
  order changes. In a list that only orders, a neighbour gives way as soon as the two overlap by half: it
  would be gone before the finger came to it. An element that may not be dropped onto another is dragged as
  there, in the same list too.
- **What the phone asked of a drag in a list it lays out itself** (Android emulator, 27 Dec 2026). A view
  around the handle that looks otherwise once lifted has `collapsable={false}`: else its children live in the
  view outside it until it gets a scale or a shadow, are moved into it then, and the touch ends. Such a view
  with a `testID` is one stop of TalkBack in place of what is in it, unless it is not important for
  accessibility. A view moved out of the one around it takes no touch, so what moves an element is the
  transform of one view, and nothing is left of it at rest. The order of a layout and the end of an animation
  come in different frames, so the first is balanced in the same drawing (`shift`, `sortable-cell.tsx`).
- **Web is a preview target only.** `react-native-web`, `react-dom` and `@expo/metro-runtime` exist
  for screenshots of the screens (`pnpm screenshots`, `web.output: 'single'`); no user runs the web
  build. On web there is no SQLite: `src/lib/runtime/use-app-runtime.web.ts` fills the store from
  `src/lib/preview` (a fixture on the shared memory model, picked by the query of any screen: its
  keys and the page state that answers them, `src/lib/preview/preview-query.ts`; the exercise
  catalog is the one the app ships with, and exercises of the user's own stand beside it,
  `PREVIEW_EXERCISE`). A command goes through the production command builder and the shared appliers
  into that model and the store (`src/lib/preview/preview-dispatcher.ts`), so a saved form leads
  where it does on the phone, a command with an inverse shows its "Undo" toast, and a reload forgets
  it all. Production logic never branches on the platform; only `.web.ts` files differ, and what Android alone
  has, in `.android.ts` files: the ways to the signals and to the question of a forgotten workout (`src/lib/timer-signal`,
  `src/lib/workout-question`) and the task of its button (`register-answer.android.ts`). Hermes
  bytecode is not built in the screenshot path.
- **Screenshots** are generated, not kept: `docs/screenshots/` is ignored; the script
  (`scripts/screenshots.mjs`) writes every tab × theme × mode, and the library, the form of an
  exercise and the programs in the states a tap, a search, typing or a held element opens. It fails, right before the
  capture, on a tab without its screen's content, on another theme or mode than it asked for, and on
  a library, a form or a program in another state: per state the script names what is chosen, the elements that
  must show text and the ones that must be absent (`libraryStates`, `formStates`, `programStates`, `programWorkoutStates`, `progressStates`; the search has its
  words and its answer per language of the app, and `--locale` takes no other). It first checks that
  the start route opens the first tab. «Прогресс» is captured on one fixed day (`HISTORY_TODAY`), for its calendar would be
  another one in each run. Playwright's Chromium is installed separately
  (`npx playwright install chromium`) or taken from `PLAYWRIGHT_BROWSERS_PATH`.
