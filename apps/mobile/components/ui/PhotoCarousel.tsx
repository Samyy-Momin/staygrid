import { useRef, useState } from "react";
import { View, Text, FlatList, Pressable, NativeSyntheticEvent, NativeScrollEvent } from "react-native";
import { Image } from "expo-image";
import { MediaCover } from "./MediaCover";

export type GalleryItem =
  | { kind: "photo"; uri: string }
  | { kind: "video"; media: any };

/**
 * Swipeable full-width gallery with dots and a live "n / total" counter.
 * Videos (reels) sit in the same strip as photos and show a play ring.
 */
export function PhotoCarousel({
  items,
  width,
  height,
  onPressItem,
  onIndexChange,
  showCounter = true,
  dotsBottom = 14,
  rounded = 0,
}: {
  items: GalleryItem[];
  width: number;
  height: number;
  onPressItem?: (index: number) => void;
  onIndexChange?: (index: number) => void;
  showCounter?: boolean;
  dotsBottom?: number;
  rounded?: number;
}) {
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList>(null);

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    if (next !== index) {
      setIndex(next);
      onIndexChange?.(next);
    }
  };

  // Dots: show at most 7 so a 20-photo listing doesn't overflow.
  const total = items.length;
  const maxDots = 7;
  const start = Math.max(0, Math.min(index - Math.floor(maxDots / 2), total - maxDots));
  const dotIdx = Array.from({ length: Math.min(total, maxDots) }, (_, i) => start + i);

  return (
    <View style={{ width, height, borderRadius: rounded, overflow: "hidden" }}>
      <FlatList
        ref={listRef}
        data={items}
        horizontal
        pagingEnabled
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(_, i) => String(i)}
        onMomentumScrollEnd={onScrollEnd}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item, index: i }) => (
          <Pressable onPress={() => onPressItem?.(i)} style={{ width, height }}>
            {item.kind === "photo" ? (
              <Image
                source={{ uri: item.uri }}
                style={{ width, height }}
                contentFit="cover"
                transition={200}
                cachePolicy="memory-disk"
                recyclingKey={item.uri}
              />
            ) : (
              <MediaCover media={item.media} style={{ width, height }} playSize="lg" />
            )}
          </Pressable>
        )}
      />

      {total > 1 && (
        <View pointerEvents="none" style={{ position: "absolute", bottom: dotsBottom, left: 0, right: 0 }} className="flex-row justify-center items-center">
          {dotIdx.map((i) => {
            const active = i === index;
            const edge = (i === start && start > 0) || (i === start + maxDots - 1 && start + maxDots < total);
            const size = active ? 8 : edge ? 4 : 6;
            return (
              <View
                key={i}
                style={{ width: active ? 18 : size, height: size, borderRadius: size, marginHorizontal: 3 }}
                className={active ? "bg-white" : "bg-white/55"}
              />
            );
          })}
        </View>
      )}

      {showCounter && total > 1 && (
        <View pointerEvents="none" className="absolute right-3 bg-black/55 px-2.5 py-1 rounded-full border border-white/20" style={{ bottom: dotsBottom + 18 }}>
          <Text className="text-white text-[11px] font-[Inter_700Bold]">
            {index + 1} / {total}
          </Text>
        </View>
      )}
    </View>
  );
}
