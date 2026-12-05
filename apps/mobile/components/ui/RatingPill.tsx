import { View, Text } from "react-native";
import { Star, Sparkles } from "lucide-react-native";

/**
 * Shows the real rating, or "New" when nobody has reviewed yet.
 * (The API reports 5.0 for zero reviews, so count is the source of truth.)
 */
export function RatingPill({
  rating,
  count,
  variant = "glass",
}: {
  rating?: number | string | null;
  count?: number | null;
  variant?: "glass" | "plain";
}) {
  const reviews = Number(count) || 0;
  const glass = variant === "glass";
  const wrap = glass
    ? "bg-black/55 border border-white/20"
    : "bg-card border border-border";
  const text = glass ? "text-white" : "text-text-primary";

  if (reviews === 0) {
    return (
      <View className={`flex-row items-center px-2.5 py-1 rounded-full ${wrap}`}>
        <Sparkles size={11} color="#FF7A45" />
        <Text className={`ml-1 text-[11px] font-[Inter_700Bold] ${text}`}>New</Text>
      </View>
    );
  }

  return (
    <View className={`flex-row items-center px-2.5 py-1 rounded-full ${wrap}`}>
      <Star size={11} color="#F59E0B" fill="#F59E0B" />
      <Text className={`ml-1 text-[11px] font-[Inter_700Bold] ${text}`}>
        {Number(rating || 0).toFixed(1)}
        <Text className={glass ? "text-white/70 font-[Inter_500Medium]" : "text-text-muted font-[Inter_500Medium]"}> ({reviews})</Text>
      </Text>
    </View>
  );
}
