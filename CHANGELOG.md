# Changelog

Changes are listed newest first. Each entry notes the affected layer and the principle it relates to where relevant.

---

## 2027-01-02

### Frontend
- **New:** the dex page has a "Not caught" filter for signed-in users, first in the type filter row. It hides the Pokémon caught in this game, combines with the type filters (a Pokémon must match both) and, like them, covers the whole regional or national view, hides the section jumps and resets when the game or view changes. Marking a card caught removes it, and "No Pokémon left to catch here" shows when every Pokémon of the selected types is caught; types nothing matches show no message. "clear" resets both kinds of filter. Until the caught list has loaded the chip is disabled and the count is left out, so a slow or failed request never makes either treat everything as uncaught.
- **New:** signed-out visitors see "Sign in to track what you've caught" where the caught count would be. Signing in stays in the header. "Team builder" and "Compare" now wrap onto a second line together when the row is too narrow.
- **Fix:** marking a Pokémon caught before the caught list has loaded no longer creates a one-entry list that passes for the full one. The card updates once the list arrives.
- **Fix:** marking several Pokémon in quick succession no longer flips one back while its request is in flight. The caught list is refetched once, after the last request settles, and a failed one undoes only its own change.
- Tests: `e2e/caught-progress.spec.ts` covers the filter from the keyboard, and the filter and prompt at 375px with AA contrast in light and dark mode. `e2e/phone-screens.spec.ts` compares both on each phone in both modes.

---

## 2027-01-01

### Backend
- **Security:** nokogiri 1.19.7 → 1.19.8, action_text-trix 2.1.19 → 2.1.20, omniauth 2.3.1 → 2.4.3, bootsnap 1.26.2 → 1.27.1, crass 1.0.9 → 1.0.10, simplecov 1.3.2 → 1.3.3, debug 1.11.1 → 1.11.2, msgpack 1.8.7 → 1.8.8 and rdoc 8.1.0 → 8.2.0, each the first release that clears its bundler-audit advisories. thruster 0.1.28 → 0.1.29 clears the HIGH Go stdlib and golang.org/x/net findings Trivy reported in the `thrust` binary. (OWASP A06 — Vulnerable and Outdated Components)
- **Security:** Ruby 4.0.10 → 4.1.0, in the base image (`ruby:4.1.0-slim`) and `backend/.ruby-version`. Ruby bundles its own copy of debug outside the app's bundle; 4.0.10 ships the vulnerable 1.11.1 and 4.1.0 ships 1.13.3. `BUNDLED WITH` moves to 4.1.4, the Bundler that ships with Ruby 4.1.0. No application code changes.
- **Chore:** pg 1.7.1, puma 8.2.0, sidekiq 8.1.8, googleauth 1.17.10, jwt 3.4.0 and redis 6.1.1, with their dependencies. jwt 3.4.0 logs a deprecation warning for HS256 secrets under 32 bytes; `openssl rand -hex 64`, which `.env.example` recommends for `JWT_SECRET`, is well over that.

### Frontend
- **Security:** minimatch 11.0.4 → 11.0.25 and its dependency `@isaacs/nonrecursive-glob-match` 1.0.3 → 1.1.13, lockfile only. `npm audit` reports no vulnerabilities. Both are development dependencies (ESLint and typescript-eslint).
- **Chore:** 17 minor and patch updates, including Vite 8.4, ESLint 10.17, `@sentry/react` 11.29 and Playwright 1.66, plus `@testing-library/jest-dom` 8, which now requires Vitest 5.
- Tests: the five Android phone screenshot baselines are re-rendered. Playwright 1.66's Chromium draws the edges of text slightly differently; bumping Playwright alone gives identical images, and no layout moved. The iPhone baselines are unchanged.

### CI/Security
- **Chore:** `actions/setup-node` v7.2.0 and `ruby/setup-ruby` v1.350.0, the first release that can install Ruby 4.1.0.

---

## 2026-12-03

### Frontend
- **New:** team builder links are shareable. The team lives in the URL (`/game/scarlet/team?members=sprigatito,pawmi`, species names in team order), and adding, removing or clearing members rewrites it in place (`replace`, so Back leaves the page in one step). The six-member cap and dedupe still apply; unknown names and any past the sixth drop out quietly. A "Copy link" button (`phoneButton`, 48px on phones) copies the page's address and shows a "Link copied" toast, or points to the address bar where the Clipboard API is unavailable. localStorage keeps each game's last team: a team URL without `members` restores it, and a team opened from a link becomes the saved team. Names the saved team can't render resolve against the game's national view, fetched only then. If that lookup fails, the names stay in the link and the page shows "Could not load this team" with a Retry button. `useFetchAllPages` now pulls every page for both the picker and that lookup, and stops at a failed page instead of re-requesting it in a loop; the picker shows "Could not load the dex" with Retry. Covered by `useTeam.test.tsx`, `TeamBuilderPage.test.tsx` and `e2e/team-builder.spec.ts`, which copies a link and opens it in a fresh browser on desktop and both phones; the phone team screenshots now show the button. ADR-013.

---

## 2026-12-02

### Backend
- **Security:** `backend/.ruby-version` moves from 4.0.9 to 4.0.10, so local and CI Ruby match the `ruby:4.0.10-slim` base image. Brakeman 8.1.1 reports Ruby 4.0.9 for CVE-2026-132825 (remote code execution), fixed in 4.0.10. CI's `ruby/setup-ruby` v1.342.0 already installs 4.0.10. Ruby 4.0.10 ships the default json 2.18.3, which fixes CVE-2026-33210, so `.trivyignore` drops that entry. (OWASP A06 — Vulnerable and Outdated Components)

### Frontend
- **Changed:** on phones, the team builder's "Clear team" and per-member remove buttons and Compare's clear (✕) buttons use `phoneButton`, the style Previous and Next use: each is a 48px target (the remove buttons were 32px, "Clear team" and the ✕ about 30px) with a bold label or a 20px icon, all at 4.5:1 or more in light and dark mode. Desktop keeps their compact sizes. `e2e/phone-screens.spec.ts` now also compares Compare with two Pokémon picked, and the team builder and phone page specs check the 48px targets.
- **Changed:** on phones, Previous and Next move from beside Back to a bar fixed to the bottom of the screen, above the home indicator (`env(safe-area-inset-bottom)`). They are two solid red buttons with white text (5.9:1), each half the bar's width and at least 48px tall, showing the chevron, number and name, with a long name cut short. At an end the button stays, outlined and disabled, reading "Previous" or "Next". The page pads its bottom by the bar's height, so the bar covers nothing. Only CSS moves it, so focus, `aria-disabled`, the live region and the reading order are unchanged, and desktop is as before. `phoneButton` (`src/components/phoneButton.ts`) is now the one phone style for small buttons: a 48px target, a bold 0.95rem label, a 20px icon, a focus outline, and `primary.light` instead of `primary.main` for red text in dark mode, where `primary.main` is 3.2:1 on the page. Back and the team builder's picker toggle take it too. The axe audit now also runs the detail, compare and team pages at phone width in dark mode, and waits for running CSS transitions first, since a button caught mid-transition read as 4.48:1. ADR-012.
- **Fix:** a sideways swipe on the detail page moves to the previous or next Pokémon on iPhones again (Safari, and Chrome, which uses WebKit there). It followed the finger a few pixels and sprang back. iOS WebKit honors `touch-action: pan-y` only by locking the page's horizontal scroll, still starts its own pan on a sideways drag, and fires `pointercancel` as soon as that pan has moved at all vertically, which ended the Pointer Events swipe. `useSwipeNavigation` now uses Touch Events, which keep arriving after the pointer is cancelled, and cancels a sideways drag's `touchmove`s so the browser doesn't pan; vertical drags are still the browser's. The thresholds, the 32px edge guard and the other gesture rules are unchanged. Chromium enforces `pan-y` itself, so Android and the e2e suite never showed it. On WebKit, `touchDrag` now dispatches the pointer and touch events iOS sends, and `panAfter` replays iOS's pan taking over; that test fails on the Pointer Events hook. ADR-012.
- Tests: the Playwright suite runs on an iPhone 15 (WebKit) and a Pixel 7 (Chromium) as well as desktop Chrome. Tests tagged `@phone` (`ON_PHONE` in `e2e/fixtures.ts`) run on both phones instead of desktop: the detail page's Previous and Next and swipe, the phone dex, header and page layouts, the favorites touch reorder, scroll restoration and the phone axe audit. The other 375px checks (encounters, evolution chain, team builder and analysis, type matchups) stay on desktop Chrome. Playwright can't send touch moves to WebKit, so there `touchDrag` dispatches the pointer events a finger would: the app's handlers run, but the browser never pans or scrolls. The three tests of the browser's own panning (a vertical drag on the detail page, a sideways scroller inside it, a swipe on a favorites card) call `needsRealTouch` and skip on WebKit, as do the notch tests, whose safe-area insets only Chromium can emulate. Neither project is a real phone.
- Tests: `e2e/phone-screens.spec.ts` compares the dex, a detail page with Previous and Next, the team builder and Favorites on both phones with committed screenshots, so a UI change shows each screen before and after in its pull request. The baselines are rendered in Playwright's Linux Docker image: `npm run test:e2e:docker` runs the suite there, and `-- --update-snapshots` rewrites them. On macOS a plain `npm run test:e2e` skips the comparisons.

### CI/Security
- CI: the `e2e` job runs the suite through `e2e/docker.sh` in Playwright's Linux image, whose tag follows the lockfile's Playwright, instead of installing Chromium on the runner. On failure it uploads `playwright-report` (the HTML report, traces and screenshot diffs) instead of `playwright-traces`.

---

## 2026-12-01

### Backend
- **Security:** rack-protection 4.2.1 → 4.2.2, websocket-driver 0.8.2 → 0.9.2 (with websocket-extensions 0.1.5 → 0.3.0, which 0.9.2 requires) and puma 8.0.3 → 8.0.4, lockfile only. bundler-audit and Trivy flagged rack-protection 4.2.1 for GHSA-pf75-2v58-7mxg (HIGH), fixed in 4.2.2, and websocket-driver 0.8.2 for GHSA-pf93-24xc-xgxc (CRITICAL), fixed in 0.9.0. bundler-audit flagged puma 8.0.3 for GHSA-4v6q-hvv7-49h9 and GHSA-rhww-p99c-hgj9, fixed in 8.0.4. omniauth (rack-protection) and actioncable (websocket-driver) already allow the new versions. No other gem changes version. (OWASP A06 — Vulnerable and Outdated Components)

---

## 2026-11-19

### Backend
- **New:** `GET /api/v1/pokemon/:id?game_id=&dex=` returns `neighbors: {previous, next}`, the entries either side of the Pokémon in the game's regional or national view, in the list row shape (`id`, `name`, `types` for the game's generation, `sprite_url`, `mythical`, `pokedex_number`). Each is `null` at an end of the view; both are `null` without `game_id`, for a Pokémon the view doesn't have, and for the national view before the national pass has stamped the game. Order is the view's number, then `pokeapi_id` for a tied number, and number 0 (Victini in Black and White) is a valid first entry. `DexView` now defines a view's membership and order for both the list endpoint and this lookup. The lookup reads the database only. ADR-012.

### Frontend
- **New:** the detail page moves to the previous or next Pokémon in the game's dex view, regional or national (`?dex=national` carries over). Previous and Next buttons sit beside Back and show the neighbor's number and name ("‹ #001 Sprigatito", "#003 Meowscarada ›"), the number only on phones, at 44px. The left and right arrow keys do the same, except with a modifier held, on auto-repeat, or in a field, menu or listbox. A move replaces the history entry, so Back returns to the list in one step; focus stays on the pressed button and a live region names the new Pokémon. At either end the button is `aria-disabled` and there's no wrap-around. Both neighbors are prefetched 250ms after a page settles, so a move renders from cache. Controls show only on a game route whose response names a neighbor. `pokemonQueryOptions` is now shared by the page, the game switcher and the prefetch. Covered by `NeighborNav.test.tsx`, `PokemonPager.test.tsx`, `e2e/pokemon-pager.spec.ts` and the axe audit. ADR-012.
- **New:** on touch screens, a sideways swipe on the detail page moves to the previous or next Pokémon. The page follows the finger and the new Pokémon slides in from that side; at an end it lags the finger and springs back. It commits past 30% of the width (at most 140px) or on a quick flick. Vertical scrolling, pull-to-refresh, pinch-zoom and the hide-on-scroll header are unchanged: the page is `touch-action: pan-y pinch-zoom` and the browser keeps every vertical pan. Touches within 32px of a screen edge are left to the system Back swipe, a mouse drag doesn't swipe, and with reduced motion the swipe moves without any animation. The detail isn't remounted, so its state behaves as after an evolution link. The move list is `overflow-x: clip` instead of `auto`: a scroll container claims sideways pans even when nothing overflows, so a swipe starting on a move was cancelled; its rows never overflowed. `followPointer` is now shared with the favorites drag. Covered by `useSwipeNavigation.test.ts` and real touch input in `e2e/pokemon-pager.spec.ts` at 375px. ADR-012.
- **New:** a detail page opened from Favorites steps through the favorites list in its saved order, and one opened from Compare swaps between the two compared Pokémon, with the same buttons, keys and swipe (names only, since neither list has dex numbers). Each compared Pokémon's name now links to its detail page. The list rides in history state, so it survives a reload; a copied link, a search hit and an evolution link open without it. `PokemonCard` takes the origin for its link, and `useFavorites` can be disabled so other detail pages don't fetch favorites. Covered by `useNeighbors.test.ts` and `e2e/pokemon-pager.spec.ts`. ADR-012.
- **Fix:** opening a page starts at the top. Nothing reset the scroll on navigation; it only looked that way because a loading spinner collapsed the page first, so a detail page already in the cache opened at the list's offset (1,665px down with the name off screen). `App.tsx` scrolls to the top when the path changes on a push or replace, and leaves Back and Forward to the browser's restoration; `?dex=` and `?loaded=` changes don't scroll. `e2e/navigation-scroll.spec.ts` opens a cached Pokémon from a scrolled list and goes Back between two detail pages.
- **Fix:** the phone app bar slides away and back smoothly in Safari again. Since 2026-11-17 it popped out and in with no animation (seen in the iOS 26.5 Simulator), because the bar carried a one-viewport-tall `::before` above itself, and Safari doesn't paint the slide of a bar that overflows its box. The red above the header now comes from a separate sticky `OverscrollFill` that `AppHeader` renders first. A top overscroll still reveals red, not the page background, with no gap between the status bar and the bar. The fill is 1px tall because Chromium won't paint its overflow from an empty box, and sticks at `top: -1px` so that row sits just above the viewport.
- **Fix:** on desktop, a trackpad bounce at the top no longer shows a dark band above the header. The overscroll fill covers it, and the desktop bar is solid `primary.main` in dark mode too, through a shared `BrandAppBar` (it had MUI's lighter Paper overlay).
- **Fix:** reloading, as pull-to-refresh does, no longer flashes the other color mode's page before the app mounts. A blocking same-origin `public/color-mode.js` (the static site's CSP allows no inline script) reads the stored `pokedex_color_mode`, falling back to the system scheme as `UiContext` does, and `index.html` sets the body to that mode's `background.default`. `CssBaseline` takes over once mounted, so toggling the mode still repaints the page.
- Tests: `e2e/mobile-header.spec.ts` checks that the sliding bar has no `::before` or `::after`, and simulates the bounce by pulling the whole page down, now on desktop too. `e2e/page-color.spec.ts` checks the page color while the app's entry module is held back, for the system scheme and for a stored mode that differs from it, and that the stored mode and the toggle win after mount. A phone with no safe-area inset shows no red row at the screen top once the bar has slid away.

### CI/Security
- **Security:** every `uses:` in `.github/workflows/` is pinned to the full commit SHA of the release it ran before, with the version in a trailing comment so Dependabot updates both. GitHub-owned actions are pinned too. No action changes version.
- **Security:** `ci.yml` declares `permissions: contents: read`, like the other three workflows. The repository default is already read-only, so nothing changes unless that default does.
- **Security:** Dependabot waits 7 days (`cooldown`) before proposing a new npm, gem or GitHub Actions release, so a malicious release that's pulled within days never reaches an auto-merged PR. The Docker base image's cooldown is set to 0 days, overriding Dependabot's implicit 3-day default, because its tags are rebuilt for Debian security fixes that don't arrive as security updates. Cooldown never delays security updates.
- **New:** `SECURITY.md` covers scope, private vulnerability reporting, supported versions and what to expect.
- The repository settings changed the same day: `gitleaks`, `trivy-image` and `trivy-config` became required checks on `main`, CodeQL default setup was turned on, and private vulnerability reporting was enabled.

---

## 2026-11-17

### Backend
- **New:** `GET /api/v1/pokemon/:id/encounters?game_id=` lists where a Pokémon is encountered in the game: one row per area and method with the level range, the encounter chance and its conditions, base game first, Sword/Shield's Isle of Armor and Crown Tundra rows labelled. The chance is the best total over condition states that take one value per kind of condition, so slots for no swarm and for the radio off add up. It reads `/pokemon/{id}/encounters` cache-only and answers `found`, `none`, `unavailable` or `pending`. With `none`, `evolves_from` names the stage it evolves from when the game has both (read cache-only from the species and its chain), so Lucario in Red points nowhere. `unavailable` comes from the new `games.encounters_available`, which `WarmEncountersJob` settles per game by caching each of its Pokémon's encounters (true at the first hit, false after a clean pass with none over a fully seeded dex), so Scarlet and Violet say PokeAPI has no data instead of "not in the wild". A cache miss enqueues the job once per game behind a Redis lock. `ApiCache` now accepts an empty array, PokeAPI's answer for a Pokémon with no encounters. ADR-010; ADR-002 has a status note. (ADR-002 — no PokeAPI call in the request)
- **Fix:** an evolution-chain link to a species whose default variety carries a form suffix no longer returns a 500. Stages linked by species name, and PokeAPI has no `/pokemon/oinkologne`, `/pokemon/wormadam` or `/pokemon/lycanroc`, only `oinkologne-male`, `wormadam-plant` and `lycanroc-midday`. Each step of `evolution_chain` now carries `pokemon_name`, the default variety's name, read in one query from the `pokemons` row whose `pokeapi_id` is the species id, so the request makes no new PokeAPI call. It falls back to the species name for a stage with no imported row. `name` and `evolves_from` stay species names. `GET /api/v1/pokemon/:name` renders 404 `{error: "Pokemon not found"}` when PokeAPI doesn't know the name, where it raised before. `spec/requests/api/v1/pokemon_spec.rb` follows the Oinkologne, Wormadam and Lycanroc links through the real adapter and checks that each bare species name returns 404.
- **Security:** puma 8.0.2 → 8.0.3 and thruster 0.1.27 → 0.1.28, lockfile only. bundler-audit flagged puma 8.0.2 with seven advisories (GHSA-86xc-wrr9-xmmq, GHSA-jm4r-w4xx-qxw7, GHSA-m5xw-3hrw-qcmf, GHSA-r885-m39c-939g, GHSA-rf6g-xhmp-gm7v, GHSA-x646-wp7c-h9mg, GHSA-xw3h-pgr9-3vg7), fixed in 8.0.3. Trivy flagged the `thrust` binary in thruster 0.1.27 for golang.org/x/net v0.59.0 (CVE-2026-78661, HIGH); 0.1.28 ships v0.62.0 and is built with Go 1.27.4, so `.trivyignore` drops the four Go CVEs it carried for 0.1.27's Go 1.27.1 (CVE-2026-111943, CVE-2026-78667, CVE-2026-78669, CVE-2026-97031). No other gem changes version. (OWASP A06 — Vulnerable and Outdated Components)

### Frontend
- **New:** the detail page's "Where to Catch It" section, between the base stats and the moves. Each row shows the area, the method, the level range and the chance ("up to" when conditions change it), with a short conditions line ("Night · Varies with the radio") and a DLC label. Six rows show at first, then a "Show all" toggle. A game PokeAPI has no encounters for says location data isn't available; a Pokémon not in the wild says so and, when the response names an earlier stage in the game, offers "Evolve it from …" as a link. `useEncounters` polls every 5 seconds while the backend is still caching. Covered by `EncounterList.test.tsx`, `utils/encounters.test.ts`, `e2e/encounters.spec.ts` (including a 375px phone) and two more detail pages in the axe audit.
- **New:** a Type Matchups section on the detail page lists the attacking types that hit the Pokémon for 4×, 2×, ½×, ¼× and 0× in the selected game, using the team builder's tiers. The chart follows the game's generation: `typeChart.ts` takes an optional generation for Gen 1's and Gen 2–5's differences and the types each lacks. The first of the game's abilities that changes incoming type damage, regular slots before hidden, is folded in from a small table in `utils/matchupAbilities.ts`, so Gengar has no Ground weakness in a Gen 3–6 game (Levitate) and has one from Gen 7 (Cursed Body). When the Pokémon may have another ability, each type it moves is tagged "with <Ability>" (Bronzong's Ground immunity "with Levitate"), and a tagged type that drops to 1× gets a 1× row. If species data is missing, the chart notes that ability data is unavailable and uses types only. The tier logic moves to `utils/typeDefense.ts` and the tier rows to `DefenseTierList`, which the team builder also uses; its output is unchanged and stays on the modern chart. `e2e/type-matchups.spec.ts` checks Bronzong's chart at desktop and phone widths, compares the tagged Ground chip's top and height with Poison's in the 0× row and the tag's centre with its chip's, and runs an axe audit in light and dark mode. ADR-011 records the decision.
- **Chore:** TypeScript 5.9.3 → 6.0.3 (`~6.0.3`). TypeScript 7 can't land yet: typescript-eslint, through 8.73.0, accepts only TypeScript `>=4.8.4 <6.1.0`. typescript-eslint stays at 8.72.2, which already accepts 6.0. Neither tsconfig uses an option 6.0 deprecates, and the build reports no new errors without `ignoreDeprecations`. `tsconfig.app.json` drops `DOM.Iterable` from `lib`: 6.0 moved its declarations into `DOM` and left `lib.dom.iterable.d.ts` as an empty stub. Strictness settings are unchanged.
- **Fix:** evolution-chain stages navigate to `pokemon_name`, and the current stage is the one whose `pokemon_name` matches the page, so Lycanroc is highlighted on `lycanroc-midday`'s page. Labels are unchanged. `EvolutionChain.test.tsx` covers the three chains, and `e2e/evolution-chain.spec.ts` clicks Lycanroc and lands on `/game/scarlet/pokemon/lycanroc-midday`.
- **Fix:** on iPhones the phone header's red runs unbroken from the top of the screen through the app bar while scrolling down, back up and at rest. Scrolling back to the top ends in Safari's rubber-band bounce, which pulled the sticky bar down and showed the page background (dark in dark mode) between the red status-bar strip and the bar. The bar now paints red above itself (a `::before` one viewport tall), so the bounce reveals red. With `viewport-fit=cover`, nothing handled `env(safe-area-inset-top)` either: where the page draws under the status bar, the toolbar sat under the notch. The bar now pads its top by the inset, and a fixed strip of that height keeps the notch red while the bar is slid away. The bar is a solid `primary.main` in both color modes (dark mode had lightened it with MUI's Paper overlay), and a `theme-color` meta of the same red tints Safari's status bar. Hide-on-scroll is unchanged. `e2e/mobile-header.spec.ts` sets a 59px top inset at 430×932 (iPhone 15 Pro Max) and, in light and dark mode, checks that every row above the toolbar is painted solid `primary.main` by the header or strip at rest, scrolled down, back at the top and with the bar pushed down as a bounce does.

---

## 2026-11-06

### Infrastructure
- **New:** production moves to its own domain: the SPA at `https://tonedex.app` and the API at `https://api.tonedex.app`, replacing `tonedex-web.onrender.com` and `tonedex-api.onrender.com`. `infra/render/main.tf` attaches each domain through the service's `custom_domains` (provider 1.9.1 has no separate resource) and sets `local.api_url` and `local.frontend_url` to them, so `VITE_API_URL`, the CSP, `CORS_ORIGINS` and `ALLOWED_HOSTS` change in the same apply. `CORS_ORIGINS` also keeps `https://tonedex-web.onrender.com`, `ALLOWED_HOSTS` also keeps `tonedex-api.onrender.com`, and the CSP's `connect-src` and `img-src` also allow `https://tonedex-api.onrender.com`, so the build that's live at the apply keeps working until its rebuild finishes; the only window left is a rebuild that goes live before `api.tonedex.app`'s certificate is issued. Links to the old web hostname keep working: the first lines of `src/main.tsx` send `tonedex-web.onrender.com` to the same path, query and fragment on `https://tonedex.app` without initializing Sentry or rendering, so that page never calls the API. `e2e/legacy-host-redirect.spec.ts` serves the old origin from the dev server and checks both the redirect and that the old page mounts nothing and makes no request off its origin while the redirect is pending. The old API hostname gets no redirect. `infra/render/README.md` has the ordered cutover runbook: Cloudflare DNS records (DNS only), apply from the PR branch before merging, certificate checks, merge, the Google OAuth client, then the smoke-suite variables and one smoke run. ADR-008 has a status note.

### Backend
- **Fix:** with a game, a Pokémon's `evolution_chain` lists only the species the game has: those with a `game_pokemons` row for it (regional or national, ADR-009), read in one query. Pikachu in Red shows Pikachu → Raichu with no Pichu, Eevee in Red has Vaporeon, Jolteon and Flareon only, and Onix in Red stands alone; Gold keeps Pichu, Brilliant Diamond's Eevee has no Sylveon, and Sword's Scyther has no Kleavor. Until the national pass has stamped the game (`national_seeded_at`), the chain falls back to the species introduced in or before the game's generation: `Generation.introducing` reads that from the national-dex number. Either way the filter adds no PokeAPI call. A stage whose parent is dropped becomes the root with no evolution details, and when that splits the chain (Tyrogue's in Gen 1) only the requested species' tree is kept. Outside a game, or for a species the game lacks (Turtwig opened from search in Sword, Sylveon in Red), the full chain is unchanged. Evolution methods are still PokeAPI's current ones.
- **New:** each step of a Pokémon's `evolution_chain` carries `sprite_url`. The adapter reads the species id from the chain payload's species URL, and `SpriteStore.species_url` resolves every stage by one rule: the mirrored copy under `public/sprites`, else PokeAPI's standard sprite URL for that id. It makes no database queries, no extra PokeAPI calls and creates no rows. `sprite_url` is `null` when the payload names no species URL. The controller passes `request.base_url`, as it does for the detail's own sprites.

### Frontend
- **New:** game URLs use the game's name, the PokeAPI version name already stored in `games.name`, instead of its database id: `/game/scarlet`, `/game/scarlet/team` and `/game/scarlet/pokemon/sprigatito`. The game selector, the default-game redirect from `/`, search, cards, the logo, the team builder's slots and evolution links all build the name form. Links by id (`/game/34`, `/game/34/pokemon/pikachu`) still work: `useRouteGame` resolves the segment by id and rewrites it to the name with `replace`, keeping the rest of the path and the query, so history holds only the name URL. Hooks, query keys and API calls keep the numeric id, resolved from the cached games list, so the API, the dex, favorites, team and caught behavior are unchanged. The dex and team pages show "Game not found" for an unknown game name, and the error if the games list fails to load. ADR-005 has a status note. The e2e suite visits the name form, and `e2e/browse.spec.ts` deep-links a name URL and checks that an id URL lands on the name URL.
- **New:** every evolution-chain stage, linear or branching, shows the Pokémon's sprite above its name at every width, and the current stage keeps its highlight. Sprites are 64px (56px on phones) with negative margins that trim the PNGs' transparent border, so stacked chains stay short. A stage with no `sprite_url`, or whose image fails to load, shows its name only. `e2e/evolution-chain.spec.ts` checks every stage's sprite loads above its name in each chain shape at 375px and desktop, and that a missing or failing sprite leaves just the name. The e2e fixtures serve a placeholder PNG for `/sprites/*`.

---

## 2026-11-05

### Backend
- **Chore:** Ruby 3.3.13 → 4.0.9. The base image is `ruby:4.0.9-slim` (still Debian 13) and `backend/.ruby-version` matches, so CI tests on 4.0.9 too. No gem changes version: every locked gem supports Ruby 4.0. The lockfile's `BUNDLED WITH` moves from 2.5.14 to 4.0.20, the Bundler that ships with Ruby 4.0.9, so builds no longer download and switch to Bundler 2.5.14 (a release that predates Ruby 4.0). Ruby 3.4 and 4.0 changes that could reach this code (chilled string literals, CGI reduced to `cgi/escape`, `Set` in core, logger and pstore becoming bundled gems, Net::HTTP no longer defaulting a request body's Content-Type) need no code change, and the suite runs with `-W:deprecated` without warnings. `.trivyignore` ignores CVE-2026-33210 in Ruby 4.0.9's default json 2.18.0: the app loads the bundled json 3.1.0 and never parses with `allow_duplicate_key: false`, the advisory's only trigger.
- **Security:** in production, OmniAuth's `allowed_hosts` is Rails' `config.hosts`, the list parsed from `ALLOWED_HOSTS`. The Sidekiq sign-in builds callback URLs only for those hosts and fails with `invalid_host` on a forged `Host` or `X-Forwarded-Host`, even without Rails' host check, and OmniAuth 2.3's forgeable-host warning stops. With `ALLOWED_HOSTS` unset, and in development and test, OmniAuth behaves as before. `config/omniauth_allowed_hosts.rb` holds that rule; `spec/config/omniauth_allowed_hosts_spec.rb` covers it per environment and `spec/requests/omniauth_hosts_spec.rb` covers both OmniAuth phases.
- **New:** ability descriptions. `GET /api/v1/pokemon/:id` returns `description` (the selected game's English flavor text, with a fallback chain for BDSP, Legends: Arceus, Legends: Z-A and Scarlet/Violet's gaps, then `short_effect`) and `short_effect` for each ability, cleaned of textbox line breaks, soft hyphens and zero-width spaces. The request reads `/ability/*` cache-only (`PokeapiClient` `cache_only:`), so a miss gives `description: null` and no PokeAPI call (ADR-002). The seed jobs warm each imported Pokémon's abilities; `rails pokedex:warm_abilities` enqueues `WarmAbilitiesJob` once to backfill games seeded before this.
- **Fix:** ability lists match the selected game's generation through `past_abilities`. Gen 1–2 games list none, Gengar has Levitate in Gen 3–6, and Pikachu has no hidden ability in Gen 3–4. Current games are unchanged.
- **Fix:** Legends: Z-A lists the Lumiose City dex (232 species) in region kalos, not Scarlet/Violet's Paldea dex. `GAME_TO_POKEDEX` maps `legends-za` to `lumiose-city`, game seeding takes the region from the dex when the version group names none, and the `FixLegendsZaPokedex` data migration repoints an existing row and deletes its Paldea `game_pokemons` so it reseeds on the next visit. Sprites for Xerneas and Yveltal are mirrored.
- **New:** a national view per game (ADR-009). `GET /api/v1/games/:id?dex=national` lists every species in the game's data: the species whose learnsets name the game's version group, plus every species in all of its dexes (X/Y Coastal and Mountain, the Sword/Shield and Scarlet/Violet DLC dexes, Z-A's Hyperspace), plus the regional rows. Sword/Shield goes from 400 to 664, Scarlet/Violet from 400 to 733, X/Y from 153 to 721, and Mew appears in 34 of 36 games. The default regional view lists the same Pokémon as before.
- **New:** `SeedNationalDexJob` fills every game's national view in one background pass over species, enqueued once by the first national request (or `rails pokedex:seed_national`, `FORCE=1` to redo all), and the view reports `seeding: true` until it finishes. Migration: `game_pokemons.regional`, `games.national_seeded_at` and `pokemons.mythical` (from `is_mythical`). National-only rows have no regional number and never overwrite one; the regional seed promotes them.
- **New:** page one of either view carries the whole view's `pokemon_ids` and `dex_numbers`; list rows and the detail page carry `mythical`; `GET /api/v1/pokemon/:id?game_id=&dex=national` returns the national number.
- **Refactor:** the seed jobs share an `EnqueueOnce` concern for their Redis lock. The regional trigger and `SeedAllPokemonJob` look at regional rows only.
- **Sprites:** the 29 species no game had listed before (Xerneas, Yveltal, Meltan, Melmetal, Kubfu through Calyrex, Walking Wake through Pecharunt) are mirrored and committed.
- **Fix:** `SeedAllPokemonJob` enqueues each game through `SeedGamePokemonJob.enqueue_once`, so the per-game lock is held from the fan-out on and a visitor can't start a second crawl of the same game.
- **New:** each step of a Pokémon's `evolution_chain` carries `evolves_from`, the species it evolves from (`null` for the base), so the flat depth-first list keeps the tree's parent links and clients can tell branches from a linear chain.
- **Chore:** the Ruby base image moves from 3.3.3-slim to 3.3.13-slim (Debian 13), the base stage runs `apt-get upgrade`, and `backend/.ruby-version` matches. Every outdated gem is updated, including Puma 8, sentry-ruby 7, redis 6 and Sidekiq 8.1.7. Dependabot watches the Dockerfile and groups minor and patch updates into one weekly PR per ecosystem.

### Frontend
- **Fix:** favorites reorder by dragging on phones and other touch screens. The page used HTML5 drag-and-drop, which mobile browsers don't start from a touch: the touch began a scroll (`pointercancel`), no `dragstart` fired, and only the move buttons worked. A `usePointerReorder` hook now drives dragging with Pointer Events, one path for mouse, touch and pen. A mouse still drags from anywhere on a card; touch and pen drag from a ⠿ handle between the move buttons, which has `touch-action: none`, so a swipe anywhere else still scrolls the page. The list reorders live and the order saves on release, as before, except that a drop that leaves the order unchanged saves nothing; a mouse drag also ends without saving if its release never arrives (a context menu or focus loss). A drag near the top or bottom of the viewport scrolls the page, and the drop doesn't open the card. The move controls show on devices without hover at any width, and they now sit inside their grid cell: the card's `height: 100%` had pushed them below it, where the next row's cards covered part of the move buttons on phones. `e2e/mobile-pages.spec.ts` drags a handle with real touch input (checking the live order, the PATCH and the order after reload) and swipes a card to check the page scrolls without reordering; `e2e/favorites.spec.ts` covers mouse dragging.
- **New:** each member entry in the team builder's defensive overview shows the member's own type badges beside its name, in its type order, so its weaknesses and resistances read against its typing. On narrow entries the badges wrap below the name.
- **New:** ability chips are buttons (`aria-expanded`) that open a full-width panel under the chip row with the description, a muted "In battle:" line when the short effect differs, and the Hidden label, which works on touch unlike the old hover title. Gen 1–2 games note that abilities arrived in Gen 3. The axe audit runs with a panel open.
- **New:** the team builder's defensive overview lists each member instead of each attacking type: the member's sprite and name, then the types that hit it under separate 4×, 2×, ½×, ¼× and 0× (immune) tiers, with empty tiers left out and unlisted types noted as 1×. Screen readers hear each tier as text ("4 times damage from", "Immune to") rather than the symbol. `memberDefense` replaces the type-grouped `defenseSummary`; offensive coverage is unchanged.
- **Fix:** the evolution chain stacks its stages vertically on phones (below `sm`), each card full width with a ↓ arrow and its condition between them. In one row, a chain wider than the 311px section, such as Sprigatito → Floragato → Meowscarada (about 390px), wrapped its last step onto a second row that started with an orphaned arrow, offset from the stages above. Two-stage chains fit and never wrapped. Branching chains render the real evolution tree at every width: the chain runs straight down while a stage has one evolution (Oddish → Gloom), and under a stage with two or more, an outlined column per branch holds that branch's own ↓ arrows, conditions and stages. So Vileplume and Bellossom sit under Gloom, not beside it, and Wurmple splits into Silcoon → Beautifly and Cascoon → Dustox. A chain is branching when one stage is the `evolves_from` of two or more others. The detail page fills its 900px maximum, because as a centred flex item it shrank to its content and left a branch grid too little room. `e2e/evolution-chain.spec.ts` covers single, two-stage, three-stage and branching chains at 375px and desktop, checking against PokeAPI's trees for Eevee, Oddish, Wurmple and Charcadet that every stage sits in the branch column of the stage it evolves from, and that each arrow shares a column with, and sits directly above, its target.
- **New:** a Regional/National toggle on the game page and the team builder, kept in the URL as `?dex=national` and carried onto detail links and game switches. The query key is `["game", gameId, dex]`.
- **New:** a Mythical label on cards and the detail header.
- **Fix:** the caught counter counts only caught Pokémon in the list shown, so national-only catches don't inflate the regional total. Dex-section jumps bucket the numbers actually present, which are sparse in the national view.
- **New:** phone layouts. Below the `sm` breakpoint the header is one 56px row (logo, game selector, a search button and an account menu holding favorites, color mode and sign-in) that hides on scroll down; the dex is a three-column grid of equal-size compact cards with sideways-scrolling filter and jump rows; and the detail, compare, team, favorites and 404 pages fit 375px.
- **New:** switching games keeps the page. The team builder stays on the team builder, and a detail page stays on its Pokémon when the new game's dex has it; otherwise the switch opens the new game's dex.
- **New:** the team builder's picker collapses when the team fills and has a Show/Hide toggle, and team slots link to the member's detail page. The defensive overview groups attacking types into Weak, Resists and Immune rows with the sprites of the members each affects (4× and ¼× marked), and the offensive check reads "No strong attack against:".
- **Accessibility:** `e2e/a11y.spec.ts` runs axe on the detail, compare, team, favorites and 404 pages at desktop and phone widths, with no exclusions. Header search is a named combobox, the game select and card toggles are named, and card toggles expose `aria-pressed`.
- **Chore:** build, test and lint tooling majors: Vite 8, `@vitejs/plugin-react` 6, Vitest 5, jsdom 30, `@testing-library/jest-dom` 7, ESLint 10. The dev image moves to Node 22, matching CI and Render. npm packages are also updated within range, clearing the Dependabot alerts.
- **Dependency:** MUI 7 → 9 (`@mui/material` and `@mui/icons-material` 9.5; MUI skipped 8). v9 drops system props and the deprecated slot props, so Typography and Box system props in `AppHeader` and `ErrorBoundary` move into `sx`, the game menu's `PaperProps` becomes `slotProps.paper`, and the compare picker's `inputProps` becomes `slotProps.htmlInput`. A game menu opened by pointer no longer draws the focus tint on the selected game. MUI's supported browsers rise to Chrome 117, Firefox 121 and Safari 17.
- **Dependency:** `@sentry/react` 10 → 11.11. v11 replaces `sendDefaultPii` with `dataCollection`, whose unset default lets Sentry infer the visitor's IP, so `Sentry.init` sets `dataCollection: { userInfo: false }` to keep v10's behaviour. The DSN, production-only `enabled`, environment and 0.2 trace sample rate are unchanged. Other v11 defaults apply: non-`Error` values and messages get a synthetic stack trace (`attachStacktrace`), and tracing streams spans, though the app adds no tracing integration. v11 needs Node 20.19+, TypeScript 5.0.4+ and Safari 15+, all already met.

### Tooling
- **Test:** each Playwright e2e run starts its own Vite dev server on a free port (`--strictPort`) and never reuses a server it didn't start, so two copies of the repo can run e2e at once without one testing the other's code. `E2E_BASE_URL` opts in to a dev server that's already running. CI still starts a fresh server per run.

### Docs
- ARCHITECTURE's ability data flow and payload, and a status note on ADR-002 for cache-only request reads.
- ADR-009, a status note on ADR-002, and ARCHITECTURE's regional and national data flow, columns and query keys.
- **Refresh:** README and ARCHITECTURE match what has shipped. Both describe the CSP as enforcing and the deploy gate; ARCHITECTURE lists the ToneDex project and Production environment, game switching, the smoke suite and `SeedAllPokemonJob`'s fan-out. README gains the national view, the team builder changes, phone layouts, the smoke suite, Dependabot, current versions and suite sizes, and drops the Screenshots section, whose images were never committed.

---

## 2026-11-04

### Infrastructure
- **Deployed:** production runs on Render, region ohio, with every resource declared in Terraform under `infra/render` (`render-oss/render` provider, ADR-008): the `tonedex-api` web service (Docker, Thruster on `HTTP_PORT` 10000, `/up` health check, `db:migrate` before each deploy), the `tonedex-worker` Sidekiq worker, the `tonedex-web` static site (SPA rewrite, security headers, CSP), `tonedex-db` (Postgres 15, private network only), `tonedex-redis` (Key Value, free plan, `noeviction`) and the `tonedex-backend` env group the api and worker share. `plan` and `apply` are run by hand; state is local and gitignored. The first seed copied the development `api_caches` table in, so it made no PokeAPI calls.

- **Fix:** `infra/render` declares the ToneDex project and its Production environment and places every resource in it, matching the dashboard, so `apply` no longer tries to move services out of the environment. An existing stack imports the project once before its next apply (see `infra/render/README.md`).
- **New:** deploys wait for CI. `tonedex-api`, `tonedex-worker` and `tonedex-web` set `auto_deploy_trigger = "checksPass"`, so Render deploys a commit on `main` only after its GitHub checks pass; before, every push deployed at once.
- **Security:** the static site's CSP is enforced: it is sent as `Content-Security-Policy` instead of `Content-Security-Policy-Report-Only`. `frontend/e2e-smoke/csp.spec.ts` loads every route signed out at desktop and phone widths, plus Google sign-in, and fails on any CSP console message; it passed against the report-only header, so the policy needed no new sources.

### Backend
- **Fix:** production boots from a single `DATABASE_URL`. `config/database.yml` has one `production` entry, `solid_cache` and its schema are gone, and the cache store is `:memory_store`.

### CI
- **New:** the `backend-image` job in `ci.yml` builds the production backend image and waits for `/up` to answer 200 against Postgres and Redis service containers.
- **New:** `terraform.yml` runs `terraform fmt -check`, `init -backend=false` and `validate` on `infra/`, without credentials. Both workflows' five jobs are required checks on `main`.
- **New:** a scheduled, read-only Playwright smoke suite against production (`frontend/e2e-smoke`, `.github/workflows/smoke.yml`, run locally with `npm run test:smoke`). It runs weekly, Sundays 14:17 UTC, and on demand.

### Docs
- **README** gains the live URL, a Screenshots section, a Render architecture sketch, suite sizes, a security-posture section and the dev and production `VITE_API_URL` values. **ARCHITECTURE** gains a Deployment section, **CLAUDE.md** a deployment rule (agents never run `plan` or `apply`), and `.env.example` documents the production-only `SECRET_KEY_BASE`, `DATABASE_URL`, `ALLOWED_HOSTS` and `HTTP_PORT`.

### Backend
- **Security:** loofah 2.25.2 → 2.25.3, nokogiri 1.19.4 → 1.19.7 and rails-html-sanitizer 1.7.1 → 1.7.2, for advisories published after the 2026-11-01 audit; the first CI run on GitHub caught them. (OWASP A06 — Vulnerable and Outdated Components)
- **Removed:** the `pokemon_moves` table, `PokemonMove` and `PokemonImporter#link_move`. Nothing ever wrote the table: the detail page reads move lists from the cached PokeAPI payload. `PokeapiAdapter#pokemon_moves_for_game` and `#pokedex_count_for_game`, `PreloadGamePokemonJob`, `WarmMoveCacheJob` and the one-off `backfill:past_types` task had no callers and are gone too.
- **Removed:** `CacheService`. It was a pass-through to `ApiCache` left over from the Redis cache option; `PokeapiClient` takes the model directly.
- **Refactor:** one `Generation` lookup maps PokeAPI generation names to numbers for both game seeding and `Pokemon#types_for_generation`; the adapter's roman-numeral parser is gone.
- **Refactor:** `Favorite` drops its `default_scope`; the favorites index orders by position explicitly.
- **Security:** `/up` reports a failing check by error class only and logs the message, which can name internal hosts.
- **Chore:** Rails scaffolding with no role here is removed: Action Mailer (railtie, base mailer, layouts and config), `bin/ci` with `config/ci.rb` (it ran RuboCop against a config that didn't exist; the project uses standardrb), `bin/jobs` (solid_queue) and `bin/rubocop`.
- **Fix:** the Sidekiq login page heading reads ToneDex.

### Frontend
- **Security:** `npm audit fix` clears every high and low npm advisory (vite, undici, react-router, postcss, zod, brace-expansion and others, all within existing semver ranges; `package.json` is unchanged). Fifteen moderate advisories in the ESLint, typescript-eslint and Vitest tooling remain, since the only fix npm offers is a downgrade.
- **Chore:** `App.css`, `index.css` and the Vite logo, none of which were imported, are removed. `GamePage`'s styled components move to `GamePage.styles.ts`. React Query devtools become a dev dependency, and the package is named `tonedex-frontend`.
- **Refactor:** `fetchJson` handles 204 responses, so the DELETE and reorder calls share its 401 and 429 handling instead of repeating it.

### CI
- **Fix:** the backend job sets placeholder `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `SIDEKIQ_ALLOWED_EMAIL` at job level. The OmniAuth initializer fetches them at boot, so `db:schema:load` raised `KeyError` on the first run on GitHub (earlier runs had only happened inside the dev container, where the real values exist).
- The e2e job no longer boots Docker Compose. Every API call is mocked, so Playwright's `webServer` starts the Vite dev server and that is the whole stack.

### Docs
- **CLAUDE.md** is rewritten: the architecture sections that duplicated ARCHITECTURE.md become a pointer plus the invariants an agent must keep, and it gains a Gotchas section (the worktree bind-mount trap with a verified one-off-container command, the `RAILS_ENV` override, the secrets-file rule, Brakeman, Thruster's port) and a Conventions section (commits, styling, docs, no planning in the repo).
- ADR-002 is retitled to say what it decides (seed through background jobs, never inside a request); the file name is unchanged. ADR-008 drops scheduling and personal context. ARCHITECTURE, CLAUDE.md and the backend README match the removals above. The desktop-app preview config `.claude/launch.json` is no longer tracked.

---

## 2026-11-02

### Frontend
- **Renamed** the app from PokéManiac to ToneDex: the header logo (styled as TONEDEX, with plain text "ToneDex" for screen readers), the page title, the Sidekiq login page and the docs. Domain examples in comments and `.env.example` now use `example.com`.
- **Copy:** generic "Pokédex" wording in the UI and README now says "dex" (the 404 page links "Back to ToneDex").
- **Fix:** `GamePage` passes lint again. The `?loaded=` restore depth is state instead of a ref, since render reads it; clearing the section-jump target stays in its effect, with the reason noted, because it depends on whether the card is in the DOM yet.

### Backend
- **Removed:** `config/initializers/content_security_policy.rb`. It never took effect: API-only Rails leaves the CSP middleware out of the stack, so no response carried the policy. The Sidekiq UI, the only HTML Rails serves, sets its own CSP. `API_ORIGIN`, which only that file read, is gone too.

### Docs
- **README** rewritten for a public audience: what the app does, how it works, a quick start that works on a fresh clone (copy `.env.example`, then `db:prepare`), how to run the tests, and links to ARCHITECTURE and the ADRs.
- **License:** MIT for the code, plus a fan-project disclaimer: Pokémon names, sprites and data belong to their owners and aren't covered.
- **Fix:** CLAUDE.md no longer calls `GAME_TO_POKEDEX` tech debt; `games.pokedex_name` has been authoritative since 2026-07-08, so adding a game is a DB insert.
- **Fix:** ARCHITECTURE, CLAUDE.md, the READMEs and ADRs 001–007 match the code again: the service and job lists (`PokemonImporter`, `SpriteStore`, `MirrorSpriteJob`), seeding that auto-refreshes instead of asking for a reload, the search throttle that replaced the games one, the health check's Redis ping, and status notes on superseded or refined decisions. `backend/README.md` replaces the Rails generator placeholder. In older entries, a wrong ADR link (003 → 005) and two misdated headers are corrected.

---

## 2026-11-01

### Infrastructure
- **Removed:** the Heroku config (`heroku.yml`, `app.json`, `Procfile`). It was never deployed, and the account is cancelled. Heroku and dyno wording in ARCHITECTURE, CLAUDE.md and code comments is now platform-neutral; Render specifics land once production is live (ADR-008).
- **CI:** Brakeman runs through `bundle exec` (the binstub's `--ensure-latest` fails whenever a newer release exists), and bundler-audit runs `check --update`, so a fresh GitHub runner gets the current advisory database.

### Backend
- **Security:** against a fresh advisory database, bundler-audit flagged 23 gems. A conservative, minor-level update of just those gems clears it: Rails 8.1.2 → 8.1.4, rack 3.2.5 → 3.2.8, puma 7.2.0 → 7.2.1, jwt 3.1.2 → 3.3.0, oauth2 2.0.18 → 2.1.0 and nokogiri 1.19.1 → 1.19.4, among others. No code changes; RSpec, standardrb and Brakeman pass. (OWASP A06 — Vulnerable and Outdated Components)

### Docs
- **Fix:** ARCHITECTURE and CLAUDE.md describe frontend state as it is: `AppContext` holds auth and the selected game, `UiContext` holds toast and color mode, and the deleted `moveCache` is gone. The query-key list gains `move` and `suggestions`.

---

## 2026-10-30

### Docs
- **Decision:** ADR-008 settles production hosting: Render, with every resource in Terraform (`infra/render`, applied by a human) and GitHub settings managed by hand.

---

## 2026-07-22

### Frontend
- **Accessibility:** Type-badge contrast audited — 9 of 18 pairings failed WCAG AA with white text; per-badge text color now puts every pairing at ≥5.59:1. Route changes move focus to the main region so keyboard/screen-reader users land on the new content.
- **Feature:** Infinite-scroll depth persists as `?loaded=` (history-replacing); back-navigation and refresh refetch to that depth so native scroll restoration has the content height it needs.
- **Feature:** Dex-section quick-jump — "Jump to" chips per 50 dex numbers on large dexes load through the target section and smooth-scroll to it; floating back-to-top for the return. (Shipped in place of generation tabs: regional dex ordering interleaves generations non-contiguously.)
- **Refactor:** Toast + color mode moved to a dedicated `UiContext`, so toast churn no longer re-renders every auth/game consumer; `AppContext` keeps auth + selected game.

### Backend
- **Refactor:** `PokemonImporter` extracted from `PokeapiAdapter` — the importer owns all ActiveRecord writes (concurrency-safe upserts, backfills, association linking, sprite-mirror enqueue); the adapter is a pure payload transformer with no AR references. Public API unchanged; 141 specs passed as-is.

---

## 2026-07-09 to 2026-07-13

### Backend
- **Feature:** Self-hosted sprites — `SpriteStore` mirrors PokeAPI sprite PNGs into `public/sprites/` (committed to git; production disks are ephemeral, so the mirror must ship in the image). `PokemonSerializer` serves mirrored URLs rooted at the request origin and falls back to the original PokeAPI URL for unmirrored files. `rails pokedex:mirror_sprites` backfills idempotently; `MirrorSpriteJob` (enqueued by the adapter) covers newly created pokemon. Fixes broken card images under fast scrolling — `raw.githubusercontent.com` throttles request bursts. *(Don't put a third party's rate limits in your render path)*

### Frontend
- **Fix:** Card sprites load lazily (`loading="lazy"` — only near-viewport images fetch, verified 14/40 on first paint) and show a pokéball placeholder on load failure instead of the browser's broken-image icon.
- **Feature:** Search-bar autocomplete — typing (2+ chars, 200ms debounce) shows up to eight matches with their self-hosted sprites, prefix matches first. Arrow keys highlight, Enter selects, Escape/click-outside dismiss; Enter with no highlight still runs the full search for unseeded names. Backed by a new DB-only `GET /api/v1/pokemon/suggestions` endpoint that never touches PokeAPI, so it's safe per keystroke.
- **Feature:** Comparison view at `/compare` — two autocomplete pickers, side-by-side stat bars with the winning stat highlighted per side, and base-stat totals (ties stay neutral). Selection is URL state (`?left=&right=`), so comparisons are shareable.
- **Accessibility:** Favorites reorder is keyboard-operable — move-earlier/later buttons per card (hover- or focus-revealed, boundary-disabled) with a polite `aria-live` announcement; drag-and-drop unchanged for mouse users.
- **Fix:** The game-less `/pokemon/:name` route (compare, favorites, deep links) showed no moves section; it now defaults the moves context to the game being browsed, falling back to Scarlet — the section title names the game used.
- **Chore:** Pokéball favicon replaces the stock Vite logo.
- **UX:** One search bar — the AppBar search now navigates within the selected game's context (`/game/:id/pokemon/:name`), so results are full detail pages with moves, caught toggle, and dex number; the dex grid's redundant name-filter box is gone (type chips remain, and whole-dex auto-fetch keys off them). *(User feedback: two look-alike inputs with different behaviours felt awkward.)*
- **Feature:** Team builder at `/game/:gameId/team` (entry point on the dex filter bar) — assemble up to six Pokémon from the current game's dex with a filterable picker, see a per-attacking-type defensive overview (weak vs. resist counts, net weaknesses highlighted) and STAB offensive-coverage gaps. Backed by a Gen-6+ type chart and pure analysis functions with 17 unit tests; the team persists per game in `localStorage`. *(Modern-chart simplification for older gens noted in code.)*
- **Fix (test infra):** Vitest 4 launches Node with `--localstorage-file` and no valid path, so Node's broken experimental webstorage shadowed jsdom's Storage in tests ("localStorage.removeItem is not a function"). The test setup now installs a real in-memory Storage.

---

## 2026-07-08

### Repository
- **Chore:** The backend, docs and infra config join the repository alongside the finished React Query migration, committed in logical chunks. Added `.gitignore` coverage for Playwright artifacts and a root `.env.example` documenting every env key.

### Frontend
- **Fix:** `GameSelector`'s auto-navigate hijacked deep links — `useMatch("/game/:gameId")` doesn't match deeper routes, so any detail-page URL bounced back to the grid, making detail pages unreachable. Auto-select is now scoped strictly to `/`, and the selector matches `/game/:gameId/*` so it shows the current game on detail pages. Caught by three failing Playwright specs; all 12 now pass. *(URL as source of truth — see ADR-005)*
- **Feature:** Dark mode now extends to styled-components — the MUI theme is shared via styled-components' `ThemeProvider` (typed via `styled.d.ts`), and all hardcoded light-mode colors were replaced with palette tokens (cards, game page, detail sections, favorites, search, selector, stat bars, evolution chain, move table). Verified in-browser in both modes. *(A theme toggle that themes half the UI is worse than none)*
- **Feature:** The dex auto-fills while seeding — `useGame` polls every 5s while `pagination.seeding` is true instead of asking the user to refresh.
- **Observability:** `ErrorBoundary` reports render crashes to Sentry with the component stack (prod only).
- **Resilience:** 429 responses are now a typed `RateLimitError` carrying the server's `retry_after`; React Query retries rate-limited requests on that schedule (and no longer retries terminal 401s). A failed `fetchNextPage` keeps the loaded grid and shows an inline notice at the scroll sentinel instead of replacing the page with an error.
- **Feature:** About section on the detail page — genus subtitle, flavor text, height/weight, and ability chips (hidden abilities dashed) — plus the game-local dex number in the header, which the client previously never had on detail views.
- **Feature:** Filters search the whole dex — an active name/type filter auto-fetches the remaining pages ("searching entire dex…" hint), so matches are no longer limited to what infinite scroll has loaded.
- **Feature:** 404 catch-all route (`NotFoundPage`); unknown URLs previously rendered a blank page.
- **Feature:** Search dropdown dismisses on Escape/click-outside and consumes the normalized `{results, exact}` response (the `Pokemon | Pokemon[]` union is gone).
- **Refactor:** Move details fetch through a lazy `useMove` React Query hook (expanded rows only); the `moveCache` + `sessionStorage` plumbing was deleted from `AppContext`, which now holds client state exclusively. `PokemonDetail` takes `{pokemonName, game}` instead of full stub objects. *(One data-fetching idiom — ADR-007)*
- **Fix:** Sticky AppBar — the fixed header with a hardcoded 64px content offset hid ~250px of page content under the wrapped toolbar at mobile widths. `position: sticky` keeps the header in flow, so content always starts below its real height. Verified at 375px.

### Backend
- **Fix:** Removed the 5/min games throttle that 429'd normal dex scrolling — infinite scroll fetches ~10 pages for a large dex and the seeding banner polls every 5s. Its purpose (blocking seed-job spam) is handled structurally by `SeedGamePokemonJob.enqueue_once`; the general 300/5min limit still bounds volume. Search — the endpoint that fans out to PokeAPI per unknown query — now has its own 15/min throttle instead. Also fixed Rack::Attack being mounted twice (railtie + explicit `middleware.use`) and deleted-from-stack in tests; it's now mounted once and toggled via `Rack::Attack.enabled`, with request specs pinning the policy. *(Rate-limit by cost, not by path popularity)*
- **Security:** `force_ssl` + `assume_ssl` enabled in production (HSTS, secure cookies, http→https redirect; `/up` excluded). *(OWASP A02)*
- **Security:** SQL LIKE wildcards escaped in the pokemon search fallback via `sanitize_sql_like`.
- **Resilience:** `PokeapiClient` gained 2s/5s open/read timeouts and bounded retries with backoff for transient errors and 5xx — PokeAPI calls run on Puma request threads and previously could pin one for 60s. *(Never trust an external service with your thread pool)*
- **Fix:** `SeedGamePokemonJob.enqueue_once` takes a Redis `SET NX EX` lock so concurrent visitors to an unseeded game no longer stack duplicate full-dex crawls.
- **Change:** User profile fields (email/name/avatar) sync from Google on every login instead of only at first sign-in.
- **Change:** `/up` health check now pings Redis alongside Postgres and reports per-check status.
- **Change:** `available_types` is computed only for the first page — the client ignores it on later pages.
- **Remove:** Unused, unpaginated `GET /api/v1/pokemon` index route.
- **Feature:** `GET /api/v1/pokemon/:id` includes a `species` block (English genus, normalised flavor text, height/weight, slot-ordered abilities with hidden flags) from the already-cached PokeAPI payloads; degrades to `null` when unavailable.
- **Refactor:** The game→pokedex mapping is data-driven — `games.pokedex_name` (backfilled by migration, set at creation) is authoritative; `GAME_TO_POKEDEX` remains only as a seed-time default. Adding a game is now a DB insert. *(Open/Closed)*
- **Refactor:** `PokemonSerializer` replaces the three hand-rolled `pokemon_summary` copies; search returns one shape, `{results, exact}`, for both branches; details include the game-local `pokedex_number`.
- **Feature:** PokeAPI 404s are negative-cached (sentinel rows in `api_caches`), so repeated bad lookups never re-hit the network. The immutable-forever cache policy and its recovery path are documented on `ApiCache`; the dead `stale?` method is gone.
- **Security:** Env-driven host authorization — set `ALLOWED_HOSTS` to enable `config.hosts` filtering once the domain is settled. *(Host-header / DNS-rebinding defense)*
- **Refactor:** `pokemon_moves_for_game` / `basic_moves_for_game` share one private iterator. *(DRY)*

### Testing
- **Fix:** The RSpec suite was silently running against the **development** environment and database — `.env.local` exports `RAILS_ENV=development` into the containers, defeating `ENV["RAILS_ENV"] ||= "test"`. rails_helper now hard-sets the test env; ActiveJob uses the `:test` adapter; Rack::Attack is disabled in specs (its Redis-backed counters were also 429-ing spec requests). A user-model spec that only passed by accident against dev data was corrected.
- **Add:** Request specs for Games, Pokemon, Moves, and `/up`; unit specs for `PokeapiClient` (cache/timeout/retry semantics) and `SeedGamePokemonJob.enqueue_once`. Suite: 79 → 110 examples, all green; Brakeman: 0 warnings.
- **Add:** Model specs for `Pokemon#types_for_generation` boundaries, adapter specs for `species_info_for` and the `pokedex_name` precedence, negative-cache client specs, and search-shape coverage. Suite now at 125 examples.
- **Add:** Frontend component tests — `GamePage` filter interplay (AND logic, max-2 cap, whole-dex auto-fetch) and `PokemonCard` toggles including the optimistic `id: -1` guard (Vitest 22 → 33). New Playwright spec covers search flows, the lazy move drawer, and the caught toggle (12 → 17). jsdom gained an `IntersectionObserver` stub.
- **Add:** Coverage reporting in CI — SimpleCov with branch coverage on the RSpec step (`COVERAGE=1`, ~72% line at introduction) and `vitest --coverage` (v8) on the frontend step.

### Infrastructure
- **CI:** Linters now run in CI — `standardrb` (backend), `eslint` + `prettier --check` (frontend). Fixed all existing offenses to land this green.
- **Docker:** `postgres:15` and `redis:7-alpine` pinned to manifest-list digests; per-service `mem_limit`/`cpus` set. Removed the dead `backend/.github/` directory (GitHub only reads the repo root).
- **Chore:** Pruned dead Rails scaffolding — kamal (gem, deploy.yml, binstub, .kamal/), solid_cable + the ActionCable engine (no channels or cable mount), and the solid_queue remnants (queue.yml, recurring.yml, queue_schema, dead puma plugin line). `solid_cache` (production cache_store) and `thruster` (production Dockerfile CMD) deliberately kept.
- **Logging:** `lograge` JSON one-line request logs in production, tagged with request_id. *(12-Factor XI)*
- **Ops:** Explicit Sidekiq dead-set bounds (5k jobs / 1 month) in the initializer.

### Docs
- **Fix:** CLAUDE.md no longer documents the nonexistent `CACHE_BACKEND`/`REDIS_CACHE_URL` Redis cache option; caching section, architecture diagram, env table, and frontend-state section now match the code (React Query + Postgres `api_caches`).

---

## 2026-03-23

### Backend
- **Security:** Content Security Policy headers via `ActionDispatch::ContentSecurityPolicy` — `script-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `block-all-mixed-content` in production. Report-Only mode in development so violations surface without breaking the app. *(OWASP A03 — Injection / XSS escalation surface)*

### Frontend
- **Feature:** Dark mode — toggle stored in `localStorage`, defaults to OS `prefers-color-scheme`. `buildTheme(mode)` factory in `theme.ts` produces a full MUI palette for each mode. Toggle button (sun/moon icon) added to AppBar.
- **Performance:** `moveCache` now survives hard refreshes — persisted to `sessionStorage` and rehydrated on mount. Move detail lookups no longer require a re-fetch after page reload within the same tab.

### Infrastructure
- **Security:** Dependabot config (`.github/dependabot.yml`) — weekly audits for Bundler, npm, and GitHub Actions. Packages grouped by ecosystem (MUI, React Query, dev tools) to reduce PR noise. *(OWASP A06 — Vulnerable and Outdated Components)*

---

## 2026-03-02

### Backend
- **Feature:** Google OAuth user accounts — any user can sign in with Google to create a persistent account. Favorites are now stored in the database (`users` + `favorites` tables) instead of `localStorage`. *(see ADR-006)*
- **Feature:** Sidekiq Web UI (`/sidekiq`) locked behind Google OAuth. Only the account matching `SIDEKIQ_ALLOWED_EMAIL` can access it. Uses OmniAuth server-side redirect flow + `SidekiqAuth` Rack middleware + session cookie — independent of the JWT API auth. *(OWASP A01 — Broken Access Control)*
- **Feature:** `POST /api/v1/auth/google` — verifies a Google ID token via `googleauth` gem, finds-or-creates the user, returns a 30-day JWT for subsequent API calls.
- **Feature:** `GET/POST/DELETE /api/v1/favorites` — authenticated CRUD for user favorites; `before_action :authenticate_user!` on all actions.
- **Dependency:** Added `omniauth-google-oauth2`, `omniauth-rails_csrf_protection`, `googleauth`, `jwt` gems. Used `googleauth` (Google's official library) instead of the abandoned `google-id-token` gem.

### Frontend
- **Feature:** Sign in with Google button (`AuthButton`) in the AppBar — shows Google login when signed out, avatar + "Sign out" when signed in.
- **Feature:** Favorite button disabled with tooltip "Sign in to save favorites" for unauthenticated users; calls DB-backed API when signed in.
- **Feature:** `FavoritesPage` shows sign-in prompt (Google button) when unauthenticated, loads favorites from API when signed in.
- **Feature:** `AppContext` manages auth state (`currentUser`, `token`), persisted to `localStorage`. Favorites loaded from API on mount/sign-in, cleared on sign-out.
- **Dependency:** Added `@react-oauth/google` for the frontend Google sign-in button.

---

## 2026-03-01

### Frontend
- **Fix:** `GameSelector` dropdown showed "no game selected" while the correct game was loaded. Changed `Select` value to derive from the URL via `useMatch("/game/:gameId")` instead of `AppContext`, eliminating a race condition between the async games fetch and context hydration. *(URL as single source of truth — React Router best practice; see ADR-005)*
- **Fix:** Duplicate Pokémon rows returned by `GamesController#show`. Removed redundant `.joins(:game_pokemons)` on a `has_many :through` association that was generating a double JOIN and duplicating every result row. *(Law of Demeter — let ActiveRecord manage association joins)*

---

## 2026-02-28

### Backend
- **Fix:** `PokeapiAdapter#load_pokedex_for_game` was calling the PokeAPI `/pokemon` endpoint with the species *name*, which fails for Pokémon whose species slug differs from their API slug (e.g. Oinkologne). Now extracts the species ID from the PokeAPI URL and uses that instead. *(Use the canonical ID, not a derived name)*
- **Fix:** Rescue `ActiveRecord::RecordNotUnique` in `find_or_create_pokemon`, `find_or_create_move`, and `associate_pokemon_with_game` to handle concurrent Sidekiq workers safely. *(Defensive programming — idempotent writes)*
- **Change:** `load_pokedex_for_game` now uses `filter_map` with an inline rescue so individual bad entries are skipped with a warning instead of crashing the entire job.
- **Add:** `SeedGamePokemonJob`, `SeedAllPokemonJob`, `WarmMoveCacheJob` replacing the old lazy-loading approach. *(Single Responsibility — data ingestion lives in jobs, not the request cycle; see ADR-002)*
- **Add:** Rake namespace `pokedex:seed`, `pokedex:seed_pokemon`, `pokedex:reseed_pokemon`.
- **Add:** Sidekiq Web UI mounted at `/sidekiq` using `ActionDispatch::Session::CookieStore`. Resolved `NameError` for `Rack::Session::Cookie` (extracted to a separate gem in Rack 3 and unavailable in API-only Rails).
- **Remove:** `solid_queue` gem replaced by Sidekiq 8. *(See ADR-001)*

### Database
- **Migration:** Add unique index on `game_pokemons(game_id, pokemon_id)` and clean up existing duplicate rows.
- **Migration:** Add unique index on `pokemons.pokeapi_id` and `moves.pokeapi_id`. Repoint orphaned foreign keys to canonical rows and delete 298 duplicate Pokémon rows. *(Database normalisation — enforce integrity at the storage layer)*

### Frontend
- **Add:** React Router v7 — `BrowserRouter` in `main.tsx`, `Routes` in `App.tsx`. Routes: `/`, `/game/:gameId`, `/game/:gameId/pokemon/:pokemonName`, `/pokemon/:pokemonName`, `/favorites`. *(URL-driven state — deep-linkable and history-aware)*
- **Add:** `AppContext` providing `selectedGame`, `games`, `favorites` (persisted to `localStorage`), and `moveCache` (in-memory). *(Lifting state — avoid prop drilling; single source of truth per concern)*
- **Add:** Pages — `GamePage` (responsive Pokémon grid with infinite scroll), `PokemonDetailPage`, `FavoritesPage`.
- **Add:** `PokemonCard` component shared between `GamePage` and `FavoritesPage`. *(DRY — one card component, two consumers)*
- **Add:** `ErrorBoundary` class component wrapping routes and the detail view.
- **Change:** `PokemonDetail` evolution chain items are now clickable links. Uses `moveCache` from context instead of local state. *(DRY — cache lives once in context)*
- **Change:** `GameSelector` reads context + `useNavigate`; auto-selects Scarlet on first load. `PokemonSearch` uses `useNavigate` instead of a callback prop. *(Inversion of control — components navigate themselves)*
- **Change:** `PokemonList` component deleted; logic moved to `GamePage`.
- **Change:** Infinite scroll via `IntersectionObserver` with `rootMargin: "200px"` replaces the "Load More" button. *(Progressive disclosure — load content before the user reaches it)*
- **Add:** Sentry (`@sentry/react`) initialised in `main.tsx`, enabled in `PROD` only.

### Infrastructure
- **Add:** Sidekiq service in `docker-compose.yml`. Redis split into db/0 (Sidekiq) and db/1 (app cache) via `REDIS_URL` / `REDIS_CACHE_URL`. *(See ADR-003. Superseded: the db/1 cache was later replaced by the Postgres `api_caches` table — see the ADR-003 status note and the 2026-07-08 entry.)*
- **Add:** Single root-level `.env.local` / `.env.production`. Vite configured with `envDir: '..'`. *(12-Factor III — config in the environment)*
- **Add:** GitHub Actions CI: backend runs `brakeman` + `bundler-audit`; frontend runs `tsc --noEmit` + `vite build`. *(Shift left on security and type safety)*
- **Add:** Heroku scaffolding — `heroku.yml`, `app.json`, root `Procfile`, `backend/Procfile.dev`. *(12-Factor — dev/prod parity)*
- **Add:** `sentry-ruby` + `sentry-rails` with `config/initializers/sentry.rb`. *(Observability — detect regressions in production)*
