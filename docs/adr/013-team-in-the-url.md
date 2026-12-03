# ADR-013 — The Team Builder's Team Lives in the URL

**Date:** 2026-12-03
**Status:** Accepted

## Context

The team builder kept each game's team only in localStorage (`pokedex_team_<gameId>`). A team couldn't be shared: a link opened the recipient's own saved team, or an empty one. Compare already keeps its two Pokémon in the query string (`?left=&right=`), and the selected game and dex view live in the URL (ADR-005, ADR-009).

## Decision

**The URL owns the team.** `/game/scarlet/team?members=sprigatito,pawmi` lists species names in team order. `useTeam` reads the param, lowercases, dedupes and keeps the first six. Every add, remove and clear rewrites it with `replace`, so Back leaves the page in one step. The commas are written unescaped so the link stays readable.

**localStorage remembers the last team per game.** A team URL without `members` (the nav link, a game switch) gets the saved team written into it. Any team the URL shows, an opened link included, is saved for that game. The saved copies keep their slim shape (id, name, types, sprite, number). The hook reads them through `useSyncExternalStore`, and one effect writes both storage and the canonical URL, so an edit only changes the URL. If localStorage refuses a write, a session copy stands in.

**Names resolve against the game.** Members the saved team can render need no request. Other names (someone else's link) are looked up in the game's national view, which contains the regional one (ADR-009), fetched in full only while such a name is outstanding. A name still unknown when that lookup finishes drops out of the URL, as do names past the sixth. Until then, unresolved names stay in the URL and the page shows "Loading the team…". If the lookup fails they still stay, and the page shows "Could not load this team" with a Retry button that refetches it.

**Copy link** copies `window.location.href` with the Clipboard API and confirms with the "Link copied" toast (an MUI `Alert`, announced by screen readers). Where the Clipboard API is missing or refused, the toast points to the address bar instead.

## Consequences

**Positive:**
- A team is shareable as a plain link, with no server storage, accounts or short links.
- Reload, Back and Forward show the team in the URL; the address is always the share link.
- Teams saved before this change keep working: the stored format is unchanged and fills the first bare URL.

**Negative:**
- Opening a shared link replaces the recipient's saved team for that game.
- Resolving an unknown name fetches the game's whole national view (about 19 pages of 40 in Scarlet/Violet), and on a game whose national view isn't seeded yet it waits for `SeedNationalDexJob`.
- If that lookup fails, the unresolved names stay in the URL until a retry succeeds rather than being dropped, so a network error never shortens a shared team.

## Alternatives Considered

**Keep localStorage as the source and add a share button that encodes the team:** two sources of truth that disagree after any edit, and the address bar wouldn't be the link.

**Ids instead of names in the URL:** shorter, but unreadable, and names are already the URL's language (`/game/scarlet/pokemon/sprigatito`, Compare's `?left=`).

**Resolve names with the detail endpoint (`/api/v1/pokemon/:name`):** one request per member, but it doesn't check that the game has the Pokémon, and an unknown name reaches PokeAPI.
