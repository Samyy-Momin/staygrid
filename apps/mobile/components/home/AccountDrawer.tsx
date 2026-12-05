import { View, Text, TouchableOpacity, Modal, Appearance } from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { X, CalendarCheck, ChevronRight, Heart, ShieldCheck, Moon, Sun, LogOut } from "lucide-react-native";
import { authApi } from "../../lib/authApi";
import { useThemeColors } from "../../lib/theme-colors";
import { unregisterPushNotificationsAsync } from "../../lib/notifications";

/** Slide-out account menu (moved out of Home unchanged). */
export function AccountDrawer({ visible, onClose, userProfile, firstName }: { visible: boolean; onClose: () => void; userProfile: any; firstName: string }) {
  const router = useRouter();
  const colors = useThemeColors();
  const showSidebar = visible;
  const setShowSidebar = (_: boolean) => onClose();
  return (
      <Modal
        visible={showSidebar}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowSidebar(false)}
      >
        <View className="flex-1 flex-row bg-black/60 backdrop-blur-md">
          {/* Drawer Panel */}
          <View className="w-[82%] h-full bg-surface dark:bg-surface p-6 shadow-2xl justify-between border-r border-border dark:border-border">
            <View>
              {/* Top Close Button */}
              <View className="flex-row justify-between items-center mb-6 pt-4">
                <Text className="text-xl font-[Inter_800ExtraBold] text-text-primary dark:text-text-primary">
                  Account Menu
                </Text>
                <TouchableOpacity 
                  onPress={() => setShowSidebar(false)}
                  className="p-2 rounded-full bg-border/40 dark:bg-border/40"
                >
                  <X size={18} color={colors.textPrimary} />
                </TouchableOpacity>
              </View>

              {/* User Profile Card */}
              <View className="flex-row items-center bg-surface dark:bg-border/40 p-4 rounded-2xl mb-6 border border-border dark:border-border">
                <View className="w-14 h-14 bg-[#0066CC] rounded-full items-center justify-center mr-3.5 shadow-md">
                  <Text className="text-white font-[Inter_800ExtraBold] text-xl">
                    {(userProfile?.name || firstName || "G").charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="text-base font-[Inter_700Bold] text-text-primary dark:text-text-primary" numberOfLines={1}>
                    {userProfile?.name || firstName || "StayGrid Guest"}
                  </Text>
                  <Text className="text-xs text-text-muted font-[Inter_400Regular]" numberOfLines={1}>
                    {userProfile?.phone || userProfile?.email || "Signed In User"}
                  </Text>
                </View>
              </View>

              {/* Sidebar Action List */}
              <View className="space-y-2">
                <TouchableOpacity 
                  onPress={() => { setShowSidebar(false); router.push("/(tabs)/bookings"); }}
                  className="flex-row items-center p-3.5 rounded-xl bg-surface dark:bg-surface border border-border/60 mb-2"
                >
                  <CalendarCheck size={20} color="#0066CC" style={{ marginRight: 12 }} />
                  <Text className="font-[Inter_600SemiBold] text-text-primary dark:text-text-primary text-sm flex-1">My Bookings</Text>
                  <ChevronRight size={16} color={colors.textMuted} />
                </TouchableOpacity>

                <TouchableOpacity 
                  onPress={() => { setShowSidebar(false); router.push("/(tabs)/favorites"); }}
                  className="flex-row items-center p-3.5 rounded-xl bg-surface dark:bg-surface border border-border/60 mb-2"
                >
                  <Heart size={20} color="#f43f5e" style={{ marginRight: 12 }} />
                  <Text className="font-[Inter_600SemiBold] text-text-primary dark:text-text-primary text-sm flex-1">Saved Wishlist</Text>
                  <ChevronRight size={16} color={colors.textMuted} />
                </TouchableOpacity>

                <TouchableOpacity 
                  onPress={() => { setShowSidebar(false); router.push("/auth/terms"); }}
                  className="flex-row items-center p-3.5 rounded-xl bg-surface dark:bg-surface border border-border/60 mb-2"
                >
                  <ShieldCheck size={20} color="#10B981" style={{ marginRight: 12 }} />
                  <Text className="font-[Inter_600SemiBold] text-text-primary dark:text-text-primary text-sm flex-1">Terms & Privacy Policy</Text>
                  <ChevronRight size={16} color={colors.textMuted} />
                </TouchableOpacity>

                {/* Dark Mode Switch Row */}
                <TouchableOpacity 
                  onPress={() => {
                    const nextScheme = colors.isDark ? 'light' : 'dark';
                    Appearance.setColorScheme(nextScheme);
                  }}
                  className="flex-row items-center justify-between p-3.5 rounded-xl bg-surface dark:bg-surface border border-border/60 mt-4"
                >
                  <View className="flex-row items-center">
                    {colors.isDark ? <Moon size={20} color="#F59E0B" style={{ marginRight: 12 }} /> : <Sun size={20} color="#F59E0B" style={{ marginRight: 12 }} />}
                    <Text className="font-[Inter_600SemiBold] text-text-primary dark:text-text-primary text-sm">Appearance</Text>
                  </View>
                  <Text className="text-xs font-[Inter_700Bold] text-[#0066CC] uppercase">{colors.isDark ? "Dark Mode" : "Light Mode"}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Logout Button */}
            <TouchableOpacity 
              onPress={async () => {
                setShowSidebar(false);
                try {
                  await unregisterPushNotificationsAsync();
                  await authApi.signOut();
                  await AsyncStorage.removeItem("user");
                  router.replace("/auth/login");
                } catch (e) {
                  router.replace("/auth/login");
                }
              }}
              className="flex-row items-center justify-center p-4 rounded-2xl bg-danger/10 border border-danger/30 mb-4"
            >
              <LogOut size={20} color="#EF4444" style={{ marginRight: 8 }} />
              <Text className="font-[Inter_700Bold] text-danger text-base">Log Out</Text>
            </TouchableOpacity>
          </View>

          {/* Right Backdrop Touch to Close */}
          <TouchableOpacity className="flex-1" onPress={() => setShowSidebar(false)} />
        </View>
      </Modal>
  );
}
