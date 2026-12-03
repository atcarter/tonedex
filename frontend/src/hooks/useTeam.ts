// src/hooks/useTeam.ts
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { Pokemon } from "../types";
import { useGame } from "./useGame";
import { useFetchAllPages } from "./useFetchAllPages";

export const MAX_TEAM_SIZE = 6;
export const TEAM_PARAM = "members";

/** `?members=a,b` → species names in team order, deduped and capped at six. */
export function parseMembers(value: string | null): string[] {
  const names = (value ?? "")
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(names)].slice(0, MAX_TEAM_SIZE);
}

/** `search` with `?members=` set to `names` (or removed when null), commas readable. */
export function teamSearch(search: string, names: string[] | null): string {
  const params = new URLSearchParams(search);
  if (names) params.set(TEAM_PARAM, names.join(","));
  else params.delete(TEAM_PARAM);
  const query = params.toString().replace(/%2C/gi, ",");
  return query ? `?${query}` : "";
}

function storageKey(gameId: number) {
  return `pokedex_team_${gameId}`;
}

// The saved teams, read as an external store so a write re-renders readers
const listeners = new Set<() => void>();
// Session copies of teams localStorage refused (private browsing quota)
const unsaved = new Map<string, string>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readSaved(gameId: number): string | null {
  const key = storageKey(gameId);
  try {
    return unsaved.get(key) ?? window.localStorage.getItem(key);
  } catch {
    return unsaved.get(key) ?? null;
  }
}

function writeSaved(gameId: number, team: Pokemon[]) {
  const key = storageKey(gameId);
  const value = JSON.stringify(team);
  try {
    window.localStorage.setItem(key, value);
    unsaved.delete(key);
  } catch {
    unsaved.set(key, value);
  }
  listeners.forEach((listener) => listener());
}

function parseSaved(raw: string | null): Pokemon[] {
  try {
    return raw ? (JSON.parse(raw) as Pokemon[]) : [];
  } catch {
    return [];
  }
}

// Enough to render slots and run the type analysis
const slim = ({ id, name, types, sprite_url, pokedex_number }: Pokemon) => ({
  id,
  name,
  types,
  sprite_url,
  pokedex_number,
});

const namesOf = (members: Pokemon[]) => members.map((m) => m.name).join(",");

// Per-game team owned by the URL (ADR-013). localStorage keeps the last team
// per game: restored into a URL without one, and used to render its members.
export function useTeam(gameId: number) {
  const { search } = useLocation();
  const navigate = useNavigate();
  const param = new URLSearchParams(search).get(TEAM_PARAM);

  const raw = useSyncExternalStore(subscribe, () => readSaved(gameId));
  const saved = useMemo(() => parseSaved(raw), [raw]);
  // Members picked this visit, so a new name renders before it is saved
  const [picked, setPicked] = useState<Pokemon[]>([]);
  // The last edit until the URL moves on: the router commits navigations as
  // transitions, so a quick second click would otherwise edit a stale team
  const [edited, setEdited] = useState<{
    names: string[];
    from: string | null;
  } | null>(null);
  if (edited && param !== edited.from) setEdited(null);
  // Reset when navigating between games (render-time reset, no effect flash)
  const [prevGameId, setPrevGameId] = useState(gameId);
  if (prevGameId !== gameId) {
    setPrevGameId(gameId);
    setPicked([]);
    setEdited(null);
  }

  const namesKey = edited?.names.join(",") ?? param ?? namesOf(saved);
  const names = useMemo(() => parseMembers(namesKey), [namesKey]);

  const known = useMemo(
    () => new Map([...saved, ...picked].map((p) => [p.name, p])),
    [saved, picked],
  );
  // Names from someone else's link resolve against the national view, a
  // superset of the regional one (ADR-009)
  const needsLookup = names.some((name) => !known.has(name));
  const national = useGame(gameId, "national", needsLookup);
  useFetchAllPages(national);
  const pages = national.data?.pages;
  const lookupDone =
    !!pages &&
    !national.hasNextPage &&
    !pages[pages.length - 1]?.pagination.seeding;

  const team = useMemo(() => {
    const dex = new Map(
      pages?.flatMap((page) => page.pokemons).map((p) => [p.name, p]),
    );
    return names.flatMap((name) => known.get(name) ?? dex.get(name) ?? []);
  }, [names, known, pages]);
  // Unknown names drop out only once the lookup has finished, never on a failure
  const unresolved = team.length < names.length && !lookupDone;
  const lookupFailed = unresolved && national.isError && !national.isFetching;
  const pending = unresolved && !lookupFailed;
  const retryLookup = () => national.refetch();

  // The only writer of storage and the canonical URL: saves the team shown,
  // restores a saved team into a bare URL and drops unknown or excess names
  useEffect(() => {
    if (!gameId || unresolved) return;
    if (namesOf(saved) !== namesOf(team)) writeSaved(gameId, team.map(slim));
    const resolved = team.length > 0 ? team.map((m) => m.name) : null;
    // Raw search, so commas another param's update escaped are restored too
    const canonical = teamSearch(search, resolved);
    if (search !== canonical) {
      navigate({ search: canonical }, { replace: true });
    }
  }, [gameId, unresolved, saved, team, search, navigate]);

  // Edits only change the URL, replacing the entry so Back leaves in one step.
  // An empty team is written as `?members=` so it isn't mistaken for a bare
  // URL and restored before the effect saves it.
  const edit = (next: string[]) => {
    setEdited({ names: next, from: param });
    navigate({ search: teamSearch(search, next) }, { replace: true });
  };

  const isFull = names.length >= MAX_TEAM_SIZE;

  const hasMember = (pokemonId: number) =>
    team.some((member) => member.id === pokemonId);

  const addMember = (pokemon: Pokemon) => {
    if (isFull || names.includes(pokemon.name)) return;
    setPicked((prev) => [...prev, slim(pokemon)]);
    edit([...names, pokemon.name]);
  };

  const removeMember = (name: string) =>
    edit(names.filter((member) => member !== name));

  const clearTeam = () => edit([]);

  return {
    team,
    pending,
    lookupFailed,
    retryLookup,
    addMember,
    removeMember,
    clearTeam,
    hasMember,
    isFull,
  };
}
