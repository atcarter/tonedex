import { test, expect, type Page } from "@playwright/test";
import {
  DEX,
  ON_PHONE,
  mockAuthenticatedRoutes,
  mockPager,
  seedAuthState,
} from "./fixtures";

// Key screens at each phone's own size, compared with the Linux baselines in
// phone-screens.spec.ts-snapshots/ (see the README's Testing section).

const API = "http://localhost:3000";

test.describe("Phone screens", ON_PHONE, () => {
  test.beforeEach(async ({ page }) => {
    // Google's sign-in script stays off the network; signed in, it renders nothing
    await page.route("https://accounts.google.com/**", (r) =>
      r.fulfill({ contentType: "text/javascript", body: "" }),
    );
    await mockPager(page);
    await seedAuthState(page);
    await mockAuthenticatedRoutes(page);
  });

  const shot = async (page: Page, name: string) => {
    // React Query's devtools button, which only the dev server shows
    await page.addStyleTag({
      content: ".tsqd-parent-container { display: none !important; }",
    });
    // A few stray pixels from browser bumps; even a restyled button moves more
    await expect(page).toHaveScreenshot(`${name}.png`, { maxDiffPixels: 100 });
  };

  test("dex list", async ({ page }) => {
    await page.goto("/game/scarlet");
    await expect(page.getByText("Meowscarada", { exact: true })).toBeVisible();
    await shot(page, "dex");
  });

  for (const colorScheme of ["light", "dark"] as const) {
    test(`dex list, not caught only (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.route(`${API}/api/v1/caught_pokemons*`, (r) =>
        r.fulfill({
          contentType: "application/json",
          body: JSON.stringify([{ id: 1, pokemon_id: DEX[0].id, game_id: 1 }]),
        }),
      );
      await page.goto("/game/scarlet");
      await page.getByRole("button", { name: "Not caught" }).tap();
      await expect(page.locator("[data-dex]")).toHaveCount(2);
      await shot(page, `dex-not-caught-${colorScheme}`);
    });

    test(`dex list, signed out (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.addInitScript(() => localStorage.clear());
      await page.goto("/game/scarlet");
      await expect(
        page.getByText("Sign in to track what you've caught"),
      ).toBeVisible();
      await shot(page, `dex-signed-out-${colorScheme}`);
    });
  }

  test("detail page with Previous and Next", async ({ page }) => {
    await page.goto("/game/scarlet/pokemon/floragato");
    await expect(
      page.getByRole("navigation", { name: "Previous and next Pokémon" }),
    ).toBeVisible();
    await shot(page, "detail");
  });

  test("team builder", async ({ page }) => {
    await page.addInitScript((team) => {
      localStorage.setItem("pokedex_team_1", team);
    }, JSON.stringify(DEX));
    await page.goto("/game/scarlet/team");
    await expect(page.getByTestId("team-slot")).toHaveCount(3);
    await shot(page, "team");
  });

  test("compare", async ({ page }) => {
    await page.goto("/compare?left=sprigatito&right=meowscarada");
    await expect(page.getByText("BASE STAT TOTAL")).toHaveCount(2);
    await shot(page, "compare");
  });

  test("favorites", async ({ page }) => {
    const favorites = DEX.map((p, i) => ({ ...p, favorite_id: i + 1 }));
    await page.route(`${API}/api/v1/favorites`, (r) =>
      r.fulfill({
        contentType: "application/json",
        body: JSON.stringify(favorites),
      }),
    );
    await page.goto("/favorites");
    await expect(page.getByText("Meowscarada", { exact: true })).toBeVisible();
    await shot(page, "favorites");
  });
});
