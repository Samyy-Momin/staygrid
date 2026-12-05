import { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, FlatList } from "react-native";
import { useRouter } from "expo-router";
import { Bell, X, CalendarCheck } from "lucide-react-native";
import { api } from "../../lib/authApi";
import { useThemeColors } from "../../lib/theme-colors";

/** Bottom sheet listing the signed-in user's notifications (moved out of Home). */
export function NotificationsSheet({ visible, onClose, onLoaded }: { visible: boolean; onClose: () => void; onLoaded?: (list: any[]) => void }) {
  const router = useRouter();
  const colors = useThemeColors();
  const [userNotifications, setUserNotifications] = useState<any[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(true);
  const [notificationsAuthError, setNotificationsAuthError] = useState(false);
  const setShowNotifications = (_: boolean) => onClose();

  useEffect(() => {
    if (!visible) return;
    setLoadingNotifications(true);
    setNotificationsAuthError(false);
    api.get("/api/notifications/me")
      .then((res: any) => {
        const list = Array.isArray(res.data) ? res.data : [];
        setUserNotifications(list);
        onLoaded?.(list);
      })
      .catch((err) => {
        if (err?.message?.includes("Authentication required") || err?.response?.status === 401) setNotificationsAuthError(true);
      })
      .finally(() => setLoadingNotifications(false));
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!visible) return null;
  return (
        <View className="absolute inset-0 z-50">
          <TouchableOpacity 
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            activeOpacity={1}
            onPress={() => setShowNotifications(false)}
          />
          <View className="absolute bottom-0 inset-x-0 bg-surface dark:bg-surface rounded-t-[32px] p-6 max-h-[80%] border-t border-border dark:border-border shadow-2xl">
            <View className="flex-row justify-between items-center mb-6">
              <View className="flex-row items-center">
                <View className="w-10 h-10 bg-[#0066CC]/10 rounded-full items-center justify-center mr-3">
                  <Bell size={20} color="#0066CC" />
                </View>
                <View>
                  <Text className="text-xl font-[Inter_700Bold] text-text-primary dark:text-text-primary">Notifications</Text>
                  <Text className="text-xs text-text-muted font-[Inter_500Medium]">Stay updates & active bookings</Text>
                </View>
              </View>
              <TouchableOpacity 
                onPress={() => setShowNotifications(false)}
                className="w-8 h-8 rounded-full bg-border/40 dark:bg-border/40 items-center justify-center"
              >
                <X size={16} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {loadingNotifications ? (
              <View className="space-y-3 pt-2">
                {[1, 2, 3].map((key) => (
                  <View key={key} className="bg-surface dark:bg-border/40 rounded-2xl p-4 mb-3 border border-border dark:border-border flex-row items-center">
                    <View className="w-16 h-16 rounded-xl bg-border/70 dark:bg-border/60 mr-3" />
                    <View className="flex-1">
                      <View className="w-3/4 h-4 bg-border/70 dark:bg-border/60 rounded mb-2" />
                      <View className="w-1/2 h-3 bg-border/40 dark:bg-border/40 rounded mb-2" />
                      <View className="w-1/3 h-3 bg-border/40 dark:bg-border/40 rounded" />
                    </View>
                  </View>
                ))}
              </View>
            ) : notificationsAuthError ? (
              <View className="flex-1 items-center justify-center pb-12">
                <View className="w-20 h-20 bg-surface dark:bg-border rounded-full items-center justify-center mb-4 border border-border dark:border-border">
                  <Bell size={32} color="#0066CC" />
                </View>
                <Text className="text-text-primary dark:text-text-primary font-[Inter_700Bold] text-lg mb-2">Login Required</Text>
                <Text className="text-text-muted dark:text-text-muted text-center font-[Inter_400Medium] px-6 mb-6 text-sm">
                  Please log in to view active notifications and farmhouse stay updates.
                </Text>
                <TouchableOpacity 
                  onPress={() => {
                    setShowNotifications(false);
                    router.push("/auth/login");
                  }}
                  className="bg-[#0066CC] px-8 py-3.5 rounded-full"
                >
                  <Text className="text-white font-[Inter_700Bold]">Log In / Sign Up</Text>
                </TouchableOpacity>
              </View>
            ) : userNotifications.length > 0 ? (
              <FlatList
                data={userNotifications}
                keyExtractor={(b, idx) => (b.id ? String(b.id) : String(idx))}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 20 }}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    className={`rounded-2xl p-4 mb-3 border flex-row items-start ${item.readAt ? 'bg-surface border-border' : 'bg-accent-primary/5 border-accent-primary/30'}`}
                    onPress={() => {
                      api.patch('/api/notifications/' + item.id + '/read').catch(() => {});
                      setShowNotifications(false);
                      if (item.data?.bookingId) router.push('/bookings/' + item.data.bookingId);
                    }}
                  >
                    <View className={`w-10 h-10 rounded-full items-center justify-center mr-3 ${item.readAt ? 'bg-border/50' : 'bg-accent-primary/10'}`}>
                      <Bell size={18} color={item.readAt ? colors.textMuted : '#0066CC'} />
                    </View>
                    <View className="flex-1">
                      <Text className="font-[Inter_700Bold] text-text-primary dark:text-text-primary text-sm" numberOfLines={2}>
                        {item.title}
                      </Text>
                      <Text className="text-xs text-text-muted mt-1" numberOfLines={3}>
                        {item.body}
                      </Text>
                      <Text className="text-[10px] text-text-muted mt-2">
                        {new Date(item.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}
              />
            ) : (
              <View className="flex-1 items-center justify-center pb-12">
                <View className="w-20 h-20 bg-surface dark:bg-border rounded-full items-center justify-center mb-4">
                  <CalendarCheck size={32} color="#0066CC" />
                </View>
                <Text className="text-text-primary dark:text-text-primary font-[Inter_600SemiBold] text-lg mb-2">No notifications yet</Text>
                <Text className="text-text-muted dark:text-text-muted text-center font-[Inter_400Medium] px-6">
                  Booking updates and reminders will appear here.
                </Text>
                <TouchableOpacity 
                  onPress={() => setShowNotifications(false)}
                  className="mt-6 bg-[#10B981] px-8 py-3.5 rounded-2xl"
                >
                  <Text className="text-white font-[Inter_700Bold]">Explore Farmhouses</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
  );
}
