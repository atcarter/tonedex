import { test, expect, type Page } from "@playwright/test";
import {
  GAME,
  GAME_PAGE_RESPONSE,
  ON_PHONE,
  SPRIGATITO,
  SPRIGATITO_DETAIL,
  mockPublicGameRoutes,
} from "./fixtures";

// Picker collapse, slot links, the defense entries and share links, desktop and phone.

const API = "http://localhost:3000";

const DEX = [
  SPRIGATITO,
  { id: 907, name: "floragato", types: ["grass"] },
  { id: 909, name: "fuecoco", types: ["fire"] },
  { id: 912, name: "quaxly", types: ["water"] },
  { id: 921, name: "pawmi", types: ["electric"] },
  { id: 935, name: "charcadet", types: ["fire", "ghost"] },
  { id: 950, name: "klawf", types: ["rock"] },
  { id: 957, name: "tinkatink", types: ["fairy", "steel"] },
].map((p, i) => ({ sprite_url: "", pokedex_number: i + 1, ...p }));

async function mockTeamRoutes(page: Page) {
  await mockPublicGameRoutes(page);
  // Registered last, so it wins over the one-Pokémon fixture
  await page.route(`${API}/api/v1/games/1*`, (r) =>
    r.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ...GAME_PAGE_RESPONSE,
        pokemons: DEX,
        pagination: { ...GAME_PAGE_RESPONSE.pagination, total: DEX.length },
      }),
    }),
  );
  await page.route(`${API}/api/v1/pokemon/sprigatito*`, (r) =>
    r.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(SPRIGATITO_DETAIL),
    }),
  );
}

async function openTeamBuilder(page: Page, team: typeof DEX = []) {
  await mockTeamRoutes(page);
  await page.addInitScript((value) => {
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem("pokedex_team_1", value);
      sessionStorage.setItem("seeded", "1");
    }
  }, JSON.stringify(team));
  await page.goto(`/game/${GAME.name}/team`);
}

const pickerToggle = (page: Page) =>
  page.getByRole("button", { name: /picker/ });
const search = (page: Page) => page.getByLabel("Add a Pokémon");

const VIEWPORTS = [
  { label: "desktop", use: {} },
  {
    label: "phone",
    use: {
      viewport: { width: 375, height: 812 },
      isMobile: true,
      hasTouch: true,
    },
  },
];

for (const viewport of VIEWPORTS) {
  test.describe(`team builder (${viewport.label})`, () => {
    test.use(viewport.use);

    test("adding the sixth member collapses the picker and shows the analysis", async ({
      page,
    }) => {
      await openTeamBuilder(page, DEX.slice(0, 5));
      await expect(pickerToggle(page)).toHaveAttribute("aria-expanded", "true");

      await page.getByRole("button", { name: "Klawf" }).click();

      await expect(page.getByTestId("team-slot")).toHaveCount(6);
      await expect(pickerToggle(page)).toHaveAttribute(
        "aria-expanded",
        "false",
      );
      await expect(search(page)).toBeHidden();
      await expect(
        page.getByRole("button", { name: "Tinkatink" }),
      ).toBeHidden();
      await expect(page.getByText("Defensive Overview")).toBeInViewport();
    });

    test("removing a member re-opens a picker that collapsed itself", async ({
      page,
    }) => {
      await openTeamBuilder(page, DEX.slice(0, 6));
      await expect(pickerToggle(page)).toHaveAttribute(
        "aria-expanded",
        "false",
      );

      await page.getByRole("button", { name: "remove fuecoco" }).click();

      await expect(pickerToggle(page)).toHaveAttribute("aria-expanded", "true");
      await expect(search(page)).toBeVisible();
    });

    test("the keyboard toggles the picker, and a hand-collapsed picker stays shut", async ({
      page,
    }) => {
      await openTeamBuilder(page, DEX.slice(0, 2));
      const toggle = pickerToggle(page);

      await toggle.focus();
      await page.keyboard.press("Enter");
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await expect(search(page)).toBeHidden();
      // Slots and analysis sit straight under the toggle
      await expect(page.getByText("Defensive Overview")).toBeInViewport();

      await page.keyboard.press("Space");
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      await expect(search(page)).toBeVisible();

      await toggle.click();
      await page.getByRole("button", { name: "remove floragato" }).click();
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
    });

    test("its small buttons are 48px targets on a phone and compact on desktop", async ({
      page,
    }) => {
      await openTeamBuilder(page, DEX.slice(0, 2));
      await expect(page.getByTestId("team-slot")).toHaveCount(2);

      for (const name of [
        "Copy link",
        "Clear team",
        "remove sprigatito",
        /picker/,
      ]) {
        const box = (await page.getByRole("button", { name }).boundingBox())!;
        if (viewport.label === "phone") {
          expect(box.width).toBeGreaterThanOrEqual(48);
          expect(box.height).toBeGreaterThanOrEqual(48);
        } else {
          expect(box.height).toBeLessThan(40);
        }
      }
    });

    test("a slot opens the member's detail page; remove does not navigate", async ({
      page,
    }) => {
      await openTeamBuilder(page, DEX.slice(0, 3));

      await page.getByRole("button", { name: "remove fuecoco" }).click();
      await expect(page.getByTestId("team-slot")).toHaveCount(2);
      await expect(page).toHaveURL(
        /\/game\/scarlet\/team\?members=sprigatito,floragato$/,
      );

      await page.getByRole("link", { name: /Sprigatito/ }).click();
      await expect(page).toHaveURL(/\/game\/scarlet\/pokemon\/sprigatito$/);
      await expect(page.getByText("Scratch")).toBeVisible();
    });

    test("no defensive overview entry overflows", async ({ page }) => {
      await openTeamBuilder(page, DEX.slice(0, 6));
      await expect(page.getByText("Defensive Overview")).toBeVisible();

      const entries = page.getByTestId("defense-member");
      await expect(entries).toHaveCount(6);
      const overflowing = await entries.evaluateAll((els) =>
        els
          .flatMap((el) => [el, ...Array.from(el.querySelectorAll("li"))])
          .filter((el) => el.scrollWidth > el.clientWidth)
          .map((el) => el.textContent),
      );
      expect(overflowing).toEqual([]);
    });
  });
}

// Desktop, then both phones (@phone runs on the iPhone and Android projects)
for (const [label, tag] of [
  ["desktop", {}],
  ["phone", ON_PHONE],
] as const) {
  test(
    `a team's copied link opens the same team in a fresh browser (${label})`,
    tag,
    async ({ page, browser }, testInfo) => {
      // Records what Copy link writes, the same on every engine
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "clipboard", {
          configurable: true,
          value: {
            writeText: async (text: string) => {
              (window as unknown as { copied: string }).copied = text;
            },
          },
        });
      });
      await openTeamBuilder(page);

      for (const name of ["Quaxly", "Sprigatito", "Pawmi"]) {
        await page.getByRole("button", { name, exact: true }).click();
      }
      await page.getByRole("button", { name: "remove sprigatito" }).click();
      await expect(page).toHaveURL(
        /\/game\/scarlet\/team\?members=quaxly,pawmi$/,
      );

      await page.getByRole("button", { name: "Copy link" }).click();
      await expect(page.getByRole("alert")).toHaveText("Link copied");
      const link = await page.evaluate(
        () => (window as unknown as { copied: string }).copied,
      );
      expect(link).toBe(page.url());

      // No saved team there: the link alone carries it
      const { viewport, isMobile, hasTouch, userAgent, deviceScaleFactor } =
        testInfo.project.use;
      const fresh = await browser.newContext({
        viewport,
        isMobile,
        hasTouch,
        userAgent,
        deviceScaleFactor,
      });
      try {
        const other = await fresh.newPage();
        await mockTeamRoutes(other);
        await other.goto(link);

        await expect(other.getByTestId("team-slot")).toHaveCount(2);
        await expect(
          other.getByTestId("team-slot").getByRole("link"),
        ).toHaveText([/Quaxly/, /Pawmi/]);
        await expect(other).toHaveURL(link);
      } finally {
        await fresh.close();
      }
    },
  );
}
