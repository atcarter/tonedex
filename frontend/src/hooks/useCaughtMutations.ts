// src/hooks/useCaughtMutations.ts
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { catchPokemon, uncatchPokemon } from "../services/api";
import { useAppContext } from "./useAppContext";
import type { CaughtEntry } from "../types";

export function useCaughtMutations(gameId: number) {
  const { token } = useAppContext();
  const queryClient = useQueryClient();
  const mutationKey = ["caught", gameId];

  // A refetch while another change is in flight would undo its optimistic update
  const refetchAfterLast = () => {
    if (queryClient.isMutating({ mutationKey }) === 1) {
      queryClient.invalidateQueries({ queryKey: ["caught", gameId] });
    }
  };

  const catch_ = useMutation({
    mutationKey,
    mutationFn: (pokemonId: number) => catchPokemon(pokemonId, gameId, token!),
    // Optimistic update: add entry to cache immediately
    onMutate: async (pokemonId) => {
      await queryClient.cancelQueries({ queryKey: ["caught", gameId] });
      // Temporary entry with id=-1; the saved entry replaces it on success.
      // Before the list loads, leave it unset: one entry would pass for all of it.
      queryClient.setQueryData<CaughtEntry[]>(
        ["caught", gameId],
        (old) =>
          old && [...old, { id: -1, pokemon_id: pokemonId, game_id: gameId }],
      );
    },
    onSuccess: (saved, pokemonId) => {
      queryClient.setQueryData<CaughtEntry[]>(["caught", gameId], (old) =>
        old?.map((c) =>
          c.id === -1 && c.pokemon_id === pokemonId ? saved : c,
        ),
      );
    },
    onError: (_err, pokemonId) => {
      queryClient.setQueryData<CaughtEntry[]>(["caught", gameId], (old) =>
        old?.filter((c) => c.id !== -1 || c.pokemon_id !== pokemonId),
      );
    },
    onSettled: refetchAfterLast,
  });

  const uncatch = useMutation({
    mutationKey,
    mutationFn: (caughtId: number) => uncatchPokemon(caughtId, token!),
    // Optimistic update: remove entry from cache immediately
    onMutate: async (caughtId) => {
      await queryClient.cancelQueries({ queryKey: ["caught", gameId] });
      const removed = queryClient
        .getQueryData<CaughtEntry[]>(["caught", gameId])
        ?.find((c) => c.id === caughtId);
      queryClient.setQueryData<CaughtEntry[]>(["caught", gameId], (old = []) =>
        old.filter((c) => c.id !== caughtId),
      );
      return { removed };
    },
    onError: (_err, _caughtId, context) => {
      const removed = context?.removed;
      if (removed) {
        queryClient.setQueryData<CaughtEntry[]>(
          ["caught", gameId],
          (old) => old && [...old, removed],
        );
      }
    },
    onSettled: refetchAfterLast,
  });

  return { catch_, uncatch };
}
