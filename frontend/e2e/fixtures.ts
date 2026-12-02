import { test, type Page, type Route } from "@playwright/test";

// ---------------------------------------------------------------------------
// Shared test data
// ---------------------------------------------------------------------------

const API = "http://localhost:3000";

export const GAME = { id: 1, name: "scarlet", generation: 9, region: "paldea" };

export const SPRIGATITO = {
  id: 906,
  name: "sprigatito",
  types: ["grass"],
  sprite_url: "",
  pokedex_number: 1,
};

export const SPRIGATITO_DETAIL = {
  pokemon: {
    ...SPRIGATITO,
    shiny_sprite_url: "",
    base_stats: {
      hp: 40,
      attack: 61,
      defense: 54,
      "special-attack": 45,
      "special-defense": 45,
      speed: 65,
    },
  },
  moves: [{ name: "scratch", level_learned: 1, learn_method: "level-up" }],
  evolution_chain: [
    {
      name: "sprigatito",
      pokemon_name: "sprigatito",
      evolution_details: [],
      sprite_url: `${API}/sprites/906.png`,
    },
    {
      name: "floragato",
      pokemon_name: "floragato",
      evolution_details: [{ trigger: "level-up", min_level: 16 }],
      sprite_url: `${API}/sprites/907.png`,
    },
  ],
};

export const GAME_PAGE_RESPONSE = {
  game: GAME,
  pokemons: [SPRIGATITO],
  available_types: ["grass"],
  pokemon_ids: [SPRIGATITO.id],
  dex_numbers: [SPRIGATITO.pokedex_number],
  pagination: {
    total: 1,
    limit: 40,
    offset: 0,
    has_more: false,
    seeding: false,
  },
};

// ---------------------------------------------------------------------------
// Route helpers
//
// All API requests from the browser go to http://localhost:3000 (the default
// API_URL in api.ts). Playwright intercepts them before they reach the network
// so the backend does not need to be reachable from the test runner.
// ---------------------------------------------------------------------------

// A transparent 1x1 PNG, served for every mirrored sprite
const SPRITE_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=",
  "base64",
);

/** Responds with JSON and 200 */
function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

/** Register the routes that every test needs: game list, game detail page and sprites */
export async function mockPublicGameRoutes(page: Page) {
  await page.route(`${API}/sprites/**`, (r) =>
    r.fulfill({ status: 200, contentType: "image/png", body: SPRITE_PNG }),
  );
  await page.route(`${API}/api/v1/games`, (r) => json(r, [GAME]));
  // PokeAPI has no encounters for Scarlet; specs override this per Pokémon
  await page.route(`${API}/api/v1/pokemon/*/encounters*`, (r) =>
    json(r, { status: "unavailable", locations: [] }),
  );
  // The first page request is ?limit=40 with no offset (offset=0 is falsy in api.ts)
  await page.route(`${API}/api/v1/games/1*`, (r) =>
    json(r, GAME_PAGE_RESPONSE),
  );
}

/** Register routes that require authentication */
export async function mockAuthenticatedRoutes(
  page: Page,
  opts: { favorites?: unknown[]; caught?: unknown[] } = {},
) {
  const favorites = opts.favorites ?? [];
  const caught = opts.caught ?? [];

  let favoritesCallCount = 0;

  await page.route(`${API}/api/v1/favorites`, async (route) => {
    if (route.request().method() === "POST") {
      return json(route, { id: 5, pokemon_id: SPRIGATITO.id }, 201);
    }
    // First call: return the initial list. Subsequent calls (after invalidation
    // from a mutation) return the pokemon as favorited.
    favoritesCallCount++;
    if (favoritesCallCount === 1) {
      return json(route, favorites);
    }
    return json(route, [{ ...SPRIGATITO, favorite_id: 5 }]);
  });

  await page.route(`${API}/api/v1/caught_pokemons*`, (r) => json(r, caught));
}

/** Seed localStorage with a fake JWT + user before the page loads */
export async function seedAuthState(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("pokedex_token", "fake-test-jwt");
    localStorage.setItem(
      "pokedex_user",
      JSON.stringify({
        id: 1,
        email: "test@example.com",
        name: "Test User",
        avatar_url: "",
      }),
    );
  });
}

// ---------------------------------------------------------------------------
// A three-Pokémon dex whose detail pages name their neighbors
// ---------------------------------------------------------------------------

export const DEX = [
  SPRIGATITO,
  {
    id: 907,
    name: "floragato",
    types: ["grass"],
    sprite_url: "",
    pokedex_number: 2,
  },
  {
    id: 908,
    name: "meowscarada",
    types: ["grass", "dark"],
    sprite_url: "",
    pokedex_number: 3,
  },
];

// Enough moves to make the page several screens tall
const MOVES = Array.from({ length: 40 }, (_, i) => ({
  name: `move-${i + 1}`,
  level_learned: i + 1,
  learn_method: "level-up",
}));

export function detailFor(name: string) {
  const i = DEX.findIndex((p) => p.name === name);
  return {
    ...SPRIGATITO_DETAIL,
    pokemon: { ...SPRIGATITO_DETAIL.pokemon, ...DEX[i] },
    moves: MOVES,
    neighbors: { previous: DEX[i - 1] ?? null, next: DEX[i + 1] ?? null },
  };
}

// Returns the detail requests made, by Pokémon name
export async function mockPager(page: Page) {
  const requests: string[] = [];
  await mockPublicGameRoutes(page);
  await page.route(`${API}/api/v1/games/1*`, (r) =>
    r.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        game: GAME,
        pokemons: DEX,
        available_types: ["dark", "grass"],
        pokemon_ids: DEX.map((p) => p.id),
        dex_numbers: DEX.map((p) => p.pokedex_number),
        pagination: {
          total: 3,
          limit: 40,
          offset: 0,
          has_more: false,
          seeding: false,
        },
      }),
    }),
  );
  await page.route(
    /\/api\/v1\/pokemon\/(sprigatito|floragato|meowscarada)(\?|$)/,
    (r) => {
      const name = new URL(r.request().url()).pathname.split("/").pop()!;
      requests.push(name);
      return r.fulfill({
        contentType: "application/json",
        body: JSON.stringify(detailFor(name)),
      });
    },
  );
  return requests;
}

// Runs the test on the phone projects (playwright.config.ts) instead of desktop
export const ON_PHONE = { tag: "@phone" };

export type Point = { x: number; y: number };

// For tests of the browser's own panning and scrolling, which synthetic touches can't start
export function needsRealTouch(browserName: string) {
  test.skip(
    browserName === "webkit",
    "Playwright can't send WebKit real touch moves",
  );
}

type TouchType = "touchStart" | "touchMove" | "touchEnd";

// WebKit has no Touch constructor, only these older factories
interface LegacyTouchDocument {
  createTouch(
    view: Window,
    target: EventTarget,
    id: number,
    pageX: number,
    pageY: number,
    screenX: number,
    screenY: number,
  ): Touch;
  createTouchList(...touches: Touch[]): TouchList;
}

// WebKit takes no touch moves from Playwright, so this dispatches what iOS
// WebKit sends for a finger: each pointer event, then its touch event. The
// browser's own panning and scrolling never see them.
function syntheticTouch(page: Page) {
  return (type: TouchType, p?: Point, panning = false) =>
    page.evaluate(
      ({ type, p, panning }) => {
        const w = window as unknown as {
          touchTarget: Element;
          touchAt: Point;
          pointerCancelled: boolean;
        };
        if (p) w.touchAt = p;
        const { x, y } = w.touchAt;
        // A touch and its pointer stay with the element they started on
        if (type === "touchStart") {
          w.touchTarget = document.elementFromPoint(x, y)!;
          w.pointerCancelled = false;
        }
        const pointer = (name: string) =>
          w.touchTarget.dispatchEvent(
            new PointerEvent(name, {
              bubbles: true,
              cancelable: true,
              composed: true,
              pointerId: 1,
              pointerType: "touch",
              isPrimary: true,
              clientX: x,
              clientY: y,
              buttons: type === "touchEnd" ? 0 : 1,
            }),
          );
        // Once iOS pans the page it cancels the pointer
        if (panning && !w.pointerCancelled) {
          pointer("pointercancel");
          w.pointerCancelled = true;
        }
        const kind = { touchStart: "down", touchMove: "move", touchEnd: "up" };
        if (!w.pointerCancelled) pointer(`pointer${kind[type]}`);

        const doc = document as unknown as LegacyTouchDocument;
        const touch = doc.createTouch(
          window,
          w.touchTarget,
          1,
          x + window.scrollX,
          y + window.scrollY,
          x,
          y,
        );
        const down =
          type === "touchEnd"
            ? doc.createTouchList()
            : doc.createTouchList(touch);
        w.touchTarget.dispatchEvent(
          new TouchEvent(type.toLowerCase(), {
            bubbles: true,
            // Nor can a touch move stop the pan once it has started
            cancelable: !panning,
            composed: true,
            touches: down,
            targetTouches: down,
            changedTouches: doc.createTouchList(touch),
          }),
        );
      },
      { type, p, panning },
    );
}

// Real touch input in Chromium (Playwright's touchscreen only taps); release() lifts the finger.
// panAfter replays iOS WebKit starting its own pan after that many moves, so it needs WebKit.
export async function touchDrag(
  page: Page,
  from: Point,
  to: Point,
  {
    steps = 12,
    delay = 16,
    panAfter,
  }: { steps?: number; delay?: number; panAfter?: number } = {},
) {
  let touch: (
    type: TouchType,
    p?: Point,
    panning?: boolean,
  ) => Promise<unknown> = syntheticTouch(page);
  if (page.context().browser()?.browserType().name() === "chromium") {
    if (panAfter !== undefined) throw new Error("panAfter needs WebKit");
    const cdp = await page.context().newCDPSession(page);
    touch = (type, p) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: p ? [{ ...p, id: 1 }] : [],
      });
  }
  const panning = (moves: number) => panAfter !== undefined && moves > panAfter;
  await touch("touchStart", from);
  for (let i = 1; i <= steps; i++) {
    await touch(
      "touchMove",
      {
        x: from.x + ((to.x - from.x) * i) / steps,
        y: from.y + ((to.y - from.y) * i) / steps,
      },
      panning(i),
    );
    await page.waitForTimeout(delay);
  }
  return {
    release: () => touch("touchEnd", undefined, panning(steps + 1)),
  };
}
