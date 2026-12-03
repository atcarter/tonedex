import { useId, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import { Link } from "react-router-dom";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Collapse from "@mui/material/Collapse";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import LinkIcon from "@mui/icons-material/Link";
import { alpha } from "@mui/material/styles";
import type { Pokemon } from "../types";
import { useRouteGame } from "../hooks/useRouteGame";
import { useGame } from "../hooks/useGame";
import { useDexView } from "../hooks/useDexView";
import { useFetchAllPages } from "../hooks/useFetchAllPages";
import { useUi } from "../hooks/useUi";
import { DexToggle } from "../components/DexToggle";
import { useTeam, MAX_TEAM_SIZE } from "../hooks/useTeam";
import { TeamAnalysis } from "../components/team/TeamAnalysis";
import { TypeBadge } from "../components/TypeBadge";
import { formatName } from "../utils/formatters";
import { ErrorText } from "./GamePage.styles";
import { phoneButton } from "../components/phoneButton";

const PageWrapper = styled.div`
  max-width: 1000px;
  margin: 0 auto;
  padding: 24px 16px;
  width: 100%;

  ${({ theme }) => theme.breakpoints.down("sm")} {
    padding: 16px max(16px, env(safe-area-inset-right))
      max(24px, env(safe-area-inset-bottom))
      max(16px, env(safe-area-inset-left));
  }
`;

const HeaderRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 16px;
`;

const Title = styled.h1`
  font-size: 1.5rem;
  font-weight: 800;
  color: ${({ theme }) => theme.palette.text.primary};
  margin: 0;
`;

const GameName = styled.span`
  font-size: 0.9rem;
  color: ${({ theme }) => theme.palette.text.secondary};
`;

// ── Slots ────────────────────────────────────────────────────────────────────

const SlotsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(140px, 100%), 1fr));
  gap: 10px;
  margin-bottom: 20px;
`;

const Slot = styled.div`
  position: relative;
`;

// The remove button sits beside the link, not inside it
const SlotLink = styled(Link)`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  height: 100%;
  box-sizing: border-box;
  padding: 12px 8px 10px;
  border-radius: 12px;
  background: ${({ theme }) => theme.palette.background.paper};
  border: 2px solid ${({ theme }) => theme.palette.divider};
  text-decoration: none;
  transition: border-color 0.15s ease;

  &:hover {
    border-color: ${({ theme }) => theme.palette.primary.main};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.palette.primary.main};
    outline-offset: 2px;
  }

  img {
    width: 64px;
    height: 64px;
    object-fit: contain;
    image-rendering: pixelated;
  }
`;

const EmptySlot = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 130px;
  border-radius: 12px;
  border: 2px dashed ${({ theme }) => theme.palette.divider};
  color: ${({ theme }) => theme.palette.text.secondary};
  font-size: 0.75rem;
`;

const SlotName = styled.span`
  font-size: 0.8rem;
  font-weight: 700;
  color: ${({ theme }) => theme.palette.text.primary};
  text-align: center;
`;

const SlotTypes = styled.div`
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  justify-content: center;
`;

const RemoveButton = styled(IconButton)`
  position: absolute !important;
  top: 2px !important;
  right: 2px !important;
  padding: 2px !important;

  svg {
    font-size: 14px;
    color: ${({ theme }) => theme.palette.text.secondary};
  }

  ${phoneButton}

  ${({ theme }) => theme.breakpoints.down("sm")} {
    top: 0 !important;
    right: 0 !important;
  }
`;

const ClearTeamButton = styled(Button)`
  ${phoneButton}
` as typeof Button;

const CopyLinkButton = styled(Button)`
  ${phoneButton}
` as typeof Button;

// ── Picker ───────────────────────────────────────────────────────────────────

// open, collapsed by the user, or collapsed because the team filled up
type PickerState = "open" | "collapsed" | "auto-collapsed";

const PickerToggle = styled(Button)<{ $open: boolean }>`
  margin-bottom: 10px !important;

  .MuiButton-endIcon svg {
    transition: transform 0.2s ease;
    transform: rotate(${({ $open }) => ($open ? "180deg" : "0deg")});
  }

  ${phoneButton}
`;

const PickerSection = styled(Collapse)`
  margin-bottom: 20px;
`;

const PickerBar = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;

  ${({ theme }) => theme.breakpoints.down("sm")} {
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
  }
`;

const PickerField = styled(TextField)`
  width: 240px;

  ${({ theme }) => theme.breakpoints.down("sm")} {
    width: 100%;
  }
`;

const PickerHint = styled.span`
  font-size: 0.8rem;
  color: ${({ theme }) => theme.palette.text.secondary};
`;

const PickerGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(170px, 100%), 1fr));
  gap: 8px;
  max-height: 320px;
  overflow-y: auto;
  padding: 2px;
`;

const PickerCard = styled.button`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 10px;
  border: 1px solid ${({ theme }) => theme.palette.divider};
  background: ${({ theme }) => theme.palette.background.paper};
  color: ${({ theme }) => theme.palette.text.primary};
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease;

  &:hover:not(:disabled) {
    border-color: ${({ theme }) => theme.palette.primary.main};
    background: ${({ theme }) => alpha(theme.palette.primary.main, 0.05)};
  }

  &:disabled {
    opacity: 0.4;
    cursor: default;
  }

  img {
    width: 36px;
    height: 36px;
    object-fit: contain;
    image-rendering: pixelated;
    flex-shrink: 0;
  }
`;

const LoadingRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.8rem;
  color: ${({ theme }) => theme.palette.text.secondary};
  padding: 12px 0;
`;

const ErrorRow = styled(LoadingRow)`
  color: ${({ theme }) =>
    theme.palette.mode === "dark"
      ? theme.palette.error.light
      : theme.palette.error.dark};
`;

const RetryButton = styled(Button)`
  ${phoneButton}
` as typeof Button;

function LoadError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <ErrorRow role="alert">
      {message}
      <RetryButton size="small" onClick={onRetry}>
        Retry
      </RetryButton>
    </ErrorRow>
  );
}

export function TeamBuilderPage() {
  const {
    game,
    gameId: numericGameId,
    slug,
    isPending: gamesPending,
    notFound,
    error: gamesError,
  } = useRouteGame();

  // The picker offers the view chosen on the game page
  const [dex, setDex] = useDexView();
  const dexQuery = useGame(numericGameId, dex);
  const { data, isLoading, hasNextPage, isFetchingNextPage } = dexQuery;
  const dexFailed = dexQuery.isError && !dexQuery.isFetching;
  const {
    team,
    pending,
    lookupFailed,
    retryLookup,
    addMember,
    removeMember,
    clearTeam,
    hasMember,
    isFull,
  } = useTeam(numericGameId);
  const { showToast } = useUi();

  // The URL holds the team, so the page's own address is the share link
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast({ message: "Link copied", severity: "success" });
    } catch {
      // No Clipboard API (insecure origin, older browser) or permission denied
      showToast({
        message: "Couldn't copy. Share the address bar link instead.",
        severity: "info",
      });
    }
  };

  const [filter, setFilter] = useState("");

  const pickerId = useId();
  const pickerToggleRef = useRef<HTMLButtonElement>(null);
  const [picker, setPicker] = useState<PickerState>(
    isFull ? "auto-collapsed" : "open",
  );
  const pickerOpen = picker === "open";
  // Collapse when the team fills; re-open on removal only if that collapse was automatic
  const [wasFull, setWasFull] = useState(isFull);
  if (wasFull !== isFull) {
    setWasFull(isFull);
    if (isFull) setPicker("auto-collapsed");
    else if (picker === "auto-collapsed") setPicker("open");
  }

  // Keep keyboard focus from falling to <body> when the picker hides
  const handlePickerExit = (node: HTMLElement) => {
    const active = document.activeElement;
    if (!active || active === document.body || node.contains(active)) {
      pickerToggleRef.current?.focus();
    }
  };

  // Team building needs the whole dex available in the picker — pull all pages
  useFetchAllPages(dexQuery);

  const candidates = useMemo(() => {
    const pokemons: Pokemon[] = data?.pages.flatMap((p) => p.pokemons) ?? [];
    const query = filter.trim().toLowerCase();
    return pokemons.filter(
      (p) =>
        !hasMember(p.id) && (!query || p.name.toLowerCase().includes(query)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hasMember derives from team
  }, [data, filter, team]);

  const emptySlots = Math.max(0, MAX_TEAM_SIZE - team.length);

  if (notFound) return <ErrorText>Game not found</ErrorText>;
  if (gamesError) return <ErrorText>{gamesError.message}</ErrorText>;
  if (gamesPending) {
    return (
      <PageWrapper>
        <LoadingRow>
          <CircularProgress size={16} sx={{ color: "primary.main" }} />
          Loading…
        </LoadingRow>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <HeaderRow>
        <Title>Team Builder</Title>
        {game && <GameName>{formatName(game.name)}</GameName>}
        <DexToggle value={dex} onChange={setDex} />
        {team.length > 0 && (
          <CopyLinkButton
            size="small"
            startIcon={<LinkIcon />}
            onClick={copyLink}
            sx={{ ml: "auto" }}
          >
            Copy link
          </CopyLinkButton>
        )}
        {team.length > 0 && (
          <ClearTeamButton
            size="small"
            color="error"
            onClick={clearTeam}
            // error.main fails 4.5:1 on the light page background
            sx={(theme) => ({
              color:
                theme.palette.mode === "dark"
                  ? theme.palette.error.light
                  : theme.palette.error.dark,
            })}
          >
            Clear team
          </ClearTeamButton>
        )}
      </HeaderRow>

      {pending && (
        <LoadingRow>
          <CircularProgress size={14} sx={{ color: "primary.main" }} />
          Loading the team…
        </LoadingRow>
      )}
      {lookupFailed && (
        <LoadError message="Could not load this team" onRetry={retryLookup} />
      )}

      <SlotsGrid>
        {team.map((member) => (
          <Slot key={member.id} data-testid="team-slot">
            <SlotLink to={`/game/${slug}/pokemon/${member.name}`}>
              <img src={member.sprite_url} alt="" loading="lazy" />
              <SlotName>{formatName(member.name)}</SlotName>
              <SlotTypes>
                {member.types.map((type) => (
                  <TypeBadge key={type} type={type} size="small" />
                ))}
              </SlotTypes>
            </SlotLink>
            <RemoveButton
              aria-label={`remove ${member.name}`}
              onClick={() => removeMember(member.name)}
            >
              <CloseIcon />
            </RemoveButton>
          </Slot>
        ))}
        {Array.from({ length: emptySlots }).map((_, i) => (
          <EmptySlot key={`empty-${i}`}>empty slot</EmptySlot>
        ))}
      </SlotsGrid>

      <PickerToggle
        ref={pickerToggleRef}
        $open={pickerOpen}
        aria-expanded={pickerOpen}
        aria-controls={pickerId}
        endIcon={<ExpandMoreIcon />}
        onClick={() => setPicker(pickerOpen ? "collapsed" : "open")}
      >
        {pickerOpen ? "Hide picker" : "Show picker"}
      </PickerToggle>

      <PickerSection in={pickerOpen} id={pickerId} onExit={handlePickerExit}>
        <PickerBar>
          <PickerField
            size="small"
            placeholder="Add a Pokémon..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            slotProps={{ htmlInput: { "aria-label": "Add a Pokémon" } }}
          />
          <PickerHint>
            {isFull
              ? "Team is full — remove a member to add another."
              : `${team.length} / ${MAX_TEAM_SIZE} picked`}
          </PickerHint>
        </PickerBar>

        {isLoading ? (
          <LoadingRow>
            <CircularProgress size={16} sx={{ color: "primary.main" }} />
            Loading the dex…
          </LoadingRow>
        ) : (
          <>
            {dexFailed ? (
              <LoadError
                message="Could not load the dex"
                onRetry={() => dexQuery.refetch()}
              />
            ) : (
              (hasNextPage || isFetchingNextPage) && (
                <LoadingRow>
                  <CircularProgress size={14} sx={{ color: "primary.main" }} />
                  Loading the full dex…
                </LoadingRow>
              )
            )}
            <PickerGrid>
              {candidates.map((pokemon) => (
                <PickerCard
                  key={pokemon.id}
                  disabled={isFull}
                  onClick={() => addMember(pokemon)}
                >
                  <img src={pokemon.sprite_url} alt="" loading="lazy" />
                  {formatName(pokemon.name)}
                </PickerCard>
              ))}
            </PickerGrid>
          </>
        )}
      </PickerSection>

      {team.length > 0 && <TeamAnalysis team={team} />}
    </PageWrapper>
  );
}
