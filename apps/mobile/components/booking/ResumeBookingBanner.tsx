import { useCallback, useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import { ChevronRight, X } from "lucide-react-native";
import { BookingDraft, clearDraft, loadDraft } from "../../lib/bookingDraft";
import { getFullImageUrl } from "../../lib/config";
import { formatShortDate } from "../../lib/format";

/** "Your Sat 6 Dec at Green Valley is still waiting" — one tap back into the flow. */
export function ResumeBookingBanner() {
  const router = useRouter();
  const [draft, setDraft] = useState<BookingDraft | null>(null);

  useFocusEffect(
    useCallback(() => {
      loadDraft().then(setDraft);
    }, [])
  );

  if (!draft?.start) return null;
  const when = draft.type === "CUSTOM" && draft.end ? `${formatShortDate(draft.start)} – ${formatShortDate(draft.end)}` : formatShortDate(draft.start);

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={() => router.push({ pathname: "/book/[id]", params: { id: draft.farmhouseId } })}
      className="mx-4 my-3 flex-row items-center bg-card border border-accent-primary/40 rounded-3xl p-3"
    >
      <Image source={{ uri: getFullImageUrl(draft.photo) }} style={{ width: 52, height: 52, borderRadius: 16 }} contentFit="cover" />
      <View className="flex-1 mx-3">
        <Text className="text-[11px] font-[Inter_800ExtraBold] text-accent-primary uppercase tracking-wider">Finish your booking</Text>
        <Text className="text-sm font-[Inter_800ExtraBold] text-text-primary" numberOfLines={1}>{draft.title}</Text>
        <Text className="text-xs font-[Inter_500Medium] text-text-muted" numberOfLines={1}>{when} is still open for you</Text>
      </View>
      <View className="w-9 h-9 rounded-full bg-accent-primary items-center justify-center">
        <ChevronRight size={18} color="#FFFFFF" />
      </View>
      <TouchableOpacity
        hitSlop={10}
        onPress={() => {
          clearDraft();
          setDraft(null);
        }}
        className="absolute -top-2 -right-1 w-6 h-6 rounded-full bg-border items-center justify-center"
      >
        <X size={12} color="#64748B" />
      </TouchableOpacity>
    </TouchableOpacity>
  );
}
