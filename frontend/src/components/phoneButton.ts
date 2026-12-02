import { css } from "styled-components";

// Small buttons on phones, one style for every page; desktop keeps each button's own size
export const phoneButton = css`
  ${({ theme }) => theme.breakpoints.down("sm")} {
    min-height: 44px;
  }
`;
