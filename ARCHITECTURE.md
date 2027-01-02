# Architecture

High-level overview of ToneDex's architecture. For detailed rationale behind specific decisions, see `docs/adr/`.

---

## System Overview

```
Browser
  │
  ├── React SPA (Vite, port 5173)
  │     ├── TanStack Query — server state (games, pokémon, moves, encounters, favorites, caught, suggestions)
  │     ├── AppContext     — auth + game state (selectedGame, token, currentUser)
  │     ├── UiContext      — ephemeral UI state (toast, colorMode)
  │     ├── @react-oauth/google  ──── Google ID token ──▶ POST /api/v1/auth/google
  │     ├── Authorization: Bearer <jwt>  ──────────────▶ API routes
  │     └── /auth/login (browser redirect) ────────────▶ OmniAuth → /sidekiq
  │
  └── Rails 8 API (Puma, port 3000; behind Thruster in production)
        │
        ├── API routes (/api/v1/*)
        │     ├── SessionsController    — verifies Google ID token, issues JWT
        │     ├── FavoritesController   — authenticated CRUD + reorder (JWT)
        │     ├── CaughtPokemonsController — per-game catch tracking (JWT)
        │     ├── GamesController       — game list + paginated Pokémon
        │     ├── PokemonController     — detail, encounters, search, suggestions
        │     └── MovesController       — move detail
        │
        ├── Auth routes (/auth/*)
        │     └── AuthController (ActionController::Base) — OmniAuth callback → session cookie
        │
        ├── Health check (/up) — pings Postgres and Redis, returns per-check JSON
        │
        ├── Sidekiq Web UI (/sidekiq) — gated by SidekiqAuth Rack middleware
        │
        ├── Rack::Attack — per-IP rate limiting on API, auth and search routes
        │
        ├── Services
        │     ├── PokeapiClient   — HTTP to pokeapi.co, cache-first through ApiCache (cache_only: reads never fetch)
        │     ├── PokeapiAdapter  — turns PokeAPI payloads into attribute hashes
        │     ├── PokemonImporter — owns every write to games, pokemons, moves and their join tables
        │     └── SpriteStore     — mirrors sprite PNGs into public/sprites
        │
        └── Background jobs (Sidekiq, Redis db 0)
              ├── SeedGamePokemonJob    — triggered on first game load (lazy seeding)
              ├── SeedNationalDexJob    — fills every game's national view in one pass
              ├── SeedAllPokemonJob     — enqueues SeedGamePokemonJob for every game without a regional dex, through the per-game lock
              ├── WarmAbilitiesJob      — backfills /ability payloads for Pokémon seeded before seeds warmed them
              ├── WarmEncountersJob     — caches /pokemon/{id}/encounters and settles whether a game has any (first detail visit)
              └── MirrorSpriteJob       — mirrors a new Pokémon's sprites

PostgreSQL
  ├── games, pokemons, game_pokemons, moves
  ├── users, favorites (with position for drag-to-reorder), caught_pokemons
  └── api_caches (PokeAPI response cache)

Redis (AOF persistence enabled in Docker Compose)
  └── db 0 — Sidekiq queues, Rack::Attack throttle store, seed-job locks
```

---

## Frontend State Architecture

Server state and UI state are deliberately separated:

| Concern | Owner | Why |
|---|---|---|
| Games list, Pokémon data, Moves, Encounters | TanStack Query | Immutable PokeAPI data — cached with `staleTime: Infinity` (encounters poll while `pending`) |
| Favorites, Caught | TanStack Query | User-owned — `staleTime: 0` for cross-tab freshness |
| Search suggestions | TanStack Query | Short-lived — `staleTime` 5 min, previous results kept while typing |
| selectedGame, token, currentUser | AppContext | Auth + game state — not server data |
| toast, colorMode | UiContext | Ephemeral UI state, kept apart so toast churn doesn't re-render auth/game consumers |
| Team | `useTeam` (URL `?members=`, localStorage) | Per-game team, shareable as a link and usable signed-out; localStorage keeps the last team per game (ADR-013) |

See ADR-007 for the full rationale.

### Game Switching

The URL is the source of truth for the selected game (ADR-005). The game segment is the game's `name`, the PokeAPI version name (`/game/scarlet`, `/game/scarlet/team`, `/game/scarlet/pokemon/sprigatito`). `useRouteGame` resolves it against the games list (`useGames`) and hands the pages the numeric id, which hooks, query keys and API calls still use; `GameSelector` resolves it the same way through `findGame`. A numeric segment is a legacy link: it resolves by id and is rewritten to the name form with `replace`, keeping the rest of the path, the query and the hash. On the dex and team pages, an unknown name renders "Game not found" and a failed games list renders its error. The API is still called by id.

Switching games keeps the current page where it can: the team builder stays on `/game/<new>/team`, and a detail page stays on that Pokémon when the detail endpoint returns a `pokedex_number` for it in the new game (fetched under the detail page's own query key, so it renders from cache); otherwise the switch goes to the new game's dex. The `?dex=` view carries over.

### Team Links

The team builder's URL holds the team: `?members=` lists species names in team order (ADR-013). `useTeam` parses it (lowercased, deduped, first six) and writes every add, remove and clear back with `replace`. A bare team URL gets the game's saved team (`pokedex_team_<gameId>` in localStorage), and any team the URL shows is saved. Members the saved team can't render resolve against the game's national view (`useGame(gameId, "national")`, fetched in full by `useFetchAllPages` only while a name is unresolved); a name still unknown once it has loaded drops out of the URL. If the lookup fails, the names stay and the page offers Retry; `useFetchAllPages` stops at a failed page until a refetch succeeds, for the picker too. "Copy link" copies `window.location.href` and confirms with the toast.

### Navigation

`App.tsx` acts on every path change. A push or replace starts the new page at the top; Back and Forward (`POP`) keep the offset the browser restores. Search-only changes (`?dex=`, `?loaded=`, `?members=`) don't scroll. Focus then moves to `<main>`, except on the first load and after a previous/next move (`state.neighbor`), which keeps focus on the pressed control.

### Query Key Conventions

```
["games"]                     — games list
["game", gameId, dex]         — single game + paginated pokémon (infinite query); dex is "regional" | "national"
["pokemon", name, gameId?, dex] — pokémon detail; dex picks the number shown and the neighbors; prefetched for both neighbors
["move", name]                — move detail (fetched lazily when a row expands)
["encounters", pokemonId, gameId] — where to catch it in a game (polls every 5s while pending)
["suggestions", query]        — as-you-type search suggestions (staleTime: 5 min)
["favorites"]                 — user's favorites (auth-gated, staleTime: 0)
["caught", gameId]            — caught pokémon for a game (auth-gated, staleTime: 0, not refetched while a change is in flight)
```

---

## Data Flow: Lazy Seeding

Pokémon data is seeded by Sidekiq jobs, never inside a request (ADR-002). `rails pokedex:seed` seeds every game up front; otherwise a game seeds on its first visit. When `GET /api/v1/games/:id` finds a game with no regional rows yet, it enqueues `SeedGamePokemonJob` (once, behind a Redis lock) and returns `pagination.seeding: true` with an empty list; `useGame` polls every 5s until the dex fills in. Subsequent requests read from the database.

## Data Flow: Regional and National Views

Each game page has two views (ADR-009), chosen by `?dex=national` in the SPA URL and passed through as `GET /api/v1/games/:id?dex=regional|national` (regional by default).

- **Regional** is the game's main in-game dex, `games.pokedex_name`, seeded by `SeedGamePokemonJob`. Rows have `game_pokemons.regional = true` and `pokedex_number` set to the regional number.
- **National** is every species in the game's data: the species whose `/pokemon/{id}` learnsets name the game's version group, plus every species in all of the version group's dexes (sub-dexes and DLC dexes too). It is always a superset of regional. Rows the regional dex lacks have `regional = false` and a null `pokedex_number`; the national number is `pokemons.pokeapi_id`.
- `SeedNationalDexJob` fills every game whose `games.national_seeded_at` is null in one pass over the national dex's species, one cached payload at a time, and then stamps that column. The first `?dex=national` request for such a game enqueues it once (one Redis lock for the whole pass), and the view returns an empty list with `seeding: true` until the stamp is set. `rails pokedex:seed_national` enqueues it by hand (`FORCE=1` reseeds every game). A regional link promotes a national-only row; a national link never changes an existing row.
- `pokemons.mythical` (from `/pokemon-species/{id}` → `is_mythical`) labels mostly event-only species in both views.
- Page one of either view also carries `pokemon_ids` and `dex_numbers` for the whole view. The caught counter counts only caught Pokémon in `pokemon_ids` (signed out, a sign-in prompt takes its place), and the dex-section jumps bucket `dex_numbers`, which are sparse nationally. The team builder's picker and the detail page's number (`GET /api/v1/pokemon/:id?game_id=&dex=`) follow the same `?dex=` parameter.
- The list's filters (types, and "Not caught" when signed in) are client-side component state: an active one fetches the view's remaining pages and hides the jumps, and both reset when the game or view changes. "Not caught" stays disabled and the caught counter hidden while `["caught", gameId]` has no data, since an unknown list would read as nothing caught.

## Data Flow: Abilities on the Detail Page

`GET /api/v1/pokemon/:id?game_id=` returns `species.abilities` as `[{name, hidden, description, short_effect}]`, built by `PokeapiAdapter#species_info_for(pokemon, game)` from cached payloads only.

- **Which abilities:** the cached `/pokemon/{id}` payload's `abilities`, adjusted to the game's generation with `past_abilities`. Each past entry lists the slots that applied up to and including its generation, and a null ability means the slot was empty (Pikachu has no hidden ability through Gen 4; Gengar has Levitate through Gen 6). Gen 1–2 games get an empty list, and the SPA notes that abilities arrived in Gen 3. Outside a game the current abilities are shown.
- **Text:** `description` is the English `/ability/{name}` flavor text for the game's version group (from the cached `/version/{name}`). Groups without their own text borrow it per `ABILITY_TEXT_FALLBACKS` (BDSP and Legends: Arceus from Sword/Shield; Scarlet/Violet from its DLC groups, then Sword/Shield; Legends: Z-A from Scarlet/Violet, its DLC groups, then `champions`; X/Y from ORAS; Sun/Moon from USUM), then `short_effect`. Outside a game it uses Legends: Z-A's chain. The text is cleaned of textbox line breaks, soft hyphens and zero-width spaces. `short_effect` is PokeAPI's current mechanics summary; the panel shows it as "In battle:" when it differs.
- **Cache-only:** the request reads `/ability/*` and `/version/*` with `cache_only: true`, so a miss returns `description: null` and never calls PokeAPI (ADR-002). `SeedGamePokemonJob` and `SeedNationalDexJob` warm each imported Pokémon's current and past abilities. Pokémon seeded before that are backfilled by `rails pokedex:warm_abilities`, which enqueues `WarmAbilitiesJob`; it is idempotent and only fetches what is still missing (at most 314 abilities, about 6 MB of `api_caches`).
- **SPA:** each ability chip is a button with `aria-expanded`; tapping one opens a full-width panel under the chip row with the description, the "In battle:" line and the Hidden label. The data comes with the page, so there is no extra request.

## Type Matchups on the Detail Page

The detail page's Type Matchups section is computed in the SPA from the response's `types` and `species.abilities` (ADR-011), so it makes no extra request.

- **Chart:** `constants/typeChart.ts` takes an optional generation and applies Gen 1's and Gen 2–5's differences (Steel resists Ghost and Dark before Gen 6, Ghost can't hit Psychic in Gen 1), leaving out types the generation lacks. `utils/typeDefense.ts` groups the multipliers into tiers, most damage first, without 1×. The team builder's `memberDefense` calls it without a generation, so its overview stays on the modern chart. Both pages render tiers with `DefenseTierList`.
- **Abilities:** `utils/matchupAbilities.ts` maps the abilities that change incoming type damage (Levitate, Flash Fire, the Absorbs, Thick Fat, Filter, Wonder Guard and others) to their effect, with the generation an effect starts when it is later than the ability (Lightning Rod and Storm Drain grant immunity from Gen 5). `abilityDefense` folds in the first listed ability in the table, regular slots before hidden. If the Pokémon has other abilities, every type it moved is tagged "with <Ability>", and a tagged type that drops to 1× is listed in a 1× row. Gen 1–2 games have no abilities, so their chart is types-only. When the response has no `species` (the species fetch failed), the chart is types-only with an "Ability data unavailable" note.

## Data Flow: Evolution Chain on the Detail Page

`GET /api/v1/pokemon/:id?game_id=` returns `evolution_chain`, a depth-first list of `{name, pokemon_name, evolves_from, evolution_details, sprite_url}` built by `PokeapiAdapter#evolution_chain_for(pokemon, game)` from the cached `/pokemon-species/{id}` and `/evolution-chain/{id}` payloads.

- **Which stages:** with a game, only the species the game has: those with a `game_pokemons` row for it, regional or national (ADR-009), matched on `pokemons.pokeapi_id` in one query. Until `games.national_seeded_at` is set, the filter falls back to the species introduced in or before `games.generation`, read by `Generation.introducing` from the national-dex number (`LAST_SPECIES_ID`). Neither makes a PokeAPI call. A stage whose parent is dropped becomes the root with no `evolution_details` (Pikachu starts the chain in Red, without Pichu). If that leaves several roots (Hitmonlee and Hitmonchan in Gen 1, without Tyrogue), only the tree holding the requested species is kept. Outside a game, for an unstamped game with no stored generation, or when the game lacks the requested species itself (Turtwig opened from search in Sword, or one of ADR-009's data gaps such as Darkrai in BDSP), the full chain is returned.
- **Links:** `name` and `evolves_from` are species names, which label the stage and shape the tree. A stage links to `pokemon_name`, its default variety's `/pokemon/` name: the `pokemons` row whose `pokeapi_id` is the species id, read in one query (`lycanroc-midday`, `oinkologne-male`, `wormadam-plant`). PokeAPI has no `/pokemon/lycanroc`, so a stage with no imported row falls back to its species name, which 404s for a form-suffixed default variety until a game holding that variety is seeded. The show action renders 404 `{error: "Pokemon not found"}` for a name PokeAPI doesn't know.
- **Evolution methods** are PokeAPI's current ones; a method that changed across generations for a species that existed is not adjusted.

## Data Flow: Where to Catch It on the Detail Page

`GET /api/v1/pokemon/:id/encounters?game_id=` (the numeric id, looked up in the database only) returns `{status, locations, evolves_from}`, built by `PokeapiAdapter#encounters_for(pokemon, game)` from the cached `/pokemon/{id}/encounters` payload (ADR-010).

- **Status:** `found` with rows; `none` when the game has encounter data but the Pokémon has no rows in it; `unavailable` when `games.encounters_available` is false (PokeAPI has none for the game: BDSP, Legends: Arceus, Scarlet/Violet, Legends: Z-A); `pending` when the payload isn't cached or the game is still unsettled (null).
- **Cache-only:** a `pending` answer enqueues `WarmEncountersJob` once per game (`enqueue_once`). It caches the requested Pokémon, then every Pokémon the game has while the flag is null, setting it true at the first hit and false after a clean pass with none. A failed fetch, or a dex that is unseeded or still seeding (`SeedGamePokemonJob.locked?`), leaves it null. The SPA's `useEncounters` polls every 5s while pending. Empty payloads are cached as `[]` (`ApiCache` accepts an empty array).
- **Which rows:** encounters in the game's version plus its DLC versions (`ENCOUNTER_DLC_VERSIONS`: Isle of Armor and Crown Tundra for Sword/Shield), each DLC row labelled. One row per area and method, base game first, in PokeAPI's order, with the level range across its slots. The chance in a condition state sums every slot whose conditions it satisfies. States are one observed value per kind (a value's first word: `time`, `swarm`, `radio`…), so a no-swarm slot and a radio-off slot add up, plus each slot's own set. The row shows the best (`chance_varies` when they differ, capped at 100), `conditions` holds those every slot needs and `varies_with` the rest.
- **SPA:** `EncounterList` shows six rows and a "Show all" toggle (`aria-expanded`). Area names drop `-area` and the game's own region prefix. With `none`, `evolves_from` (`{name, pokemon_name}`, else null) is offered as "Evolve it from …". The backend sets it only when the game has both the Pokémon and the stage it evolves from (the membership `within_game` uses), reading the species and chain cache-only, so Lucario in Red, whose chain is shown in full, points nowhere.

## Data Flow: Previous and Next on the Detail Page

A detail page can move to the Pokémon before or after it (ADR-012).

- **Dex view:** `GET /api/v1/pokemon/:id?game_id=&dex=` returns `neighbors: {previous, next}` in the list row shape. `DexView` (`app/models/dex_view.rb`) is the one definition of a game's regional or national view, its members and their order, read by both `GamesController#show` and this lookup, so "next" is the next card in the list. Each is `null` at an end; both are `null` without `game_id`, outside the view, and in an unstamped national view. It reads the database only.
- **One move:** `PokemonPager` (rendered by `PokemonDetailPage` once the games list has loaded) gets the neighbors from `useNeighbors` and moves with `go()`, which the Previous/Next buttons (`NeighborNav`) and the left/right arrow keys call. It navigates with `replace` and `state.neighbor`, so Back returns to the list in one step, and `App.tsx` keeps focus on the pressed button. The buttons are `aria-disabled` at an end and stay mounted while the next Pokémon loads; a live region names the Pokémon moved to. On phones the `<nav>` is a bar fixed to the bottom of the screen, clear of the home indicator: two solid half-width buttons at least 48px tall with the number and name, the end one kept but disabled. The page pads its bottom by the bar's height (`PHONE_BAR_HEIGHT`).
- **Swipe:** on touch screens `useSwipeNavigation` calls the same `go()`: the page (`PokemonPager`'s wrapper, `touch-action: pan-y pinch-zoom`, `overflow-x: clip`) follows the finger and the new Pokémon slides in with Web Animations, so `PokemonDetail` isn't remounted. It uses Touch Events and cancels a sideways drag's `touchmove`s: iOS WebKit cancels the pointer once its own pan moves vertically at all, even under `pan-y`. Vertical pans, pull-to-refresh, zoom and touches within 32px of a screen edge stay the browser's, and a mouse doesn't swipe. Nothing inside the page may be `overflow-x: auto` or `scroll` unless marked `data-swipe-ignore`, since a scroll container claims the pan; `MoveList` is `overflow-x: clip`. Reduced motion drops the transform and the animation.
- **Prefetch:** 250ms after a page settles, both neighbors' details are prefetched under the page's own query key (`pokemonQueryOptions`) and their sprites warmed. Encounters aren't prefetched.
- **From Favorites or Compare:** the opening link (a favorites card, a compared Pokémon's name) puts `state.origin` in history state and every move carries it. `useNeighbors` then takes the neighbors from that list, the `useFavorites` cache in its saved order or the compared pair, and moves stay on `/pokemon/<name>`. An evolution link drops the origin.
- **Where it shows:** with an origin, when the list holds the Pokémon; otherwise on a game route whose response names a neighbor. A search hit outside the game and alternate forms get none. No wrap-around; the list's filters aren't followed; a response without `neighbors` shows no controls.

---

## PokeAPI Caching

`PokeapiClient` checks `ApiCache` before every network call. Raw PokeAPI JSON is stored in `api_caches` (Postgres) by endpoint path. Each endpoint is fetched at most once across all time; 404s are cached too, as sentinel rows. Postgres is used (not Redis) because the data is durable and enables backfill tasks from raw cached responses without re-fetching. `PokeapiAdapter` turns payloads into attribute hashes, and `PokemonImporter` owns every database write.

---

## Authentication

Two independent auth flows run in parallel:

| | SPA users | Sidekiq admin |
|---|---|---|
| Initiator | `@react-oauth/google` button | OmniAuth server-side redirect |
| Rails entry | `POST /api/v1/auth/google` | `/auth/google_oauth2/callback` |
| Credential issued | 30-day JWT (localStorage) | Session cookie (30min) |
| Gating | `ApplicationController#authenticate_user!` | `SidekiqAuth` Rack middleware |
| Who | Any Google account | `SIDEKIQ_ALLOWED_EMAIL` only |

Session middleware is promoted to the main Rails stack in `config/initializers/omniauth.rb`.

---

## Concurrency & Connection Pools

| Process | Threads | DB Pool | Config |
|---|---|---|---|
| Puma (web) | `RAILS_MAX_THREADS` (3) | `DB_POOL` (3) | Web service |
| Sidekiq (worker) | `SIDEKIQ_CONCURRENCY` (5) | `DB_POOL` (5) | Background worker |

Pool size = concurrency per process. In production, web and worker run as separate services with independent pools.

---

## Security

- **CORS**: `CORS_ORIGINS` env var (required in production). Comma-separated for multi-domain. Defaults to `http://localhost:5173` in development.
- **Rate limiting**: `Rack::Attack` — 300 req/5min (general API), 10 req/min (auth), 15 req/min (search, which can reach PokeAPI). Throttle counters are stored in Redis. There's deliberately no games throttle: `SeedGamePokemonJob.enqueue_once` prevents duplicate seeding instead.
- **Secrets**: `master.key`, `credentials.yml.enc` and the real env files (`.env.local`, `.env.production`) are gitignored. Production secrets live in the `tonedex-backend` env group, set from Terraform variables, and in the local Terraform state, which holds them in plain text and is gitignored too.
- **Transport and headers**: production forces SSL (HSTS, secure cookies) and checks Host headers against `ALLOWED_HOSTS` when it's set. OmniAuth gets the same list as `allowed_hosts`, so the Sidekiq sign-in rejects a forged `Host` or `X-Forwarded-Host` even without Rails' check. Rails sends no Content Security Policy: API-only apps leave out that middleware. The Sidekiq UI, the only HTML it serves, sets its own. The SPA's headers, including an enforcing CSP, come from the static site (see Deployment).
- **Scanning**: the README's [Security](README.md#security) section lists the CI scans, CodeQL, action pinning and Dependabot's schedule.

---

## Deployment

Production runs on Render, region ohio, and every resource is declared in Terraform under `infra/render` with the `render-oss/render` provider (ADR-008). [`infra/render/README.md`](infra/render/README.md) is the source of truth for the stack: first apply, the state file, tear-down and the CSP. `terraform plan` and `apply` are run by hand by the owner.

| Render name | Kind | Runs |
|---|---|---|
| `ToneDex` | Project | Holds every resource below in its one environment, `Production` (unprotected). Created in the dashboard, so an existing stack imports it into Terraform state once ([`infra/render/README.md`](infra/render/README.md#importing-the-tonedex-project)) |
| `tonedex-api` | Web service, Docker | `backend/Dockerfile`'s production stage: Thruster on `HTTP_PORT` 10000 in front of Puma. Health check `/up`; `./bin/rails db:migrate` runs before each deploy |
| `tonedex-worker` | Background worker, Docker | `bundle exec sidekiq` from the same image |
| `tonedex-web` | Static site | `npm ci && npm run build` in `frontend/`, publishing `dist`. Rewrites every path to `index.html` for deep links, and sends `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` and an enforcing `Content-Security-Policy` |
| `tonedex-db` | Postgres 15 | Private network only (empty IP allow list) |
| `tonedex-redis` | Key Value, free plan | `noeviction`, so queued Sidekiq jobs are never evicted. Private network only |
| `tonedex-backend` | Env group | Linked to the api and worker: `DATABASE_URL`, `REDIS_URL`, `SECRET_KEY_BASE`, `JWT_SECRET`, the Google OAuth values, `SIDEKIQ_ALLOWED_EMAIL`, `CORS_ORIGINS`, `ALLOWED_HOSTS` and the optional `SENTRY_DSN` |

```
Browser
  ├──▶ tonedex-web     https://tonedex.app (Render's global CDN, no region)
  └──▶ tonedex-api     https://api.tonedex.app ───────────┐
       tonedex-worker  Sidekiq ───────────────────────────┤
                                                          ├──▶ tonedex-db     Postgres 15
                                                          └──▶ tonedex-redis  Key Value

tonedex-backend env group ──▶ tonedex-api, tonedex-worker
```

The api, worker, database and Key Value all run in region ohio; the database and Key Value accept connections only from Render's private network. The Sidekiq UI is at https://api.tonedex.app/sidekiq, behind Google sign-in for the one `SIDEKIQ_ALLOWED_EMAIL`.

- **Configuration is env-only.** Production reads the database from `DATABASE_URL` (`config/database.yml` has a single `production` entry) and Redis from `REDIS_URL`. The Rails cache is `:memory_store`; there is no solid_cache, solid_queue or solid_cable database.
- **Custom domains.** `tonedex.app` is attached to `tonedex-web` and `api.tonedex.app` to `tonedex-api`, through each resource's `custom_domains`. Both are literals in `main.tf`'s `locals`, which set `VITE_API_URL`, the CSP, `CORS_ORIGINS` and `ALLOWED_HOSTS`, so no resource reads another's URL. The `onrender.com` hostnames remain as the DNS targets. The first lines of `frontend/src/main.tsx` redirect `tonedex-web.onrender.com` to the same path on `tonedex.app` without booting the app. `CORS_ORIGINS` keeps that old origin next to `https://tonedex.app`, `ALLOWED_HOSTS` keeps `tonedex-api.onrender.com` next to `api.tonedex.app`, and the CSP still allows `https://tonedex-api.onrender.com`, so the build that's live at the apply keeps working until its rebuild finishes. The API's old hostname has no redirect. [`infra/render/README.md`](infra/render/README.md#custom-domains) has the DNS records and the cutover runbook.
- **Concurrency** matches Concurrency & Connection Pools: the api sets `RAILS_MAX_THREADS=3` and `DB_POOL=3`, the worker `SIDEKIQ_CONCURRENCY=5` and `DB_POOL=5`.
- **Seeding** runs in `tonedex-worker`, as in development (ADR-002). The first production seed copied the development `api_caches` table in, so it made no PokeAPI calls.
- **CI** gates `main` with eight required checks: `backend`, `frontend`, `e2e` and `backend-image` from `ci.yml`, `terraform.yml`'s fmt and validate job, and `gitleaks`, `trivy-image` and `trivy-config` from `security.yml`. `backend-image` builds the production image and waits for `/up` to answer 200 against real Postgres and Redis. `e2e` runs Playwright in its Linux Docker image (`frontend/e2e/docker.sh`) on desktop Chrome, an iPhone (WebKit) and an Android phone (Chromium), and compares key phone screens with committed screenshot baselines. The Terraform job has no credentials and never plans or applies.
- **Deploys wait for CI.** The api, worker and static site set `auto_deploy_trigger = "checksPass"`, so Render deploys a commit on `main` only after every GitHub check on it passes.
- **Smoke tests** run against production from `.github/workflows/smoke.yml`, weekly (Sundays 14:17 UTC) and on demand. The Playwright suite in `frontend/e2e-smoke` is read-only: `/up`, the games list, a dex and a detail page, and `csp.spec.ts`, which loads every route at desktop and phone widths and fails on any CSP violation. It isn't part of the deploy gate.

---

## ADR Index

| ADR | Decision |
|---|---|
| 001 | Sidekiq over solid_queue |
| 002 | Seed through background jobs, never inside a request |
| 003 | Single Redis, multiple databases |
| 004 | Favorites in localStorage → DB-backed |
| 005 | URL as source of truth for game selection |
| 006 | Google OAuth for user accounts |
| 007 | TanStack Query for server state management |
| 008 | Render via Terraform for production hosting |
| 009 | A per-game national view built from learnsets and every version-group dex |
| 010 | Encounter locations read cache-only, warmed by a job and settled per game |
| 011 | Type matchups computed in the SPA, per generation, with one ability folded in |
| 012 | Previous and next on the detail page: neighbors from the API, one replacing move |
| 013 | The team builder's team lives in the URL; localStorage keeps the last team per game |
