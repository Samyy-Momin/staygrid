import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, View, useWindowDimensions, AccessibilityInfo } from "react-native";

const COLORS = ["#10B981", "#F59E0B", "#F43F5E", "#0066CC", "#FF7A45", "#0EA5A4", "#8B5CF6"];

/** One-shot celebration burst. Skipped when the OS asks for reduced motion. */
export function Confetti({ count = 46 }: { count?: number }) {
  const { width, height } = useWindowDimensions();
  const [reduce, setReduce] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;

  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: Math.random() * width,
        drift: (Math.random() - 0.5) * 140,
        size: 6 + Math.random() * 8,
        delay: Math.random() * 0.35,
        spin: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540),
        color: COLORS[i % COLORS.length],
        round: Math.random() > 0.6,
      })),
    [count, width]
  );

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((r) => {
      setReduce(r);
      if (!r) {
        Animated.timing(progress, { toValue: 1, duration: 2600, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
      }
    });
  }, [progress]);

  if (reduce) return null;

  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
      {pieces.map((p, i) => {
        const t = progress.interpolate({ inputRange: [p.delay, 1], outputRange: [0, 1], extrapolate: "clamp" });
        return (
          <Animated.View
            key={i}
            style={{
              position: "absolute",
              left: p.x,
              top: -20,
              width: p.size,
              height: p.round ? p.size : p.size * 0.45,
              borderRadius: p.round ? p.size : 2,
              backgroundColor: p.color,
              opacity: t.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, height * 0.9] }) },
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
                { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${p.spin}deg`] }) },
              ],
            }}
          />
        );
      })}
    </View>
  );
}
