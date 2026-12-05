import { useColorScheme } from "react-native";

export function useThemeColors() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  return {
    isDark,
    textPrimary: isDark ? "#F8FAFC" : "#1E293B",
    textMuted: isDark ? "#94A3B8" : "#64748B",
    surface: isDark ? "#0F172A" : "#FBFBF9",
    card: isDark ? "#1E293B" : "#FFFFFF",
    border: isDark ? "#334155" : "#E2E8F0",

    // Palette roles (keep these meanings consistent across screens):
    // Action buttons -> Emerald green · Selection / active tabs -> Royal blue
    // Ratings / price highlights -> Amber · Heart / wishlist -> Rose
    // Holiday mood accents (hero chips, timeline, deals) -> Sunset + Pool teal
    accentPrimary: "#10B981",
    accentBlue: isDark ? "#3B8FE6" : "#0066CC",
    accentPremium: "#F59E0B",
    accentNature: "#16A34A",
    accentRose: isDark ? "#FB7185" : "#F43F5E",
    accentSunset: isDark ? "#FF8A5B" : "#FF7A45",
    accentTeal: isDark ? "#2DD4BF" : "#0EA5A4",
    danger: "#EF4444",
    success: "#10B981",
    warning: "#F59E0B",
    glassBg: isDark ? "rgba(15,23,42,0.75)" : "rgba(251,251,249,0.75)",
    glassBorder: isDark ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.6)",
  };
}

export type ThemeColors = ReturnType<typeof useThemeColors>;
