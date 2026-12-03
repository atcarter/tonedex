import styled from "styled-components";
import Button from "@mui/material/Button";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import type {
  Neighbor,
  NeighborEntry,
  Neighbors,
} from "../../hooks/useNeighbors";
import { formatDexNumber, formatName } from "../../utils/formatters";
import { phoneButton } from "../phoneButton";

// The page's bottom padding on phones, so the bar covers nothing
export const PHONE_BAR_HEIGHT =
  "calc(57px + max(8px, env(safe-area-inset-bottom)))";

const Nav = styled.nav`
  display: flex;
  gap: 4px;
  min-width: 0;

  /* Phones: a bar fixed to the bottom, above the home indicator */
  ${({ theme }) => theme.breakpoints.down("sm")} {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: ${({ theme }) => theme.zIndex.appBar};
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    padding: 8px max(8px, env(safe-area-inset-right))
      max(8px, env(safe-area-inset-bottom)) max(8px, env(safe-area-inset-left));
    background: ${({ theme }) => theme.palette.background.paper};
    border-top: 1px solid ${({ theme }) => theme.palette.divider};
  }
`;

// aria-disabled rather than disabled, so a pressed button keeps focus at an end
const NavButton = styled(Button)`
  color: ${({ theme }) => theme.palette.primary.main} !important;
  font-weight: 600 !important;
  text-transform: none !important;
  min-width: 0 !important;

  &[aria-disabled="true"] {
    color: ${({ theme }) => theme.palette.text.disabled} !important;
    cursor: default;
  }

  ${phoneButton}

  /* Solid on phones; an end stays readable but plainly off */
  ${({ theme }) => theme.breakpoints.down("sm")} {
    background: ${({ theme }) => theme.palette.primary.main} !important;
    color: ${({ theme }) => theme.palette.primary.contrastText} !important;

    &[aria-disabled="true"] {
      background: transparent !important;
      color: ${({ theme }) => theme.palette.text.secondary} !important;
      box-shadow: inset 0 0 0 1px ${({ theme }) => theme.palette.divider};
    }
  }
` as typeof Button;

const Label = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

// Desktop shows a bare chevron at an end
const EndLabel = styled.span`
  display: none;

  ${({ theme }) => theme.breakpoints.down("sm")} {
    display: inline;
  }
`;

const WORD: Record<Neighbor, string> = { previous: "Previous", next: "Next" };
const KEY: Record<Neighbor, string> = {
  previous: "ArrowLeft",
  next: "ArrowRight",
};

function entryText(entry: NeighborEntry) {
  const name = formatName(entry.name);
  return entry.pokedex_number != null
    ? `${formatDexNumber(entry.pokedex_number)} ${name}`
    : name;
}

interface NeighborNavProps {
  // null while the neighbors are loading
  neighbors: Neighbors | null;
  onGo: (to: Neighbor) => void;
}

export function NeighborNav({ neighbors, onGo }: NeighborNavProps) {
  const button = (to: Neighbor) => {
    const entry = neighbors?.[to] ?? null;
    const label = entry
      ? `${WORD[to]} Pokémon: ${entryText(entry)}`
      : neighbors
        ? `No ${to} Pokémon`
        : `${WORD[to]} Pokémon`;

    return (
      <NavButton
        aria-label={label}
        aria-disabled={!entry}
        aria-keyshortcuts={KEY[to]}
        startIcon={to === "previous" ? <ChevronLeftIcon /> : undefined}
        endIcon={to === "next" ? <ChevronRightIcon /> : undefined}
        onClick={() => entry && onGo(to)}
      >
        {entry ? (
          <Label>{entryText(entry)}</Label>
        ) : (
          <EndLabel>{WORD[to]}</EndLabel>
        )}
      </NavButton>
    );
  };

  return (
    <Nav aria-label="Previous and next Pokémon">
      {button("previous")}
      {button("next")}
    </Nav>
  );
}
