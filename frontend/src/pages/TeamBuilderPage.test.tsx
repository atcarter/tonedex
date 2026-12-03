import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import {
  BrowserRouter,
  MemoryRouter,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { ThemeProvider as SCThemeProvider } from "styled-components";
import { ThemeProvider } from "@mui/material/styles";
import { TeamBuilderPage } from "./TeamBuilderPage";
import { buildTheme } from "../theme";
import { UiContext } from "../contexts/UiContext";
import type { Pokemon } from "../types";

vi.mock("../hooks/useGames", () => ({ useGames: vi.fn() }));
vi.mock("../hooks/useGame", () => ({ useGame: vi.fn() }));
// Its own behaviour is covered elsewhere; stubbed to keep the picker in focus
vi.mock("../components/team/TeamAnalysis", () => ({
  TeamAnalysis: () => <div data-testid="analysis" />,
}));

const { useGames } = await import("../hooks/useGames");
const { useGame } = await import("../hooks/useGame");

const theme = buildTheme("light");

const POKEMONS: Pokemon[] = [
  "sprigatito",
  "fuecoco",
  "quaxly",
  "pawmi",
  "lechonk",
  "tarountula",
  "nymble",
].map((name, i) => ({
  id: 100_001 + i,
  name,
  types: ["normal"],
  sprite_url: "",
  pokedex_number: i + 1,
}));

function setup(
  initialTeam: Pokemon[] = [],
  {
    route = "/game/scarlet/team",
    gamesQuery = {
      data: [{ id: 1, name: "scarlet", generation: 9, region: "paldea" }],
    } as object,
    // Overrides for the picker's query and the team's national lookup
    dexQuery = {} as object,
    nationalQuery = {} as object,
    // The app's router, so window.location follows the page
    browser = false,
  } = {},
) {
  localStorage.setItem("pokedex_team_1", JSON.stringify(initialTeam));
  vi.mocked(useGames).mockReturnValue(
    gamesQuery as unknown as ReturnType<typeof useGames>,
  );
  const loaded = {
    data: { pages: [{ pokemons: POKEMONS, pagination: {} }] },
    isLoading: false,
    hasNextPage: false,
    isFetchingNextPage: false,
    fetchNextPage: vi.fn(),
  };
  vi.mocked(useGame).mockImplementation(
    (_id, dex) =>
      ({
        ...loaded,
        ...(dex === "national" ? nationalQuery : dexQuery),
      }) as unknown as ReturnType<typeof useGame>,
  );
  const routes = (
    <Routes>
      <Route
        path="/game/:gameId/team"
        element={
          <>
            <TeamBuilderPage />
            <Search />
          </>
        }
      />
      <Route
        path="/game/:gameId/pokemon/:pokemonName"
        element={<p>detail page</p>}
      />
    </Routes>
  );
  if (browser) window.history.replaceState(null, "", route);

  render(
    <UiContext.Provider value={{ showToast } as never}>
      <ThemeProvider theme={theme}>
        <SCThemeProvider theme={theme}>
          {browser ? (
            <BrowserRouter>{routes}</BrowserRouter>
          ) : (
            <MemoryRouter initialEntries={[route]}>{routes}</MemoryRouter>
          )}
        </SCThemeProvider>
      </ThemeProvider>
    </UiContext.Provider>,
  );
}

const showToast = vi.fn();

// The page's query string, decoded, for checking the team in the URL
function Search() {
  return (
    <output data-testid="search">
      {decodeURIComponent(useLocation().search)}
    </output>
  );
}

const toggle = () => screen.getByRole("button", { name: /picker/ });
const addByName = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name: new RegExp(name, "i") }));

afterEach(() => {
  localStorage.clear();
  showToast.mockClear();
  window.history.replaceState(null, "", "/");
});

describe("TeamBuilderPage picker", () => {
  it("collapses automatically when the sixth member is added", async () => {
    setup(POKEMONS.slice(0, 5));
    expect(toggle()).toHaveAttribute("aria-expanded", "true");

    addByName("tarountula");

    expect(screen.getAllByTestId("team-slot")).toHaveLength(6);
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(toggle()).toHaveTextContent("Show picker");
    await waitFor(() =>
      expect(screen.getByLabelText("Add a Pokémon")).not.toBeVisible(),
    );
    // Focus lands on the toggle, not <body>
    expect(toggle()).toHaveFocus();
    expect(screen.getByTestId("analysis")).toBeInTheDocument();
  });

  it("starts collapsed for a team that is already full", () => {
    setup(POKEMONS.slice(0, 6));
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
  });

  it("toggles the picker by hand with a partial or full team", () => {
    setup(POKEMONS.slice(0, 2));
    const button = toggle();
    expect(button).toHaveAttribute(
      "aria-controls",
      screen.getByLabelText("Add a Pokémon").closest(".MuiCollapse-root")!.id,
    );

    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");

    addByName("pawmi");
    addByName("lechonk");
    addByName("tarountula");
    addByName("nymble");
    expect(button).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
  });

  it("re-opens on removal after an automatic collapse", () => {
    setup(POKEMONS.slice(0, 5));
    addByName("tarountula");
    expect(toggle()).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(screen.getByRole("button", { name: "remove fuecoco" }));

    expect(toggle()).toHaveAttribute("aria-expanded", "true");
  });

  it("stays collapsed on removal when the user collapsed it", () => {
    setup(POKEMONS.slice(0, 6));
    fireEvent.click(toggle()); // show
    fireEvent.click(toggle()); // hide by hand

    fireEvent.click(screen.getByRole("button", { name: "remove fuecoco" }));

    expect(screen.getAllByTestId("team-slot")).toHaveLength(5);
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
  });
});

describe("TeamBuilderPage picker loading", () => {
  it("reports a failed dex page instead of loading forever, and retries", () => {
    const refetch = vi.fn();
    setup([], {
      dexQuery: { hasNextPage: true, isError: true, refetch },
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not load the dex",
    );
    expect(screen.queryByText("Loading the full dex…")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

describe("TeamBuilderPage slots", () => {
  it("opens the member's detail page for the current game", () => {
    setup(POKEMONS.slice(0, 2));

    const link = screen.getByRole("link", { name: /Sprigatito/ });
    expect(link).toHaveAttribute("href", "/game/scarlet/pokemon/sprigatito");

    fireEvent.click(link);
    expect(screen.getByText("detail page")).toBeInTheDocument();
  });

  it("removes a member without navigating", () => {
    setup(POKEMONS.slice(0, 2));

    fireEvent.click(screen.getByRole("button", { name: "remove sprigatito" }));

    expect(screen.queryByText("detail page")).not.toBeInTheDocument();
    expect(screen.getAllByTestId("team-slot")).toHaveLength(1);
    expect(
      screen.queryByRole("link", { name: /Sprigatito/ }),
    ).not.toBeInTheDocument();
  });
});

describe("TeamBuilderPage game lookup", () => {
  it("reports an unknown game name", () => {
    setup([], { route: "/game/not-a-game/team" });
    expect(screen.getByText("Game not found")).toBeInTheDocument();
    expect(screen.queryByText("Team Builder")).not.toBeInTheDocument();
  });

  it("reports a failed games list for a name URL", () => {
    setup([], {
      gamesQuery: { isPending: false, error: new Error("Network down") },
    });
    expect(screen.getByText("Network down")).toBeInTheDocument();
    expect(screen.queryByText("Team Builder")).not.toBeInTheDocument();
  });

  it("waits for the games list instead of showing an empty team", () => {
    setup(POKEMONS.slice(0, 2), { gamesQuery: { isPending: true } });
    expect(screen.getByText("Loading…")).toBeInTheDocument();
    expect(screen.queryAllByTestId("team-slot")).toHaveLength(0);
    expect(screen.queryByText("Team Builder")).not.toBeInTheDocument();
  });
});

describe("TeamBuilderPage share link", () => {
  const writeText = vi.fn();
  beforeEach(() => {
    writeText.mockReset();
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
  });

  it("keeps the team in the URL as it changes", () => {
    setup(POKEMONS.slice(0, 1));
    expect(screen.getByTestId("search")).toHaveTextContent(
      "?members=sprigatito",
    );

    addByName("pawmi");
    expect(screen.getByTestId("search")).toHaveTextContent(
      "?members=sprigatito,pawmi",
    );

    fireEvent.click(screen.getByRole("button", { name: "Clear team" }));
    expect(screen.getByTestId("search")).toBeEmptyDOMElement();
  });

  it("shows the team from an opened link", () => {
    setup([], { route: "/game/scarlet/team?members=quaxly,fuecoco" });
    expect(
      screen.getAllByRole("link").map((link) => link.getAttribute("href")),
    ).toEqual([
      "/game/scarlet/pokemon/quaxly",
      "/game/scarlet/pokemon/fuecoco",
    ]);
  });

  it("copies the team's link and confirms it", async () => {
    writeText.mockResolvedValue(undefined);
    setup(POKEMONS.slice(0, 2), { browser: true });

    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith({
        message: "Link copied",
        severity: "success",
      }),
    );
    expect(writeText).toHaveBeenCalledWith(
      expect.stringMatching(
        /\/game\/scarlet\/team\?members=sprigatito,fuecoco$/,
      ),
    );
  });

  it("points to the address bar when the Clipboard API is missing", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });
    setup(POKEMONS.slice(0, 2));

    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        expect.objectContaining({ severity: "info" }),
      ),
    );
  });

  it("reports a failed team lookup, keeps the link and retries", () => {
    const refetch = vi.fn();
    setup([], {
      route: "/game/scarlet/team?members=quaxly,fuecoco",
      nationalQuery: { data: undefined, isError: true, refetch },
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not load this team",
    );
    expect(screen.queryByText("Loading the team…")).not.toBeInTheDocument();
    expect(screen.getByTestId("search")).toHaveTextContent(
      "?members=quaxly,fuecoco",
    );

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("hides Copy link for an empty team", () => {
    setup();
    expect(
      screen.queryByRole("button", { name: "Copy link" }),
    ).not.toBeInTheDocument();
  });
});
