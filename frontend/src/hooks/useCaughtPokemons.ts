// src/hooks/useCaughtPokemons.ts
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCaughtPokemons } from "../services/api";
import { useAppContext } from "./useAppContext";
import type { CaughtEntry } from "../types";

// User-owned data should be fresh on every mount, but a refetch while a change
// is in flight would undo its optimistic update
export function useCaughtPokemons(gameId: number) {
  const { token } = useAppContext();
  const queryClient = useQueryClient();

  return useQuery<CaughtEntry[]>({
    queryKey: ["caught", gameId],
    queryFn: () => getCaughtPokemons(gameId, token!),
    enabled: !!token && !!gameId,
    staleTime: () =>
      queryClient.isMutating({ mutationKey: ["caught", gameId] })
        ? Infinity
        : 0,
  });
}
