import type { ReactNode } from "react";
import { renderHook, act } from "@testing-library/react";
import { MemoryRouter, useLocation, useNavigationType } from "react-router-dom";
import { useTeam, parseMembers, teamSearch, MAX_TEAM_SIZE } from "./useTeam";
import type { Pokemon } from "../types";

vi.mock("./useGame", () => ({ useGame: vi.fn() }));
const { useGame } = await import("./useGame");

function mon(id: number, name = `mon-${id}`): Pokemon {
  return { id, name, types: ["normal"], sprite_url: "" };
}

// What the national lookup returns; `undefined` while it loads
function mockNational(pokemons?: Pokemon[], state: object = {}) {
  vi.mocked(useGame).mockReturnValue({
    data: pokemons && { pages: [{ pokemons, pagination: {} }] },
    hasNextPage: false,
    isFetchingNextPage: false,
    fetchNextPage: vi.fn(),
    ...state,
  } as unknown as ReturnType<typeof useGame>);
}

function renderTeam(url = "/game/scarlet/team", gameId = 1) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
  );
  return renderHook(
    ({ id }: { id: number }) => ({
      ...useTeam(id),
      search: useLocation().search,
      navigationType: useNavigationType(),
    }),
    { wrapper, initialProps: { id: gameId } },
  );
}

const save = (gameId: number, team: Pokemon[]) =>
  window.localStorage.setItem(`pokedex_team_${gameId}`, JSON.stringify(team));
const stored = (gameId: number) =>
  JSON.parse(window.localStorage.getItem(`pokedex_team_${gameId}`) ?? "null");
const names = (team: Pokemon[]) => team.map((m) => m.name);

describe("parseMembers", () => {
  it("reads comma-separated names in order", () => {
    expect(parseMembers("sprigatito,pawmi")).toEqual(["sprigatito", "pawmi"]);
  });

  it("trims, lowercases, skips blanks and dedupes", () => {
    expect(parseMembers(" Pawmi,,pawmi, fuecoco ")).toEqual([
      "pawmi",
      "fuecoco",
    ]);
  });

  it("keeps the first six", () => {
    expect(parseMembers("a,b,c,d,e,f,g")).toHaveLength(MAX_TEAM_SIZE);
  });

  it("reads a missing or empty param as no members", () => {
    expect(parseMembers(null)).toEqual([]);
    expect(parseMembers("")).toEqual([]);
  });
});

describe("teamSearch", () => {
  it("writes the members with readable commas and keeps other params", () => {
    expect(teamSearch("?dex=national", ["sprigatito", "pawmi"])).toBe(
      "?dex=national&members=sprigatito,pawmi",
    );
  });

  it("round-trips through parseMembers", () => {
    const search = teamSearch("", ["sprigatito", "pawmi"]);
    expect(parseMembers(new URLSearchParams(search).get("members"))).toEqual([
      "sprigatito",
      "pawmi",
    ]);
  });

  it("removes the param for null and empties it for no members", () => {
    expect(teamSearch("?members=pawmi&dex=national", null)).toBe(
      "?dex=national",
    );
    expect(teamSearch("?members=pawmi", null)).toBe("");
    expect(teamSearch("?members=pawmi", [])).toBe("?members=");
  });
});

describe("useTeam", () => {
  // Bare `localStorage` resolves to Node's stub under vitest — use window's
  beforeEach(() => {
    window.localStorage.removeItem("pokedex_team_1");
    window.localStorage.removeItem("pokedex_team_2");
    mockNational();
  });

  it("restores the saved team into a URL without members", () => {
    save(1, [mon(1, "sprigatito"), mon(2, "pawmi")]);
    const { result } = renderTeam();

    expect(names(result.current.team)).toEqual(["sprigatito", "pawmi"]);
    expect(result.current.search).toBe("?members=sprigatito,pawmi");
    expect(result.current.navigationType).toBe("REPLACE");
  });

  it("shows the URL's team over the saved one and saves it", () => {
    save(1, [mon(1, "sprigatito")]);
    mockNational([mon(1, "sprigatito"), mon(2, "pawmi"), mon(3, "fuecoco")]);
    const { result } = renderTeam("/game/scarlet/team?members=fuecoco,pawmi");

    expect(names(result.current.team)).toEqual(["fuecoco", "pawmi"]);
    expect(names(stored(1))).toEqual(["fuecoco", "pawmi"]);
    expect(result.current.search).toBe("?members=fuecoco,pawmi");
  });

  it("drops unknown and excess names once the lookup is done", () => {
    mockNational([1, 2, 3, 4, 5, 6, 7].map((id) => mon(id)));
    const { result } = renderTeam(
      "/game/scarlet/team?members=mon-1,missingno,MON-2,mon-2,mon-3,mon-4,mon-5,mon-6,mon-7",
    );

    expect(names(result.current.team)).toEqual([
      "mon-1",
      "mon-2",
      "mon-3",
      "mon-4",
      "mon-5",
    ]);
    expect(result.current.search).toBe(
      "?members=mon-1,mon-2,mon-3,mon-4,mon-5",
    );
  });

  it("keeps names it can't resolve yet while the lookup loads", () => {
    save(1, [mon(1, "sprigatito")]);
    const { result } = renderTeam(
      "/game/scarlet/team?members=sprigatito,pawmi",
    );

    expect(result.current.pending).toBe(true);
    expect(names(result.current.team)).toEqual(["sprigatito"]);
    expect(result.current.search).toBe("?members=sprigatito,pawmi");
    expect(names(stored(1))).toEqual(["sprigatito"]);
  });

  it("keeps the names and offers a retry when the lookup fails", () => {
    save(1, [mon(1, "sprigatito")]);
    const refetch = vi.fn();
    mockNational(undefined, { isError: true, isFetching: false, refetch });
    const { result } = renderTeam(
      "/game/scarlet/team?members=sprigatito,pawmi",
    );

    expect(result.current.pending).toBe(false);
    expect(result.current.lookupFailed).toBe(true);
    expect(names(result.current.team)).toEqual(["sprigatito"]);
    expect(result.current.search).toBe("?members=sprigatito,pawmi");
    expect(names(stored(1))).toEqual(["sprigatito"]);

    act(() => void result.current.retryLookup());
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("shows the lookup as pending again while a retry runs", () => {
    mockNational(undefined, { isError: true, isFetching: true });
    const { result } = renderTeam("/game/scarlet/team?members=pawmi");

    expect(result.current.pending).toBe(true);
    expect(result.current.lookupFailed).toBe(false);
  });

  it("unescapes the commas another param's update escaped", () => {
    save(1, [mon(1, "sprigatito"), mon(2, "pawmi")]);
    // What the dex toggle's setSearchParams leaves behind
    const { result } = renderTeam(
      "/game/scarlet/team?members=sprigatito%2Cpawmi&dex=national",
    );

    expect(result.current.search).toBe(
      "?members=sprigatito,pawmi&dex=national",
    );
    expect(result.current.navigationType).toBe("REPLACE");
  });

  it("only looks names up when the saved team can't render them", () => {
    save(1, [mon(1, "sprigatito")]);
    renderTeam("/game/scarlet/team?members=sprigatito");
    expect(vi.mocked(useGame)).toHaveBeenLastCalledWith(1, "national", false);

    renderTeam("/game/scarlet/team?members=sprigatito,pawmi");
    expect(vi.mocked(useGame)).toHaveBeenLastCalledWith(1, "national", true);
  });

  it("writes adds, removes and clears to the URL and storage", () => {
    const { result } = renderTeam();

    act(() => result.current.addMember(mon(1, "sprigatito")));
    act(() => result.current.addMember(mon(1, "sprigatito"))); // duplicate ignored
    act(() => result.current.addMember(mon(2, "pawmi")));
    expect(result.current.search).toBe("?members=sprigatito,pawmi");
    expect(result.current.navigationType).toBe("REPLACE");
    expect(names(stored(1))).toEqual(["sprigatito", "pawmi"]);

    act(() => result.current.removeMember("sprigatito"));
    expect(names(result.current.team)).toEqual(["pawmi"]);
    expect(result.current.search).toBe("?members=pawmi");

    act(() => result.current.clearTeam());
    expect(result.current.team).toEqual([]);
    expect(result.current.search).toBe("");
    expect(stored(1)).toEqual([]);
  });

  it("keeps working for the session when localStorage refuses writes", () => {
    save(1, [mon(1, "sprigatito")]);
    const setItem = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("QuotaExceededError");
      });
    const { result } = renderTeam();
    try {
      act(() => result.current.clearTeam());
      // The cleared team isn't restored from the stale stored copy
      expect(result.current.team).toEqual([]);
      expect(result.current.search).toBe("");

      act(() => result.current.addMember(mon(2, "pawmi")));
      expect(names(result.current.team)).toEqual(["pawmi"]);
    } finally {
      setItem.mockRestore();
      // A successful write drops the session copy for the next test
      act(() => result.current.clearTeam());
    }
  });

  it("caps the team at six", () => {
    const { result } = renderTeam();

    // One act per add — addMember reads the committed URL
    for (let i = 1; i <= 8; i++) {
      act(() => result.current.addMember(mon(i)));
    }
    expect(result.current.team).toHaveLength(MAX_TEAM_SIZE);
    expect(result.current.isFull).toBe(true);
  });

  it("keeps teams separate per game", () => {
    save(1, [mon(1, "team-one")]);
    save(2, [mon(2, "team-two")]);
    // A game switch lands on a bare team URL (GameSelector)
    const two = renderTeam("/game/violet/team", 2);
    expect(names(two.result.current.team)).toEqual(["team-two"]);

    const one = renderTeam("/game/scarlet/team", 1);
    expect(names(one.result.current.team)).toEqual(["team-one"]);
    expect(names(stored(2))).toEqual(["team-two"]);
  });

  it("stores only the slim member shape", () => {
    const { result } = renderTeam();
    act(() =>
      result.current.addMember({
        ...mon(1),
        pokedex_number: 25,
        favorite_id: 99, // extra fields must not be persisted
      }),
    );

    expect(Object.keys(stored(1)[0]).sort()).toEqual([
      "id",
      "name",
      "pokedex_number",
      "sprite_url",
      "types",
    ]);
  });
});
