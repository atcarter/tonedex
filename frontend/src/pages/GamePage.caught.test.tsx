import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ThemeProvider as SCThemeProvider } from "styled-components";
import { ThemeProvider } from "@mui/material/styles";
import { GamePage } from "./GamePage";
import { buildTheme } from "../theme";
import {
  catchPokemon,
  getCaughtPokemons,
  uncatchPokemon,
} from "../services/api";
import type { CaughtEntry, Pokemon } from "../types";

// Real cards and caught hooks over a fake API, to cover overlapping requests
vi.mock("../services/api", () => ({
  catchPokemon: vi.fn(),
  uncatchPokemon: vi.fn(),
  getCaughtPokemons: vi.fn(),
}));
vi.mock("../hooks/useAppContext", () => ({
  useAppContext: () => ({
    token: "test-jwt",
    currentUser: { id: 1 },
    setSelectedGame: () => {},
  }),
}));
vi.mock("../hooks/useFavorites", () => ({
  useFavorites: () => ({ data: [] }),
}));

const SCARLET = { id: 1, name: "scarlet", generation: 9, region: "paldea" };
vi.mock("../hooks/useGames", () => ({
  useGames: () => ({ data: [SCARLET] }),
}));

const POKEMONS: Pokemon[] = ["sprigatito", "fuecoco", "quaxly"].map(
  (name, i) => ({
    id: i + 1,
    name,
    types: ["normal"],
    sprite_url: `/sprites/${name}.png`,
    pokedex_number: i + 1,
  }),
);
const GAME_QUERY = {
  data: {
    pages: [
      {
        game: SCARLET,
        pokemons: POKEMONS,
        available_types: ["normal"],
        pokemon_ids: [1, 2, 3],
        dex_numbers: [1, 2, 3],
        pagination: {
          total: 3,
          limit: 40,
          offset: 0,
          has_more: false,
          seeding: false,
        },
      },
    ],
  },
  fetchNextPage: () => {},
  hasNextPage: false,
};
vi.mock("../hooks/useGame", () => ({
  useGame: () => GAME_QUERY,
  PAGE_SIZE: 40,
}));

const theme = buildTheme("light");

// Each POST stays in flight until the test saves or fails it
function fakeServer() {
  const saved: CaughtEntry[] = [];
  const requests = new Map<
    number,
    { resolve: (e: CaughtEntry) => void; reject: (e: Error) => void }
  >();
  vi.mocked(getCaughtPokemons).mockImplementation(async () => [...saved]);
  vi.mocked(catchPokemon).mockImplementation(
    (id) =>
      new Promise((resolve, reject) => requests.set(id, { resolve, reject })),
  );
  vi.mocked(uncatchPokemon).mockImplementation(async (id) => {
    saved.splice(
      saved.findIndex((c) => c.id === id),
      1,
    );
  });
  // Long enough for a refetch to land and render
  const settle = (respond: () => void) =>
    act(async () => {
      respond();
      await new Promise((r) => setTimeout(r, 50));
    });
  return {
    idle: () => settle(() => {}),
    save: (id: number) =>
      settle(() => {
        const entry = { id: id + 100, pokemon_id: id, game_id: 1 };
        saved.push(entry);
        requests.get(id)!.resolve(entry);
      }),
    fail: (id: number) =>
      settle(() => requests.get(id)!.reject(new Error("offline"))),
  };
}

const shown = () =>
  screen
    .queryAllByRole("button", { name: /^mark .* caught$/ })
    .map((b) => b.getAttribute("aria-label")!.split(" ")[1]);

async function markTwoWithFilterOn() {
  const server = fakeServer();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/game/scarlet"]}>
        <ThemeProvider theme={theme}>
          <SCThemeProvider theme={theme}>
            <Routes>
              <Route path="/game/:gameId" element={<GamePage />} />
            </Routes>
          </SCThemeProvider>
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(await screen.findByText(/0 \/ 3 caught/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Not caught" }));
  for (const name of ["sprigatito", "fuecoco"]) {
    fireEvent.click(
      screen.getByRole("button", { name: `mark ${name} caught` }),
    );
    await waitFor(() => expect(shown()).not.toContain(name));
  }
  await waitFor(() => expect(catchPokemon).toHaveBeenCalledTimes(2));
  expect(shown()).toEqual(["quaxly"]);
  return server;
}

describe("GamePage marking cards in quick succession", () => {
  it("brings neither card back", async () => {
    const server = await markTwoWithFilterOn();

    await server.save(1);
    expect(shown()).toEqual(["quaxly"]);
    expect(getCaughtPokemons).toHaveBeenCalledTimes(1);

    await server.save(2);
    expect(shown()).toEqual(["quaxly"]);
    expect(getCaughtPokemons).toHaveBeenCalledTimes(2);
    expect(screen.getByText(/2 \/ 3 caught/)).toBeVisible();
  });

  it("keeps both caught when the filter is turned off meanwhile", async () => {
    const server = await markTwoWithFilterOn();
    await server.save(1);

    fireEvent.click(screen.getByRole("button", { name: "Not caught" }));
    await server.idle();
    for (const name of ["sprigatito", "fuecoco"]) {
      expect(
        screen.getByRole("button", { name: `mark ${name} caught` }),
      ).toHaveAttribute("aria-pressed", "true");
    }
  });

  it("undoes the first while the second is still in flight", async () => {
    const server = await markTwoWithFilterOn();
    await server.save(1);
    fireEvent.click(screen.getByRole("button", { name: "Not caught" }));

    const marker = (name: string) =>
      screen.getByRole("button", { name: `mark ${name} caught` });
    fireEvent.click(marker("sprigatito"));
    await server.idle();
    expect(uncatchPokemon).toHaveBeenCalledWith(101, "test-jwt");
    expect(marker("sprigatito")).toHaveAttribute("aria-pressed", "false");
    expect(marker("fuecoco")).toHaveAttribute("aria-pressed", "true");

    await server.save(2);
    expect(marker("sprigatito")).toHaveAttribute("aria-pressed", "false");
    expect(marker("fuecoco")).toHaveAttribute("aria-pressed", "true");
  });

  it("brings back only the one that failed", async () => {
    const server = await markTwoWithFilterOn();

    await server.fail(1);
    expect(shown()).toEqual(["sprigatito", "quaxly"]);

    await server.save(2);
    expect(shown()).toEqual(["sprigatito", "quaxly"]);
    expect(screen.getByText(/1 \/ 3 caught/)).toBeVisible();
  });
});
