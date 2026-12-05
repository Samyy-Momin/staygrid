import { vars } from "nativewind";

// Every colour below is a CSS variable that flips with the colour scheme, so a
// class such as `text-text-primary` is already correct in dark mode. Do not add
// `dark:text-surface` (it paints dark text on the dark surface).
// Values are "R G B" channels so Tailwind opacity modifiers (bg-danger/10) work;
// tailwind.config.js wraps them as rgb(var(--x) / <alpha-value>).
export const themes = {
  light: vars({
    "--color-surface": "251 251 249",
    "--color-card": "255 255 255",
    "--color-text-primary": "30 41 59",
    "--color-text-muted": "100 116 139",
    "--color-border": "226 232 240",
    "--color-accent-primary": "16 185 129",
    "--color-accent-blue": "0 102 204",
    "--color-accent-premium": "245 158 11",
    "--color-accent-nature": "22 163 74",
    "--color-accent-rose": "244 63 94",
    "--color-accent-sunset": "255 122 69",
    "--color-accent-teal": "14 165 164",
    "--color-success": "16 185 129",
    "--color-warning": "245 158 11",
    "--color-danger": "239 68 68",
  }),
  dark: vars({
    "--color-surface": "15 23 42",
    "--color-card": "30 41 59",
    "--color-text-primary": "248 250 252",
    "--color-text-muted": "148 163 184",
    "--color-border": "51 65 85",
    "--color-accent-primary": "16 185 129",
    "--color-accent-blue": "59 143 230",
    "--color-accent-premium": "245 158 11",
    "--color-accent-nature": "22 163 74",
    "--color-accent-rose": "251 113 133",
    "--color-accent-sunset": "255 138 91",
    "--color-accent-teal": "45 212 191",
    "--color-success": "16 185 129",
    "--color-warning": "245 158 11",
    "--color-danger": "239 68 68",
  })
};
