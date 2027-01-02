import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  DEX,
  ON_PHONE,
  mockAuthenticatedRoutes,
  mockPager,
  seedAuthState,
} from "./fixtures";

const API = "http://localhost:3000";
const PROMPT = "Sign in to track what you've caught";

const notCaught = (page: Page) =>
  page.getByRole("button", { name: "Not caught" });
const cards = (page: Page) => page.locator("[data-dex]");

// Signed in with the first Pokémon caught; a POST adds to the list
async function openSignedIn(page: Page) {
  const caught = [{ id: 1, pokemon_id: DEX[0].id, game_id: 1 }];
  await mockPager(page);
  await seedAuthState(page);
  await mockAuthenticatedRoutes(page);
  await page.route(`${API}/api/v1/caught_pokemons*`, (r) => {
    if (r.request().method() === "POST") {
      const { pokemon_id } = r.request().postDataJSON();
      const entry = { id: caught.length + 1, pokemon_id, game_id: 1 };
      caught.push(entry);
      return r.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify(entry),
      });
    }
    return r.fulfill({
      contentType: "application/json",
      body: JSON.stringify(caught),
    });
  });
  await page.goto("/game/scarlet");
  await expect(page.getByText("1 / 3 caught")).toBeVisible();
}

// AA contrast of the element showing this text; the type chips' brand colors aren't checked
async function expectContrast(page: Page, text: string) {
  // MUI lays an empty ripple over a tapped chip, and axe won't judge what's under it
  await page.addStyleTag({
    content: ".MuiTouchRipple-root { display: none !important; }",
  });
  // A color transition caught half-way reads as in-between colors
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => !(a instanceof CSSTransition)),
  );
  const { violations, passes } = await new AxeBuilder({ page })
    .withRules(["color-contrast"])
    .analyze();
  const showing = (results: typeof passes) =>
    results.flatMap((r) => r.nodes).filter((n) => n.html.includes(text));
  expect(showing(violations)).toEqual([]);
  expect(showing(passes)).toHaveLength(1);
}

test("catches the rest of the dex from the keyboard", async ({ page }) => {
  await openSignedIn(page);

  await notCaught(page).focus();
  await page.keyboard.press("Space");
  await expect(notCaught(page)).toHaveAttribute("aria-pressed", "true");
  await expect(cards(page)).toHaveCount(2);

  await page.getByRole("button", { name: "mark floragato caught" }).focus();
  await page.keyboard.press("Enter");
  await expect(cards(page)).toHaveCount(1);
  await expect(page.getByText("2 / 3 caught")).toBeVisible();

  // Focus carries on from where the removed card was
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "mark meowscarada caught" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("No Pokémon left to catch here")).toBeVisible();
});

test.describe("Phone caught progress", ON_PHONE, () => {
  for (const colorScheme of ["light", "dark"] as const) {
    test.describe(colorScheme, () => {
      test.use({ viewport: { width: 375, height: 812 }, colorScheme });

      test("filters to what's left to catch", async ({ page }) => {
        await openSignedIn(page);
        await expectContrast(page, "Not caught");
        await notCaught(page).tap();
        await expect(cards(page)).toHaveCount(2);
        await expectContrast(page, "Not caught");
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(375);
      });

      test("asks signed-out visitors to sign in", async ({ page }) => {
        await mockPager(page);
        await page.goto("/game/scarlet");
        await expect(page.getByText(PROMPT)).toBeVisible();
        await expect(notCaught(page)).toHaveCount(0);
        await expectContrast(page, PROMPT);
        // The links wrap below the prompt together
        const [team, compare] = await Promise.all(
          ["Team builder", "Compare"].map((name) =>
            page.getByRole("link", { name }).boundingBox(),
          ),
        );
        expect(compare!.y).toBe(team!.y);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(375);
      });
    });
  }
});
