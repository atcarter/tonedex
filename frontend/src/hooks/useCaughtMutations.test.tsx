import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useCaughtMutations } from "./useCaughtMutations";
import { catchPokemon } from "../services/api";
import type { CaughtEntry } from "../types";

vi.mock("../services/api", () => ({
  catchPokemon: vi.fn(),
  uncatchPokemon: vi.fn(),
}));
vi.mock("./useAppContext", () => ({
  useAppContext: () => ({ token: "test-jwt" }),
}));

const KEY = ["caught", 5];

// The request stays in flight, so the cache holds only the optimistic update
async function catchWhilePending(cached?: CaughtEntry[]) {
  vi.mocked(catchPokemon).mockReturnValue(new Promise(() => {}));
  const qc = new QueryClient();
  if (cached) qc.setQueryData(KEY, cached);
  const { result } = renderHook(() => useCaughtMutations(5), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    ),
  });
  act(() => result.current.catch_.mutate(7));
  await waitFor(() => expect(catchPokemon).toHaveBeenCalled());
  return qc.getQueryData(KEY);
}

describe("useCaughtMutations", () => {
  beforeEach(() => {
    vi.mocked(catchPokemon).mockReset();
  });

  it("adds a catch to the loaded list right away", async () => {
    const loaded = { id: 1, pokemon_id: 1, game_id: 5 };
    expect(await catchWhilePending([loaded])).toEqual([
      loaded,
      { id: -1, pokemon_id: 7, game_id: 5 },
    ]);
  });

  it("leaves the list unknown when it hasn't loaded", async () => {
    expect(await catchWhilePending()).toBeUndefined();
  });
});
