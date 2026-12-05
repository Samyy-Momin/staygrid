import { LinearGradient } from "expo-linear-gradient";
import { StyleProp, ViewStyle } from "react-native";

/**
 * Dark fade laid over photos so white text stays readable.
 * Tailwind `bg-gradient-*` classes do nothing in React Native — use this.
 */
export function GradientScrim({
  from = "top",
  strength = 0.85,
  style,
}: {
  from?: "top" | "bottom" | "both";
  strength?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const dark = `rgba(2,6,23,${strength})`;
  const colors: [string, string, ...string[]] =
    from === "bottom"
      ? ["transparent", "transparent", dark]
      : from === "top"
        ? [`rgba(2,6,23,${strength * 0.6})`, "transparent", "transparent"]
        : [`rgba(2,6,23,${strength * 0.55})`, "transparent", "transparent", dark];
  return (
    <LinearGradient
      pointerEvents="none"
      colors={colors}
      style={[{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }, style]}
    />
  );
}
