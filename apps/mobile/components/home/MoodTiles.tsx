import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { CategoryItem } from "../../lib/useCategories";
import { getFullImageUrl } from "../../lib/config";
import { GradientScrim } from "../ui/GradientScrim";
import { tapLight } from "../../lib/haptics";

// Warm gradient per mood when the admin hasn't uploaded a picture.
const MOOD: Record<string, [string, string]> = {
  location: ["#0066CC", "#0EA5A4"],
  featured: ["#F59E0B", "#FF7A45"],
  cancelled: ["#F43F5E", "#FF7A45"],
  hasTurf: ["#16A34A", "#0EA5A4"],
  hasPool: ["#0EA5A4", "#0066CC"],
  isCoupleFriendly: ["#F43F5E", "#8B5CF6"],
  isPetFriendly: ["#F59E0B", "#16A34A"],
  "sortBy=rating": ["#F59E0B", "#F43F5E"],
};

/** "Pick a vibe" — picture tiles instead of grey icon circles. */
export function MoodTiles({
  categories,
  cityLabel,
  onPick,
}: {
  categories: CategoryItem[];
  cityLabel?: string | null;
  onPick: (c: CategoryItem) => void;
}) {
  return (
    <View className="mt-6">
      <Text className="px-5 text-lg font-[Inter_800ExtraBold] text-text-primary mb-3">Pick a vibe</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
        {categories.map((c) => {
          const label = c.filterKey === "location" && cityLabel ? cityLabel : c.name === "Cancellation Deals" ? "Just opened" : c.name;
          const [a, b] = MOOD[c.filterKey] || ["#0066CC", "#8B5CF6"];
          return (
            <TouchableOpacity
              key={String(c.id)}
              activeOpacity={0.88}
              onPress={() => {
                tapLight();
                onPick(c);
              }}
              style={{ width: 92, height: 112, borderRadius: 22, overflow: "hidden" }}
            >
              {c.imageUrl ? (
                <>
                  <Image source={{ uri: getFullImageUrl(c.imageUrl) }} style={{ width: "100%", height: "100%" }} contentFit="cover" cachePolicy="memory-disk" />
                  <GradientScrim from="bottom" strength={0.85} />
                </>
              ) : (
                <LinearGradient colors={[a, b]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, alignItems: "flex-start", padding: 12 }}>
                  {c.Icon ? <c.Icon size={26} color="#FFFFFF" /> : null}
                </LinearGradient>
              )}
              <View className="absolute left-0 right-0 bottom-0 p-2.5">
                <Text className="text-white text-xs font-[Inter_800ExtraBold]" numberOfLines={2}>{label}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function SectionHeader({ title, sub, action, onAction }: { title: string; sub?: string; action?: string; onAction?: () => void }) {
  return (
    <View className="px-5 flex-row items-end justify-between mb-3">
      <View className="flex-1 pr-3">
        <Text className="text-lg font-[Inter_800ExtraBold] text-text-primary">{title}</Text>
        {sub ? <Text className="text-xs font-[Inter_500Medium] text-text-muted mt-0.5">{sub}</Text> : null}
      </View>
      {action ? (
        <TouchableOpacity onPress={onAction} hitSlop={8}>
          <Text className="text-sm font-[Inter_700Bold] text-accent-blue">{action}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}
