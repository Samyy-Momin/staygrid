import { ReactNode } from "react";
import { Modal, View, Text, Pressable, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { useThemeColors } from "../../lib/theme-colors";

export function BottomSheet({
  visible,
  onClose,
  title,
  children,
  footer,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-black/55 justify-end">
        <Pressable style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} onPress={onClose} />
        <View className="bg-surface rounded-t-[32px] max-h-[85%]" style={{ paddingBottom: insets.bottom + 12 }}>
          <View className="w-12 h-1.5 bg-border rounded-full self-center mt-3 mb-2" />
          <View className="flex-row justify-between items-center px-6 pb-3">
            <Text className="text-xl font-[Inter_800ExtraBold] text-text-primary">{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={10} className="w-9 h-9 rounded-full bg-card border border-border items-center justify-center">
              <X size={18} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          <View className="px-6">{children}</View>
          {footer ? <View className="px-6 pt-4">{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}
