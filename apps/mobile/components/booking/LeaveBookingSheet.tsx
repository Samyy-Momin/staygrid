import { Modal, View, Text, TouchableOpacity, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { CalendarHeart } from "lucide-react-native";

/**
 * Shown when the guest tries to leave mid-booking. It never traps them:
 * "Save & leave" always works, and the draft is restored next time.
 */
export function LeaveBookingSheet({
  visible,
  title,
  photo,
  dateLabel,
  heldFor,
  onStay,
  onLeave,
  onDiscard,
}: {
  visible: boolean;
  title: string;
  photo?: string | null;
  dateLabel?: string | null;
  /** "12:34" when a real slot hold is running. */
  heldFor?: string | null;
  onStay: () => void;
  onLeave: () => void;
  onDiscard: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onStay}>
      <View className="flex-1 bg-black/55 justify-end">
        <Pressable style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} onPress={onStay} />
        <View className="bg-surface rounded-t-[32px] px-6 pt-3" style={{ paddingBottom: insets.bottom + 16 }}>
          <View className="w-12 h-1.5 bg-border rounded-full self-center mb-5" />
          <View className="flex-row items-center mb-4">
            {photo ? (
              <Image source={{ uri: photo }} style={{ width: 64, height: 64, borderRadius: 18 }} contentFit="cover" />
            ) : (
              <View className="w-16 h-16 rounded-2xl bg-accent-blue/15 items-center justify-center">
                <CalendarHeart size={26} color="#0066CC" />
              </View>
            )}
            <View className="flex-1 ml-4">
              <Text className="text-xl font-[Inter_800ExtraBold] text-text-primary">
                {dateLabel ? `Keep ${dateLabel}?` : "Leave this booking?"}
              </Text>
              <Text className="text-xs font-[Inter_500Medium] text-text-muted mt-0.5" numberOfLines={1}>{title}</Text>
            </View>
          </View>
          <Text className="text-sm font-[Inter_500Medium] text-text-muted mb-5">
            {heldFor
              ? `Your slot is held for you for ${heldFor} more. After that it opens up for other guests.`
              : "We'll save your choices, so you can pick up right where you left off."}
          </Text>
          <TouchableOpacity onPress={onStay} activeOpacity={0.85} className="h-14 rounded-2xl bg-accent-primary items-center justify-center mb-3">
            <Text className="text-white text-base font-[Inter_800ExtraBold]">Continue booking</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onLeave} activeOpacity={0.85} className="h-14 rounded-2xl border border-border bg-card items-center justify-center">
            <Text className="text-text-primary text-base font-[Inter_700Bold]">Save & leave</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onDiscard} className="py-3 items-center">
            <Text className="text-text-muted text-xs font-[Inter_600SemiBold]">Discard and leave</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
