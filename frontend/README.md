# ToneDex frontend

React 19 + TypeScript SPA built with Vite. Talks to the Rails API at
`VITE_API_URL` (see the root `.env.example`). Part of the monorepo — the root
[README](../README.md) covers Docker Compose and env setup, and
[ARCHITECTURE](../ARCHITECTURE.md) covers the system as a whole.

## Stack

- **UI:** MUI v9 + styled-components (both consume one theme — see
  `src/ThemedApp.tsx` and `src/styled.d.ts`); light/dark mode
- **Server state:** TanStack React Query v5 — focused hooks in `src/hooks/`
  (see ADR-007); client state lives in `AppContext` (auth + selected game)
  and `UiContext` (toast, color mode)
- **Routing:** React Router v7; the URL is the source of truth for the
  selected game
- **Auth:** `@react-oauth/google` → JWT from the API, kept in `localStorage`
- **Errors:** Sentry v11 (`@sentry/react`, production only, no IP
  inference), plus a route-level `ErrorBoundary`

## Scripts

```bash
npm run dev            # Vite dev server on :5173
npm run build          # tsc -b && vite build (CI check)
npm run lint           # ESLint (CI check)
npm run format         # Prettier write
npm run format:check   # Prettier check (CI check)
npm test               # Vitest unit tests
npm run test:e2e       # Playwright (starts its own dev server on a free port)
npm run test:e2e:docker # the same in Playwright's Linux image, as CI runs it
```

Day-to-day commands run inside Docker
(`docker compose exec frontend …`), but the toolchain also works directly on
the host after `npm install`.

## Testing

- **Unit:** Vitest + Testing Library (`src/**/*.test.{ts,tsx}`)
- **E2E:** Playwright specs in `e2e/`; all API calls are intercepted with
  route mocks (`e2e/fixtures.ts`), so the runner needs only the Vite dev
  server, which `playwright.config.ts` starts itself on a free port and never
  reuses, so copies of the repo can run e2e side by side. `E2E_BASE_URL`
  targets a dev server you already started instead.
- **Phones:** tests tagged `@phone` (`ON_PHONE` in `e2e/fixtures.ts`) run on
  the `iphone` (iPhone 15, WebKit) and `android` (Pixel 7, Chromium) projects
  instead of desktop Chrome. `touchDrag` sends real touch input on Chromium.
  Playwright can't send touch moves to WebKit, so there it dispatches the
  pointer and touch events iOS WebKit sends for a finger, and `panAfter`
  replays iOS starting its own pan, which cancels the pointer. The app's
  handlers run, but the browser never pans or scrolls. Tests of the browser's own panning call `needsRealTouch`,
  which skips them on WebKit. Neither project is a real phone, so check
  gestures on a device as well. macOS's WebKit isn't the Linux build CI runs
  and can fail where CI passes (a click after scrolling lands on `<html>`), so
  judge iPhone results with `npm run test:e2e:docker`.
- **Screenshots:** `e2e/phone-screens.spec.ts` compares the dex, a detail page
  with Previous and Next, the team builder, Compare and Favorites on both phones with
  the PNGs in `e2e/phone-screens.spec.ts-snapshots/`. Those are Linux renders
  from Playwright's Docker image, where CI runs, so a plain `npm run test:e2e`
  skips the comparisons on macOS (`ignoreSnapshots`). With Docker running:

  ```bash
  npm run test:e2e:docker                          # the suite as CI runs it
  npm run test:e2e:docker -- --update-snapshots    # rewrite the baselines
  npm run test:e2e:docker -- --grep @phone         # only the phone tests
  ```

  A UI change commits its updated PNGs, so the pull request shows each screen
  before and after. Each comparison tolerates about 100 differing pixels per
  screen. A `@playwright/test` bump changes the browsers and the Docker image,
  so if its screens differ by more than that, run
  `npm run test:e2e:docker -- --update-snapshots` on that branch. When CI
  fails, its `playwright-report` artifact holds the
  HTML report, traces, and each screenshot's expected, actual and diff images.
