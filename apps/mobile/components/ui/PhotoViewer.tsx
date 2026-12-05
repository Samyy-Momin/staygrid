import { useEffect, useState } from "react";
import { Modal, View, Text, FlatList, ScrollView, TouchableOpacity, useWindowDimensions, StatusBar } from "react-native";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { GalleryItem } from "./PhotoCarousel";
import { MediaCover } from "./MediaCover";

function VideoSlide({ url, width, height }: { url: string; width: number; height: number }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.play();
  });
  return <VideoView style={{ width, height }} player={player} nativeControls contentFit="contain" />;
}

/**
 * Full-screen gallery. Pinch-to-zoom works on iOS (ScrollView zoom);
 * Android gets swipe + double-size viewing without zoom.
 */
export function PhotoViewer({
  visible,
  items,
  initialIndex,
  onClose,
}: {
  visible: boolean;
  items: GalleryItem[];
  initialIndex: number;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(initialIndex);

  useEffect(() => {
    if (visible) setIndex(initialIndex);
  }, [visible, initialIndex]);

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <StatusBar barStyle="light-content" />
      <View style={{ flex: 1, backgroundColor: "#000" }}>
        {visible && (
          <FlatList
            data={items}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={Math.min(initialIndex, Math.max(0, items.length - 1))}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            keyExtractor={(_, i) => String(i)}
            onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item, index: i }) => (
              <View style={{ width, height, justifyContent: "center" }}>
                {item.kind === "photo" ? (
                  <ScrollView
                    maximumZoomScale={3}
                    minimumZoomScale={1}
                    centerContent
                    showsHorizontalScrollIndicator={false}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ width, height, justifyContent: "center" }}
                  >
                    <Image source={{ uri: item.uri }} style={{ width, height }} contentFit="contain" cachePolicy="memory-disk" />
                  </ScrollView>
                ) : i === index && item.media?.mediaUrl ? (
                  <VideoSlide url={item.media.mediaUrl} width={width} height={height} />
                ) : (
                  <MediaCover media={item.media} style={{ width, height }} playSize="lg" />
                )}
              </View>
            )}
          />
        )}

        <View style={{ position: "absolute", top: insets.top + 8, left: 16, right: 16 }} className="flex-row justify-between items-center">
          <View className="bg-white/15 px-3 py-1.5 rounded-full">
            <Text className="text-white font-[Inter_700Bold] text-xs">
              {index + 1} / {items.length}
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} hitSlop={12} className="w-10 h-10 rounded-full bg-white/15 items-center justify-center">
            <X size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
