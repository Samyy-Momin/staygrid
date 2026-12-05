import { View, Text, FlatList, TouchableOpacity, RefreshControl, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "expo-router";
import { ChevronLeft, Clapperboard } from "lucide-react-native";
import { api } from "../lib/authApi";
import { useThemeColors } from "../lib/theme-colors";
import { MediaCover } from "../components/ui/MediaCover";
import { GradientScrim } from "../components/ui/GradientScrim";
import { ReelPlayerModal } from "../components/reels/ReelPlayerModal";

export default function ExploreScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { width } = useWindowDimensions();
  const cardW = (width - 16 * 2 - 12) / 2;
  const [mediaList, setMediaList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/api/explore");
      setMediaList(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Fetch explore feed error:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={["top", "left", "right"]}>
      <View className="px-4 py-3 flex-row items-center">
        <TouchableOpacity onPress={() => router.back()} hitSlop={10} className="w-10 h-10 rounded-full bg-card border border-border items-center justify-center">
          <ChevronLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View className="ml-3">
          <Text className="text-xl font-[Inter_800ExtraBold] text-text-primary">Watch the vibe</Text>
          <Text className="text-xs font-[Inter_500Medium] text-text-muted">Video tours of real StayGrid farmhouses</Text>
        </View>
      </View>

      {loading ? (
        <View className="flex-row flex-wrap justify-between px-4 pt-2">
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={{ width: cardW, height: i % 3 === 0 ? 290 : 220 }} className="bg-border rounded-3xl mb-3 opacity-60" />
          ))}
        </View>
      ) : mediaList.length === 0 ? (
        <View className="flex-1 justify-center items-center p-8">
          <Clapperboard size={40} color={colors.accentRose} />
          <Text className="text-base font-[Inter_800ExtraBold] text-text-primary mt-3">No video tours yet</Text>
          <Text className="text-xs text-text-muted text-center font-[Inter_500Medium] mt-1">Check back soon — hosts are filming their stays.</Text>
        </View>
      ) : (
        <FlatList
          data={mediaList}
          numColumns={2}
          keyExtractor={(item) => item.id}
          columnWrapperStyle={{ justifyContent: "space-between", paddingHorizontal: 16 }}
          contentContainerStyle={{ paddingTop: 8, paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.accentBlue} />}
          renderItem={({ item, index }) => {
            // Reels are tall, photos shorter — a lively staggered look.
            const h = item.type === "REEL" ? 290 : 220;
            return (
              <TouchableOpacity onPress={() => setOpenIndex(index)} activeOpacity={0.9} style={{ width: cardW, height: h, marginBottom: 12 }}>
                <MediaCover media={item} style={{ width: cardW, height: h, borderRadius: 24 }} />
                <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 120, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, overflow: "hidden" }}>
                  <GradientScrim from="bottom" strength={0.9} />
                </View>
                <View pointerEvents="none" className="absolute bottom-0 left-0 right-0 p-3">
                  <Text className="text-white text-xs font-[Inter_800ExtraBold]" numberOfLines={2}>
                    {item.caption || item.farmhouse?.title || "Video tour"}
                  </Text>
                  {item.farmhouse?.title && item.caption ? (
                    <Text className="text-white/75 text-[10px] font-[Inter_600SemiBold] mt-0.5" numberOfLines={1}>{item.farmhouse.title}</Text>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      <ReelPlayerModal items={mediaList} index={openIndex} onClose={() => setOpenIndex(null)} />
    </SafeAreaView>
  );
}
