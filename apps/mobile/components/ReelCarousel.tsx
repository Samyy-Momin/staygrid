import { View, Text, FlatList, TouchableOpacity } from "react-native";
import { useState, useEffect } from "react";
import { useRouter } from "expo-router";
import { Clapperboard, ChevronRight } from "lucide-react-native";
import { api } from "../lib/authApi";
import { MediaCover } from "./ui/MediaCover";
import { GradientScrim } from "./ui/GradientScrim";
import { ReelPlayerModal } from "./reels/ReelPlayerModal";

/** Home-screen strip of reel tiles. Every tile has a real cover image. */
export function ReelCarousel() {
  const router = useRouter();
  const [reels, setReels] = useState<any[]>([]);
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  useEffect(() => {
    api
      .get("/api/explore?type=REEL")
      .then((res) => setReels(Array.isArray(res.data) ? res.data : []))
      .catch((err) => console.error("Fetch reels error:", err));
  }, []);

  if (reels.length === 0) return null;

  return (
    <View className="my-4">
      <View className="flex-row justify-between items-center px-4 mb-3">
        <View className="flex-row items-center">
          <Clapperboard size={18} color="#F43F5E" />
          <Text className="ml-2 text-lg font-[Inter_800ExtraBold] text-text-primary">Watch the vibe</Text>
        </View>
        <TouchableOpacity onPress={() => router.push("/explore")} activeOpacity={0.7} className="flex-row items-center">
          <Text className="text-sm font-[Inter_700Bold] text-accent-blue">See all</Text>
          <ChevronRight size={16} color="#0066CC" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={reels}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <TouchableOpacity onPress={() => setOpenIndex(index)} activeOpacity={0.9} style={{ width: 140, height: 236 }}>
            <MediaCover media={item} style={{ width: 140, height: 236, borderRadius: 22 }} />
            <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 110, borderBottomLeftRadius: 22, borderBottomRightRadius: 22, overflow: "hidden" }}>
              <GradientScrim from="bottom" strength={0.9} />
            </View>
            <View pointerEvents="none" className="absolute bottom-0 left-0 right-0 p-3">
              <Text className="text-white text-xs font-[Inter_800ExtraBold]" numberOfLines={2}>
                {item.farmhouse?.title || item.caption || "Video tour"}
              </Text>
              {item.farmhouse?.city ? (
                <Text className="text-white/75 text-[10px] font-[Inter_600SemiBold]" numberOfLines={1}>{item.farmhouse.city}</Text>
              ) : null}
            </View>
          </TouchableOpacity>
        )}
      />

      <ReelPlayerModal items={reels} index={openIndex} onClose={() => setOpenIndex(null)} />
    </View>
  );
}
