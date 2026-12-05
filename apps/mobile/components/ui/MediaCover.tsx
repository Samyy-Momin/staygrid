import { View, Text, StyleProp, ViewStyle } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Play, Film } from "lucide-react-native";
import { getMediaCover, isVideoUrl } from "../../lib/media";

/**
 * Always-visible cover for an explore item (reel or photo). Falls back to a
 * branded gradient with the farmhouse name instead of a black box.
 */
export function MediaCover({
  media,
  fallbackPhoto,
  style,
  showPlay = true,
  playSize = "sm",
}: {
  media: any;
  fallbackPhoto?: string | null;
  style?: StyleProp<ViewStyle>;
  showPlay?: boolean;
  playSize?: "sm" | "lg";
}) {
  const uri = getMediaCover(media, fallbackPhoto);
  const isVideo = media?.type === "REEL" || isVideoUrl(media?.mediaUrl);
  const ring = playSize === "lg" ? 64 : 34;

  return (
    <View style={[{ overflow: "hidden", backgroundColor: "#0F172A" }, style]}>
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: "100%", height: "100%" }}
          contentFit="cover"
          transition={250}
          cachePolicy="memory-disk"
        />
      ) : (
        <LinearGradient
          colors={["#0EA5A4", "#0066CC", "#FF7A45"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 12 }}
        >
          <Film size={26} color="#FFFFFF" />
          <Text className="text-white font-[Inter_800ExtraBold] text-xs text-center mt-2" numberOfLines={2}>
            {media?.farmhouse?.title || "StayGrid Tour"}
          </Text>
        </LinearGradient>
      )}

      {isVideo && showPlay && (
        <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
          <View
            style={{ width: ring, height: ring, borderRadius: ring / 2 }}
            className="bg-black/45 border-2 border-white/80 items-center justify-center"
          >
            <Play size={ring * 0.4} color="#FFFFFF" fill="#FFFFFF" style={{ marginLeft: ring * 0.06 }} />
          </View>
        </View>
      )}
    </View>
  );
}
