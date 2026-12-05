import { Modal, View, Text, ScrollView, TouchableOpacity, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X, BedDouble, Snowflake, Home } from "lucide-react-native";
import { Amenity, AMENITY_GROUPS } from "./amenities";
import { useThemeColors } from "../../lib/theme-colors";

export function AmenitiesSheet({
  visible,
  onClose,
  amenities,
  farmhouse,
}: {
  visible: boolean;
  onClose: () => void;
  amenities: Amenity[];
  farmhouse: any;
}) {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const rooms: [string, number][] = [
    ["Bedrooms", farmhouse?.roomCount],
    ["AC rooms", farmhouse?.acRoomCount],
    ["Non-AC rooms", farmhouse?.nonAcRoomCount],
    ["Halls", farmhouse?.hallCount],
    ["Double beds", farmhouse?.doubleBedCount],
    ["Single beds", farmhouse?.singleBedCount],
    ["Extra mattresses", farmhouse?.extraMattressCount],
    ["Sofas", farmhouse?.sofaCount],
    ["Balconies", farmhouse?.balconyCount],
    ["Terraces", farmhouse?.terraceCount],
  ].filter(([, n]) => Number(n) > 0) as [string, number][];

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View className="flex-1 bg-black/55 justify-end">
        <Pressable style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} onPress={onClose} />
        <View className="bg-surface rounded-t-[32px] max-h-[88%]" style={{ paddingBottom: insets.bottom + 12 }}>
          <View className="w-12 h-1.5 bg-border rounded-full self-center mt-3 mb-2" />
          <View className="flex-row justify-between items-center px-6 pb-3">
            <Text className="text-xl font-[Inter_800ExtraBold] text-text-primary">Everything at this stay</Text>
            <TouchableOpacity onPress={onClose} hitSlop={10} className="w-9 h-9 rounded-full bg-card border border-border items-center justify-center">
              <X size={18} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
            {rooms.length > 0 && (
              <View className="mb-5">
                <Text className="text-xs uppercase tracking-widest font-[Inter_800ExtraBold] text-text-muted mb-3">Rooms & beds</Text>
                <View className="flex-row flex-wrap -mx-1">
                  {rooms.map(([label, n]) => (
                    <View key={label} className="w-1/3 px-1 mb-2">
                      <View className="bg-card border border-border rounded-2xl py-3 items-center">
                        {label.includes("AC") && !label.includes("Non") ? (
                          <Snowflake size={16} color={colors.accentBlue} />
                        ) : label.includes("bed") || label.includes("Bed") || label.includes("mattress") ? (
                          <BedDouble size={16} color={colors.accentBlue} />
                        ) : (
                          <Home size={16} color={colors.accentBlue} />
                        )}
                        <Text className="text-lg font-[Inter_800ExtraBold] text-text-primary mt-1">{n}</Text>
                        <Text className="text-[10px] font-[Inter_600SemiBold] text-text-muted text-center">{label}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {AMENITY_GROUPS.map((group) => {
              const items = amenities.filter((a) => a.group === group);
              if (!items.length) return null;
              return (
                <View key={group} className="mb-5">
                  <Text className="text-xs uppercase tracking-widest font-[Inter_800ExtraBold] text-text-muted mb-2">{group}</Text>
                  {items.map((a) => (
                    <View key={a.key} className="flex-row items-center py-2.5 border-b border-border">
                      <View style={{ backgroundColor: a.color + "1F" }} className="w-9 h-9 rounded-xl items-center justify-center mr-3">
                        <a.Icon size={18} color={a.color} />
                      </View>
                      <Text className="flex-1 text-sm font-[Inter_600SemiBold] text-text-primary">{a.label}</Text>
                      {a.detail ? <Text className="text-xs font-[Inter_500Medium] text-text-muted">{a.detail}</Text> : null}
                    </View>
                  ))}
                </View>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
