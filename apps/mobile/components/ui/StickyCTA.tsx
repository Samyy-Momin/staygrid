import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ReactNode } from "react";
import { tapMedium } from "../../lib/haptics";

/** Bottom action bar: summary on the left, one big green action on the right. */
export function StickyCTA({
  left,
  label,
  onPress,
  disabled,
  loading,
}: {
  left: ReactNode;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="absolute bottom-0 left-0 right-0 bg-card border-t border-border px-5 pt-3 flex-row items-center"
      style={{
        paddingBottom: Math.max(insets.bottom, 12) + 4,
        shadowColor: "#000",
        shadowOpacity: 0.12,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: -4 },
        elevation: 16,
      }}
    >
      <View className="flex-1 pr-3">{left}</View>
      <TouchableOpacity
        activeOpacity={0.85}
        disabled={disabled || loading}
        onPress={() => {
          tapMedium();
          onPress();
        }}
        className={`h-14 px-8 rounded-2xl items-center justify-center ${disabled ? "bg-border" : "bg-accent-primary"}`}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text className="text-white font-[Inter_800ExtraBold] text-base">{label}</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}
