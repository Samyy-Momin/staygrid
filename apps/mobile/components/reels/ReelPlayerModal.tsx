import { useEffect, useState } from "react";
import { Modal, View, Text, FlatList, TouchableOpacity, Pressable, useWindowDimensions, StatusBar } from "react-native";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { X, Volume2, VolumeX, MapPin, ChevronRight } from "lucide-react-native";
import { MediaCover } from "../ui/MediaCover";
import { GradientScrim } from "../ui/GradientScrim";
import { getFullImageUrl } from "../../lib/config";
import { formatINR } from "../../lib/format";
import { tapLight } from "../../lib/haptics";

function ActiveVideo({ url, muted, width, height }: { url: string; muted: boolean; width: number; height: number }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.muted = muted;
    p.play();
  });
  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);
  return <VideoView style={{ width, height }} player={player} nativeControls={false} contentFit="cover" />;
}

/**
 * Full-screen vertical reel feed. Swipe up/down between items; only the
 * visible reel plays (the rest show their cover), so memory stays low.
 */
export function ReelPlayerModal({
  items,
  index,
  onClose,
}: {
  items: any[];
  index: number | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [active, setActive] = useState(index ?? 0);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    if (index !== null) setActive(index);
  }, [index]);

  const visible = index !== null && items.length > 0;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <StatusBar barStyle="light-content" />
      <View style={{ flex: 1, backgroundColor: "#000" }}>
        {visible && (
          <FlatList
            data={items}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            initialScrollIndex={Math.min(index ?? 0, items.length - 1)}
            getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })}
            keyExtractor={(m, i) => m.id || String(i)}
            onMomentumScrollEnd={(e) => setActive(Math.round(e.nativeEvent.contentOffset.y / height))}
            windowSize={3}
            renderItem={({ item, index: i }) => {
              const isReel = item.type === "REEL";
              const fh = item.farmhouse;
              const price = fh?.price12Hours || fh?.price24Hours;
              return (
                <View style={{ width, height }}>
                  <Pressable style={{ flex: 1 }} onPress={() => isReel && setMuted((m) => !m)}>
                    {isReel && i === active ? (
                      <ActiveVideo url={item.mediaUrl} muted={muted} width={width} height={height} />
                    ) : isReel ? (
                      <MediaCover media={item} style={{ width, height }} showPlay={false} />
                    ) : (
                      <Image source={{ uri: getFullImageUrl(item.mediaUrl) }} style={{ width, height }} contentFit="contain" />
                    )}
                  </Pressable>
                  <GradientScrim from="both" strength={0.75} />

                  <View pointerEvents="box-none" style={{ position: "absolute", left: 20, right: 20, bottom: insets.bottom + 24 }}>
                    {item.caption ? (
                      <Text className="text-white text-sm font-[Inter_600SemiBold] mb-3" numberOfLines={3}>{item.caption}</Text>
                    ) : null}
                    {fh ? (
                      <TouchableOpacity
                        activeOpacity={0.9}
                        onPress={() => {
                          tapLight();
                          onClose();
                          router.push(`/farmhouse/${fh.id}`);
                        }}
                        className="flex-row items-center bg-white rounded-2xl p-2.5"
                      >
                        <Image
                          source={{ uri: getFullImageUrl(fh.photos?.[0]) }}
                          style={{ width: 48, height: 48, borderRadius: 12 }}
                          contentFit="cover"
                        />
                        <View className="flex-1 mx-3">
                          <Text className="text-[15px] font-[Inter_800ExtraBold] text-[#1E293B]" numberOfLines={1}>{fh.title}</Text>
                          <View className="flex-row items-center">
                            {fh.city ? (
                              <>
                                <MapPin size={11} color="#64748B" />
                                <Text className="ml-0.5 mr-2 text-xs font-[Inter_500Medium] text-[#64748B]" numberOfLines={1}>{fh.city}</Text>
                              </>
                            ) : null}
                            {price ? <Text className="text-xs font-[Inter_700Bold] text-[#10B981]">from ₹{formatINR(price)}</Text> : null}
                          </View>
                        </View>
                        <View className="bg-[#10B981] h-10 px-4 rounded-xl flex-row items-center">
                          <Text className="text-white text-sm font-[Inter_800ExtraBold]">View</Text>
                          <ChevronRight size={16} color="#FFFFFF" />
                        </View>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              );
            }}
          />
        )}

        <View style={{ position: "absolute", top: insets.top + 8, left: 16, right: 16 }} className="flex-row justify-between items-center">
          <TouchableOpacity onPress={() => setMuted((m) => !m)} hitSlop={12} className="w-10 h-10 rounded-full bg-black/45 items-center justify-center">
            {muted ? <VolumeX size={19} color="#FFFFFF" /> : <Volume2 size={19} color="#FFFFFF" />}
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} hitSlop={12} className="w-10 h-10 rounded-full bg-black/45 items-center justify-center">
            <X size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
