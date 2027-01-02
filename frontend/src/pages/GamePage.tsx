import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Chip from "@mui/material/Chip";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import type { Pokemon } from "../types";
import { TYPE_COLORS } from "../constants/typeColors";
import { useAppContext } from "../hooks/useAppContext";
import { useRouteGame } from "../hooks/useRouteGame";
import { useGame, PAGE_SIZE } from "../hooks/useGame";
import { useCaughtPokemons } from "../hooks/useCaughtPokemons";
import { useDexView, dexSearch } from "../hooks/useDexView";
import { PokemonCard } from "../components/PokemonCard";
import { DexToggle } from "../components/DexToggle";
import { dexSections, type DexSection } from "../utils/dexSections";
import {
  PageWrapper,
  FilterBar,
  DexToggleSlot,
  PageLinks,
  Grid,
  Sentinel,
  LoadingContainer,
  LoadingText,
  RedSpinner,
  ErrorText,
  CountText,
  EmptyText,
  CaughtCounter,
  CaughtDot,
  TypeFilters,
  JumpRow,
  JumpLabel,
  JumpChip,
  BackToTop,
  SeedingBanner,
} from "./GamePage.styles";

// Shared by every chip in the filter row
const FILTER_CHIP_SX = {
  height: "22px",
  fontSize: "0.7rem",
  cursor: "pointer",
  "& .MuiChip-label": { px: "8px" },
};

export function GamePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { setSelectedGame, currentUser } = useAppContext();
  const {
    game,
    gameId: numericGameId,
    slug,
    isPending: gamesPending,
    notFound,
    error: gamesError,
  } = useRouteGame();
  const [dex, setDex] = useDexView();

  const {
    data,
    isLoading,
    isError,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useGame(numericGameId, dex);

  const { data: caught } = useCaughtPokemons(numericGameId);

  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [notCaughtSelected, setNotCaughtSelected] = useState(false);
  // Without the caught list, every Pokémon would look uncaught
  const caughtKnown = !!currentUser && caught !== undefined;
  const notCaughtOnly = notCaughtSelected && caughtKnown;
  const viewKey = `${numericGameId}:${dex}`;
  const [prevViewKey, setPrevViewKey] = useState(viewKey);
  const sentinelRef = useRef<HTMLDivElement>(null);
  // Depth to restore on back/refresh, captured from ?loaded= before we start
  // rewriting it below. State rather than a ref because render reads it.
  const [restoreTarget, setRestoreTarget] = useState(
    () => Number(searchParams.get("loaded")) || 0,
  );

  // Reset per-list state when the game or dex view changes (during render, not in an effect)
  if (prevViewKey !== viewKey) {
    setPrevViewKey(viewKey);
    setSelectedTypes([]);
    setNotCaughtSelected(false);
    setRestoreTarget(Number(searchParams.get("loaded")) || 0);
  }

  // Sync selectedGame context with URL on game change
  useEffect(() => {
    if (game || notFound) setSelectedGame(game);
  }, [game, notFound, setSelectedGame]);

  // Infinite scroll sentinel
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { rootMargin: "200px" },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // An active filter means the user is searching the whole dex — pull
  // the remaining pages so matches aren't limited to what's been scrolled
  // past. (Name lookups live in the AppBar search, which navigates directly.)
  const filterActive = selectedTypes.length > 0 || notCaughtOnly;
  useEffect(() => {
    if (filterActive && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [filterActive, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const loadedOffset = data
    ? (data.pages[data.pages.length - 1]?.pagination.offset ?? 0)
    : 0;

  // Dex-section quick-jump: load through the target's page, then scroll to it
  const [jumpTarget, setJumpTarget] = useState<DexSection | null>(null);
  const jumpOffsetNeeded = jumpTarget
    ? Math.floor(jumpTarget.index / PAGE_SIZE) * PAGE_SIZE
    : 0;

  // Refetch pages up to whichever depth is demanded — the ?loaded= restore
  // target (back-navigation / refresh keeps the grid's height for native
  // scroll restoration) or a pending section jump.
  const demandedOffset = Math.max(restoreTarget, jumpOffsetNeeded);
  useEffect(() => {
    if (
      demandedOffset > 0 &&
      loadedOffset < demandedOffset &&
      hasNextPage &&
      !isFetchingNextPage
    ) {
      fetchNextPage();
    }
  }, [
    demandedOffset,
    loadedOffset,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  ]);

  // Once the jump target's card exists, scroll to it
  useEffect(() => {
    if (jumpTarget == null) return;
    const el = document.querySelector(`[data-dex="${jumpTarget.start}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      // Clearing the target depends on the DOM (has the card rendered yet?),
      // which render can't see, so it has to happen here.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setJumpTarget(null);
    }
  }, [jumpTarget, loadedOffset]);

  // Floating back-to-top once the user is a couple of screens down
  const [showBackToTop, setShowBackToTop] = useState(false);
  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 600);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Record the loaded depth in the URL (replace — no history spam)
  useEffect(() => {
    if (loadedOffset > 0) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("loaded", String(loadedOffset));
          return next;
        },
        { replace: true },
      );
    }
  }, [loadedOffset, setSearchParams]);

  const availableTypes: string[] = data?.pages[0]?.available_types ?? [];
  const caughtIds = useMemo(
    () =>
      new Set(
        caught
          ?.filter((c) => c.game_id === numericGameId)
          .map((c) => c.pokemon_id),
      ),
    [caught, numericGameId],
  );
  // Caught entries count only when the Pokémon is in the list being shown
  const caughtInView = useMemo(
    () =>
      (data?.pages[0]?.pokemon_ids ?? []).filter((id) => caughtIds.has(id))
        .length,
    [data, caughtIds],
  );
  const pagination = data?.pages[data.pages.length - 1]?.pagination ?? null;

  const toggleType = useCallback((type: string) => {
    setSelectedTypes((prev) => {
      if (prev.includes(type)) return prev.filter((t) => t !== type);
      if (prev.length >= 2) return prev;
      return [...prev, type];
    });
  }, []);

  const typeMatches = useMemo(() => {
    const pokemons: Pokemon[] = data?.pages.flatMap((p) => p.pokemons) ?? [];
    return pokemons.filter((p) =>
      selectedTypes.every((t) => p.types.includes(t)),
    );
  }, [data, selectedTypes]);
  const filtered = useMemo(
    () =>
      notCaughtOnly
        ? typeMatches.filter((p) => !caughtIds.has(p.id))
        : typeMatches,
    [typeMatches, notCaughtOnly, caughtIds],
  );

  // Only large dexes get quick-jump sections; hidden while filtering
  // (filtered results don't align with dex-number sections)
  const sections = dexSections(data?.pages[0]?.dex_numbers ?? []);

  if (notFound) return <ErrorText>Game not found</ErrorText>;
  if (gamesError) return <ErrorText>{gamesError.message}</ErrorText>;

  if (isLoading || gamesPending) {
    return (
      <LoadingContainer>
        <RedSpinner size={28} />
        <LoadingText>Loading Pokémon...</LoadingText>
      </LoadingContainer>
    );
  }

  // Only surface a full-page error when nothing has loaded at all. A failed
  // fetchNextPage (e.g. a transient rate limit mid-scroll) keeps the grid and
  // shows an inline notice at the sentinel instead.
  if (isError && !data) {
    return (
      <ErrorText>
        {error instanceof Error ? error.message : "Failed to load Pokémon"}
      </ErrorText>
    );
  }

  return (
    <PageWrapper>
      {pagination?.seeding && (
        <SeedingBanner>
          <CircularProgress
            size={16}
            sx={{ color: "text.secondary", flexShrink: 0 }}
          />
          {dex === "national"
            ? "The national dex is being built in the background for the first time. It will appear here automatically in a few minutes."
            : "Pokémon data is being loaded in the background for the first time. The dex will appear here automatically in a minute."}
        </SeedingBanner>
      )}

      <FilterBar>
        <DexToggleSlot>
          <DexToggle value={dex} onChange={setDex} />
        </DexToggleSlot>
        {pagination && pagination.total > 0 && (
          <CountText>
            {filtered.length} / {pagination.total}
            {filterActive && hasNextPage && " — searching entire dex…"}
          </CountText>
        )}
        {caughtKnown && pagination && pagination.total > 0 && (
          <CaughtCounter>
            <CaughtDot>●</CaughtDot>
            {caughtInView} / {pagination.total} caught
          </CaughtCounter>
        )}
        {!currentUser && pagination && pagination.total > 0 && (
          <CountText>Sign in to track what you've caught</CountText>
        )}
        <PageLinks>
          <Button
            size="small"
            component={Link}
            to={`/game/${slug}/team${dexSearch(dex)}`}
            sx={{ fontWeight: 700, flexShrink: 0 }}
          >
            Team builder
          </Button>
          <Button
            size="small"
            component={Link}
            to="/compare"
            sx={{ fontWeight: 700, flexShrink: 0 }}
          >
            Compare
          </Button>
        </PageLinks>
      </FilterBar>

      {availableTypes.length > 0 && (
        <TypeFilters>
          {/* First, so it's reachable without scrolling */}
          {filterActive && (
            <Chip
              label="clear"
              size="small"
              onClick={() => {
                setSelectedTypes([]);
                setNotCaughtSelected(false);
              }}
              sx={{
                ...FILTER_CHIP_SX,
                bgcolor: "transparent",
                color: "text.secondary",
                border: "2px solid",
                borderColor: "divider",
              }}
            />
          )}
          {currentUser && (
            <Chip
              label="Not caught"
              size="small"
              color={notCaughtOnly ? "primary" : "default"}
              disabled={!caughtKnown}
              aria-pressed={notCaughtOnly}
              onClick={() => setNotCaughtSelected((prev) => !prev)}
              sx={{
                ...FILTER_CHIP_SX,
                fontWeight: 700,
                border: "2px solid",
                ...(notCaughtOnly
                  ? { borderColor: "primary.main" }
                  : { bgcolor: "transparent", borderColor: "text.secondary" }),
                "&.Mui-focusVisible": { borderColor: "text.primary" },
              }}
            />
          )}
          {availableTypes.map((type) => {
            const c = TYPE_COLORS[type] ?? { bg: "#999", color: "#fff" };
            const selected = selectedTypes.includes(type);
            return (
              <Chip
                key={type}
                label={type}
                size="small"
                onClick={() => toggleType(type)}
                sx={{
                  ...FILTER_CHIP_SX,
                  fontWeight: 700,
                  textTransform: "capitalize",
                  bgcolor: selected ? c.bg : "transparent",
                  color: selected ? c.color : c.bg,
                  border: `2px solid ${c.bg}`,
                  opacity: selectedTypes.length === 2 && !selected ? 0.4 : 1,
                  "&:hover": {
                    bgcolor: selected ? c.bg : `${c.bg}22`,
                  },
                }}
              />
            );
          })}
        </TypeFilters>
      )}

      {sections.length > 0 && !filterActive && (
        <JumpRow>
          <JumpLabel>Jump to</JumpLabel>
          {sections.map((section) => (
            <JumpChip
              key={section.start}
              type="button"
              onClick={() => setJumpTarget(section)}
            >
              {section.start}–{section.end}
            </JumpChip>
          ))}
        </JumpRow>
      )}

      <Grid>
        {filtered.map((pokemon) => (
          <div key={pokemon.id} data-dex={pokemon.pokedex_number}>
            <PokemonCard
              pokemon={pokemon}
              gameId={numericGameId}
              gameSlug={slug}
              dex={dex}
            />
          </div>
        ))}
      </Grid>
      {notCaughtOnly &&
        typeMatches.length > 0 &&
        filtered.length === 0 &&
        !hasNextPage && <EmptyText>No Pokémon left to catch here</EmptyText>}

      <BackToTop
        aria-label="back to top"
        $visible={showBackToTop}
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      >
        <KeyboardArrowUpIcon />
      </BackToTop>

      <Sentinel ref={sentinelRef}>
        {isFetchingNextPage && (
          <>
            <CircularProgress size={14} sx={{ color: "primary.main" }} />
            <span>Loading more...</span>
          </>
        )}
        {isError && !isFetchingNextPage && (
          <span>
            {error instanceof Error
              ? error.message
              : "Couldn't load more Pokémon"}
          </span>
        )}
      </Sentinel>
    </PageWrapper>
  );
}
