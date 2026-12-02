import { css } from "styled-components";

// Small buttons on phones, one style for every page: a 48px target, a bold
// label, a 20px icon and readable red. Desktop keeps each button's own look.
export const phoneButton = css`
  ${({ theme }) => theme.breakpoints.down("sm")} {
    min-width: 48px !important;
    min-height: 48px !important;
    font-size: 0.95rem !important;
    font-weight: 700 !important;

    .MuiSvgIcon-root {
      font-size: 20px !important;
    }

    /* primary.main is under 4.5:1 on the dark page; :where keeps a solid button's own color */
    ${({ theme }) =>
      theme.palette.mode === "dark" &&
      css`
        &:where(.MuiButton-text.MuiButton-colorPrimary) {
          color: ${theme.palette.primary.light} !important;
        }
      `}

    &.Mui-focusVisible {
      outline: 2px solid ${({ theme }) => theme.palette.text.primary};
      outline-offset: 2px;
    }
  }
`;
