# daken-automation

Playwright + TypeScript end-to-end test framework for **https://www.daken.in/** — currently covers **Login**.

Verified against the live site: the login form at `/login` (real markup: email field placeholder
`you@company.com`, password field placeholder `Enter your password`, submit button `"Log in"`)
renders correctly and the full test run (locators, screenshots, logging, Allure/HTML reporting)
has been executed against it.

## 1. Setup

```bash
npm install
npx playwright install --with-deps      # browsers
cp .env.example .env.local              # put the seed user's password here (git-ignored)
```
Requires Node 18+.

Set a seed account for the environment(s) you'll run against:
- `SEED_USER_EMAIL` in `.env.<env>` (non-secret)
- `SEED_USER_PASSWORD` in `.env.local` or a CI secret (never commit it)

This account is used by the "valid login" test (`LG-002`/`LG-003`) and by the storage-state
`setup` project. Without it, those tests are **skipped** (not failed) — everything else still runs.

## 2. Running tests

| Command | What it does |
|---|---|
| `npm run test:qa` | all tests on QA |
| `npm run test:staging` | all tests on Staging |
| `npm run test:prod` | all tests on Production |
| `npm run test:smoke` | only `@smoke` tests on the default env (`ENV` unset = qa) |
| `ENV=staging npx playwright test tests/auth/login.spec.ts` | one file |
| `npx playwright test -g "LG-002"` | one test by title |
| `npm run test:headed` / `test:debug` / `test:ui` | headed / inspector / UI mode |
| `ALL_BROWSERS=true npm run test:qa` | also Firefox + WebKit |
| `npm run typecheck` | TypeScript check |

Tags: `@smoke`, `@regression`, `@ui`, `@negative`, `@security`, `@auth`. Filter with `--grep @smoke`.

## 3. Environments

`ENV` selects the file: `qa` (default), `staging`, `production` (aliases `prod`, `stage`).
Precedence: **real environment variables (CI) > `.env.local` > `.env.<ENV>`**.

No separate QA/Staging site exists yet, so all three `.env.*` files point at the real site,
`https://www.daken.in`. Update `BASE_URL` in the relevant file the day a dedicated QA/Staging
site exists — nothing else needs to change.

| Variable | Meaning |
|---|---|
| `BASE_URL` | web app URL (required) |
| `LOGIN_PATH`, `PROTECTED_PATH` | routes |
| `SEED_USER_EMAIL`, `SEED_USER_PASSWORD` | account used for login tests + storage-state setup |
| `LOG_LEVEL`, `WORKERS`, `TRACE`, `VIDEO`, `SCREENSHOT`, `ALL_BROWSERS` | runner behaviour |

## 4. Project structure

```
├── .env.qa / .env.staging / .env.production   non-secret config per environment
├── .env.example                               template for secrets (.env.local)
├── playwright.config.ts                       projects, reporters, global options
├── scripts/preserve-allure-history.js          keeps Allure trend graphs across runs
├── src/
│   ├── config/    env.ts (loader + validation), paths.ts
│   ├── pages/     BasePage, LoginPage, DashboardPage   (Page Object Model)
│   ├── fixtures/  index.ts                logger, screenshots, page objects
│   ├── utils/     logger.ts, helpers.ts, testData.ts, screenshot.ts
│   └── test-data/ login.negative.json    (data-driven negative-login inputs)
└── tests/
    ├── auth/           login.spec.ts          anonymous tests
    ├── authenticated/  session.spec.ts        start already logged in
    └── setup/          auth.setup.ts, auth.teardown.ts   storage-state lifecycle
```

## 5. Design decisions

**Page Object Model.** Specs never contain selectors. `LoginPage` / `DashboardPage` expose intent
(`login()`, `expectLoginRejected()`, `expectLoggedIn()`); every action runs inside
`BasePage.step()`, which creates a named step in the Playwright + Allure report **and** attaches
the matching log line (▶ start / ✔ success / ✖ failure, with duration) to that same step, so both
reports show exactly what happened, in order, without opening the trace.

**Data-driven negatives.** Invalid login inputs live in `src/test-data/login.negative.json`;
adding a case = adding a JSON row, no code change.

**Storage state.** The `setup` project logs in once with the seed user and saves
`.auth/user.json`. Tests under `tests/authenticated/` run in the `chromium-authenticated` project
(a project **dependency** on `setup` — Playwright's modern equivalent of global setup/teardown)
and start already logged in. The `cleanup-auth` project (a `teardown` dependency of `setup`) wipes
`.auth/` once every authenticated test has finished.

**Screenshots.** Every test gets a timestamped screenshot at the **start** (before anything
happens) and one more at the **end** — into `screenshots/` on a pass, or `screenshots/failures/`
if the test failed/timed out, so failures are easy to spot without digging through a flat folder.
Playwright's own `screenshot: on-failure` setting (in `playwright.config.ts` / `.env.<env>`) still
runs independently as a second safety net inside the trace.

## 6. Reporting & logging

| Output | Location | Open with |
|---|---|---|
| Playwright HTML report (steps, screenshots, video, trace) | `playwright-report/` | `npm run report:html` |
| **Allure** report (steps + per-step log attachments, categories, environment info, history/trend) | `allure-results/` → `allure-report/` | `npm run allure:serve` or `allure:generate` + `allure:open` (needs Java 8+) |
| JUnit XML / JSON (for CI dashboards) | `test-results/junit.xml`, `results.json` | CI |
| Per-test logs | `logs/<env>/<test>.log` | any editor |
| Screenshots | `screenshots/` (start/end), `screenshots/failures/` (on failure) | any viewer |
| Traces | `test-results/**/trace.zip` | `npx playwright show-trace <file>` |

Every report contains, per test: the full step tree with a log line attached to **each** step,
an `execution-log` attachment (every step with timings), `browser-console-errors`,
`network-failures` (any HTTP ≥ 400 / failed request), plus screenshots, video and trace per
`TRACE` / `VIDEO` / `SCREENSHOT`. Passwords and tokens are masked (`***`) in logs.

`npm run allure:generate` copies the previous report's `history/` into the new results first, so
trend graphs build up across runs instead of resetting every time.

## 7. Adding a new page

1. Create `src/pages/XyzPage.ts` extending `BasePage` (use `this.step`, `this.fill`, `this.click`).
2. Register it in `src/fixtures/index.ts` (interface + one `extend` entry, passing `testInfo`).
3. Write `tests/<area>/xyz.spec.ts` importing `test` from `../../src/fixtures`.

## 8. Known limitations

- Locators on `LoginPage`/`DashboardPage` use several fallback strategies (`data-testid`,
  `name`/`type`, label, placeholder, role) since not every attribute has been confirmed; the
  email/password/submit controls were confirmed live, the "logged-in" marker was not (no seed
  user was available to check it) — tighten it once a seed account exists.
- Login tests run with **no local retries** (`retries: 0` outside CI); the live site occasionally
  has a slow first navigation, which is a site/network characteristic, not a framework bug.
- `/login` returns an HTTP 404 on the *document* request (no server-side rewrite for the SPA
  route) but the client-side app still renders the real login form after hydration — this is
  expected and already accounted for in the console/network-error reporting.
