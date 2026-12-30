# Setup — what the author does by hand, once

Everything below is a one-time step outside the repository. Names of secrets are listed here
and used in `.github/workflows/*`; their values exist only in GitHub Secrets, EAS Secrets and
the local `apps/mobile/.env`, the only place Expo reads it from.

## Identifiers

Account and project identifiers are not secrets, but they never appear in tracked files
(`pnpm ids:check` refuses them). Each lives in the environment; the commands below read it from the shell. GitHub stores them as secrets, not variables: the
repository is public and only a secret's value is masked in the workflow logs.

| Variable         | What                                   | Lives in                                                                               |
| ---------------- | -------------------------------------- | -------------------------------------------------------------------------------------- |
| `SENTRY_ORG`     | slug of the Sentry organization        | GitHub secret; EAS `preview`, `production`; your local env file                        |
| `EAS_PROJECT_ID` | EAS project id (`eas init`, §2 step 3) | GitHub secret; EAS `development`, `preview`, `production`; your local env file; `.env` |

Load them into the shell before running any command below from your local, git-ignored env
file (`NAME=value` lines; keep it outside the repository or in a git-ignored path):

```bash
set -a; . /path/to/your-local-ids.env; set +a
```

## 1. Local tools

```bash
corepack enable && corepack prepare pnpm@12.26.0 --activate   # or: npm i -g pnpm@12
pnpm install
cp .env.example apps/mobile/.env   # the Sentry DSN; empty = no error reports
pnpm check                      # the repository checks (the `check` script of package.json)
```

Node: the version `engines.node` of the root `package.json` requires. Android Studio with an SDK and USB debugging on the phone (Expo Go does not
work: the app uses native modules).

## 2. Expo / EAS

1. `npm i -g eas-cli`, `eas login`.
2. In `apps/mobile`, with `EAS_PROJECT_ID` unset: `eas init` → creates the project, named by the `slug`
   of `app.config.ts`, and prints `projectId`. It then ends with an error, because it cannot write the id
   into a config that is code: the project exists all the same, and the id goes only where step 3 says,
   never into `app.config.ts`. The slug of a project never changes: another slug means a new project, with
   environment variables, a signing key, builds and updates of its own, so steps 3, 5 and 6 and the EAS
   variables of §4 are done again for it.
3. Put the id into the environment of every build and CI run, where `app.config.ts` reads it. First
   `EAS_PROJECT_ID=<id>` in your local env file ("Identifiers"), loaded again: `eas` reads the id from the
   shell, not from `.env`, and with the id of another project there it stops on the slug. Then `.env`, a
   GitHub secret, and every EAS environment:

   ```bash
   eas env:set --name EAS_PROJECT_ID --value "$EAS_PROJECT_ID" --environment development --environment preview --environment production --visibility plaintext --non-interactive
   ```

4. Create a personal access token at expo.dev → `EXPO_TOKEN` (GitHub secret).
5. The Android signing key of the dev app, once, before CI builds: in `apps/mobile`,
   `APP_ENV=dev eas credentials --platform android` → profile `preview` → set up a new keystore,
   and keep a downloaded copy. An installed app is updated only by a build signed with the same key.
   Without this step the first non-interactive build makes a key by itself (EAS CLI 18.2 and later).
6. First builds, installed on your own phone:
   `eas build --profile development --platform android` (dev client, "Setvik Dev")
   from step 17b, "Setvik" for a direct install: a local APK,
   `eas build --profile production --platform android --local` after changing `buildType` for that run
   from step 24, the build for the store: `eas build --profile production --platform android` (AAB
   for Play)

## 3. Supabase

Nothing to set up: no project exists any more (`docs/knowledge-map/decisions/platform.md`, "The dev
project of Supabase").

## 4. Sentry: projects, DSN, token, where they go

Errors of the app go to Sentry. Without a DSN nothing is initialised and nothing fails (local dev,
tests, web previews), so this step can wait.

Organization `$SENTRY_ORG` (`https://$SENTRY_ORG.sentry.io`, data stored in the EU). Sentry CLI:
`curl -fsSL https://cli.sentry.dev/install | bash`, then `sentry auth login`. The project keeps the name
it was created with until step 24 removes it; the commands below read it from the shell:

```bash
export SENTRY_PROJECT=tally-mobile
```

1. The project (it exists; on a new organization create it the same way):

   ```bash
   sentry project create $SENTRY_ORG/${SENTRY_PROJECT}:react-native --team '<team>'
   sentry api projects/$SENTRY_ORG/$SENTRY_PROJECT/ -X PUT -F scrubIPAddresses=true
   ```

   The `PUT` turns on **Prevent Storing of IP Addresses** (Project Settings → Security & Privacy);
   **Data Scrubber** stays on (the default). The app itself names no user; this makes the server side
   match. Check:
   `sentry api projects/$SENTRY_ORG/$SENTRY_PROJECT/ | jq '{scrubIPAddresses, dataScrubber}'` → both
   `true`.

   Sentry still derives the user's city from the IP address it does not store, and the native SDK adds
   to a crash an id of the installation, the phone and its state, which the filter of the app does not
   see. So the project also has **Advanced Data Scrubbing** rules that remove them, and the messages
   of errors with them (what a report holds: `docs/knowledge-map/decisions/local-data.md`, "Errors"):

   ```bash
   echo '{"relayPiiConfig":"{\"rules\":{\"0\":{\"type\":\"anything\",\"redaction\":{\"method\":\"remove\"}}},\"applications\":{\"$user.**\":[\"0\"],\"$breadcrumb.**\":[\"0\"],\"$error.value\":[\"0\"],\"$logentry.**\":[\"0\"],\"extra.**\":[\"0\"],\"contexts.device.id\":[\"0\"],\"contexts.device.name\":[\"0\"],\"contexts.device.boot_time\":[\"0\"],\"contexts.device.timezone\":[\"0\"],\"contexts.device.locale\":[\"0\"],\"contexts.device.connection_type\":[\"0\"],\"contexts.app.app_start_time\":[\"0\"],\"contexts.app.permissions\":[\"0\"],\"contexts.os.kernel_version\":[\"0\"]}}"}' |
     sentry api projects/$SENTRY_ORG/$SENTRY_PROJECT/ -X PUT --input -
   ```

   The page then lists `[Remove] [Anything] from […]` for each of them. The command replaces every
   advanced rule of the project: when others exist, add these to them. The fields of the phone are named
   one by one because a rule for all of them (`contexts.device.**`) is accepted and removes nothing.

2. DSN: `sentry dsn list $SENTRY_ORG/$SENTRY_PROJECT`. A DSN is public (it ships in the app) but stays out
   of the repository.
3. Auth token for source maps: an **organization token** — Organization Settings → Developer
   Settings → Organization Tokens (`https://$SENTRY_ORG.sentry.io/settings/auth-tokens/`) →
   Create New Token. Its permissions are fixed and made for CI (releases, source-map upload);
   there are no scopes to pick. It is shown once. Not a personal token: that one stops working
   when its user leaves the organization. Never put the token in a file of the repository —
   not in `app.json`, `app.config.ts`, `sentry.properties` or `.env.sentry-build-plugin`. If a
   wizard wrote it into one of these, delete it there.
4. Where the values go:

   | Name                     | Value                 | Read by                                                                       | Set in                                                          |
   | ------------------------ | --------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------- |
   | `EXPO_PUBLIC_SENTRY_DSN` | DSN of the project    | `src/config/env.ts` (inlined into the JS bundle at build / `eas update` time) | EAS `development`, `preview`, `production` (plain text); `.env` |
   | `SENTRY_AUTH_TOKEN`      | the token from step 3 | `app.config.ts` (upload on/off), sentry-cli in EAS Build and deploy workflows | EAS `preview`, `production` (sensitive); GitHub secret          |
   | `SENTRY_ORG`             | organization slug     | `app.config.ts`, sentry-cli in EAS Build and deploy workflows                 | EAS `preview`, `production` (plain text); GitHub secret         |
   | `SENTRY_PROJECT`         | the project's name    | `app.config.ts`, sentry-cli in EAS Build and deploy workflows                 | EAS `preview`, `production` (plain text); GitHub secret         |

   `eas.json` sets no `environment`, so EAS picks it per profile: `development` → development,
   `preview` (the CI dev APK) → preview, `production` → production. Source maps are uploaded
   only for release builds, so the debug dev client (`development`) needs no token. The token
   is **sensitive**, not secret: `app.config.ts` reads it while EAS CLI resolves the config on
   your machine or the CI runner, where secret values are never readable; sensitive values are
   still masked in build logs. The CI upload after `eas update` takes the GitHub secret.

   EAS (in `apps/mobile`, after `eas init`; `eas env:set` creates or updates — the current
   EAS CLI has no `env:create`):

   ```bash
   eas env:set --name EXPO_PUBLIC_SENTRY_DSN --value '<DSN>' --environment development --environment preview --environment production --visibility plaintext --non-interactive
   eas env:set --name SENTRY_ORG --value "$SENTRY_ORG" --environment preview --environment production --visibility plaintext --non-interactive
   eas env:set --name SENTRY_PROJECT --value "$SENTRY_PROJECT" --environment preview --environment production --visibility plaintext --non-interactive
   eas env:set --name SENTRY_AUTH_TOKEN --value '<organization token>' --environment preview --environment production --visibility sensitive --non-interactive
   eas env:list production
   ```

   GitHub (in the repository checkout, as the repository owner; the first command
   asks for the token at a prompt, so it stays out of the shell history):

   ```bash
   gh secret set SENTRY_AUTH_TOKEN
   gh secret set SENTRY_ORG --body "$SENTRY_ORG"
   gh secret set SENTRY_PROJECT --body "$SENTRY_PROJECT"
   ```

   To separate dev and prod in Sentry, nothing else is needed: the app sends `environment`
   `dev` / `prod` (`APP_ENV`), release and dist are the runtime version.

5. Source maps: EAS Build uploads them through the `@sentry/react-native/expo` plugin when
   `SENTRY_AUTH_TOKEN` is in the build environment; the deploy workflows run
   `npx sentry-expo-upload-sourcemaps dist` after `eas update` (skipped without the token).
6. `@sentry/react-native` is a native module: build a new development client
   (`eas build --profile development --platform android`) before testing it on a phone.

### Verify (on the first dev build)

1. App: with the DSN in `.env`, start the dev client, make a render throw (a temporary
   `throw new Error('sentry verify')` in a screen, not committed) — the app shows "Something
   went wrong" with "Try again". Then
   `sentry issue list $SENTRY_ORG/$SENTRY_PROJECT --query "kind:render environment:dev" --period 1h`
   lists the issue; `sentry issue view <short id>` shows its kind and operation, the stack and the
   versions, and no message, user, city, device or breadcrumbs. A native crash (in a release build:
   `adb shell am crash app.setvik.dev`, then a start of the app, which sends it; it is listed after some
   minutes) holds the same and, of the phone, its model and the numbers of its state, but no `id`,
   `timezone` or `locale`.
2. Source maps: after the first `deploy-dev` run with the token, an error thrown by the OTA
   update shows `apps/mobile` file names and lines in its stack trace, not
   `index.android.bundle`.

## 5. GitHub

Create the repository, push `develop` and make it the default branch (`.github/dependabot.yml`
names no target branch, so Dependabot's pull requests go to the default branch). Then:

- Settings → Secrets and variables → Actions — add:

  | Secret                             | Used by                                                                |
  | ---------------------------------- | ---------------------------------------------------------------------- |
  | `EXPO_TOKEN`                       | deploy-dev, deploy-prod (`eas update`, `eas build`, `eas submit`)      |
  | `EAS_PROJECT_ID`                   | deploy-dev, deploy-prod (`app.config.ts`)                              |
  | `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` | deploy-prod (`eas submit`)                                             |
  | `SEMGREP_APP_TOKEN`                | ci (optional; without it `semgrep ci` runs with the public rule packs) |
  | `SENTRY_AUTH_TOKEN`                | deploy-dev, deploy-prod (source maps after `eas update`; optional)     |
  | `SENTRY_ORG`                       | deploy-dev, deploy-prod (organization slug)                            |
  | `SENTRY_PROJECT`                   | deploy-dev, deploy-prod (the project's name)                           |

- Protect each branch that `docs/knowledge-map/decisions/platform.md`, "Branches", names as
  protected (why, and how a step is merged, are there): changes only through a pull request;
  the jobs of `.github/workflows/ci.yml` are required status checks; no direct push and no force
  push; the rule applies to administrators too.
- Security → enable Dependabot alerts (the config in `.github/dependabot.yml` opens weekly PRs).

## 6. Google Play closed testing

1. Play Console developer account; create the app "Setvik", package `app.setvik`.
2. Create a service account with "Release manager" rights, download its JSON →
   `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` (the whole file content as the secret value).
3. Upload the first AAB by hand (Play requires one manual upload before API uploads).
4. Closed testing → create a track (`internal` is what `eas.json` submits to), add a tester
   list (emails or a Google group), share the opt-in link.
5. Before publishing the test: privacy policy URL and Data safety form. That no data of the user leaves the
   phone holds only for a build from which Sentry and the updates through Expo are already removed (step
   24). There is no account, so none is deleted. What Google Play asks for is checked anew
   (`docs/acceptance.md`, step 24).

## 7. Every day

```bash
pnpm mobile:start        # Metro for the dev client ("Setvik Dev" on the phone)
pnpm check               # before every commit
git push                 # the step branch, never develop: docs/knowledge-map/decisions/platform.md, "Branches"
```

A merge into `develop` ships a JS update to channel `dev` on the next app launch. If EAS has no
usable build for the commit's runtime version (`apps/mobile/deploy/native-build.ts` says which builds
count), CI also builds a new dev APK (download from expo.dev and install).
`deploy-dev` can also be started by hand (Actions → deploy-dev → Run workflow, branch `develop`).
With `force_build` it builds the APK whatever EAS already has and is green only once EAS records the
build as finished and gives the address of its file; whether that file installs is checked on a
phone. Without it, a manual start builds nothing; a build that is missing is made by the next push.
A build of the same profile made by hand counts for the pushes after it.
A merge into `main` does the same for `prod` and submits the AAB it builds to the closed track. When
the build exists already, nothing is submitted: the update reaches it. If its submission failed, submit
that build by hand (`eas submit --platform android --profile production --id <build id>`).

Until the first install (`docs/knowledge-map/decisions/platform.md`, "First install") the phone's
local migration 1 may be rewritten (`.claude/rules/state-model.md`). A phone that ran an earlier
version of it has `PRAGMA user_version = 1` and skips the new one. A change that only took a table away
needs nothing: the old table stays and is not read. After a change of a table the app uses, the phone
lacks the new columns: clear the app's data (Android: Settings → Apps → Setvik Dev → Storage → Clear
storage) or reinstall the dev build. Nothing on such a phone is kept for compatibility.
