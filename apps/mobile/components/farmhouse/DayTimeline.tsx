import { View, Text } from "react-native";
import { Sun, Droplets, Tent, UtensilsCrossed, Flame, Music, Moon, Gamepad2, Trees } from "lucide-react-native";
import { ComponentType } from "react";

type Step = { time: string; title: string; Icon: ComponentType<{ size?: number; color?: string }>; color: string };

/** "Your day here": a 10 AM – 9 PM story built only from what the listing has. */
export function DayTimeline({ farmhouse }: { farmhouse: any }) {
  const f = farmhouse || {};
  const steps: Step[] = [{ time: "10 AM", title: "Check in, drop bags, explore", Icon: Sun, color: "#F59E0B" }];
  if (f.hasPool) steps.push({ time: "11 AM", title: f.poolSize ? `Dive into the ${f.poolSize} ft pool` : "Dive into the private pool", Icon: Droplets, color: "#0EA5A4" });
  if (f.hasKitchen) steps.push({ time: "1 PM", title: "Home-style lunch in the kitchen", Icon: UtensilsCrossed, color: "#FF7A45" });
  if (f.hasTurf || f.hasCricket) steps.push({ time: "4 PM", title: f.hasTurf ? "Cricket & football on the turf" : "Evening cricket match", Icon: Tent, color: "#16A34A" });
  else if (f.hasCarom || f.has8BallPool || f.hasChess) steps.push({ time: "4 PM", title: "Games tournament indoors", Icon: Gamepad2, color: "#8B5CF6" });
  else if (f.hasGardenArea) steps.push({ time: "4 PM", title: "Chai on the garden lawn", Icon: Trees, color: "#16A34A" });
  if (f.hasBbq) steps.push({ time: "7 PM", title: "BBQ under the stars", Icon: Flame, color: "#EF4444" });
  if (f.hasSpeakers || f.hasMicrophone) steps.push({ time: "8 PM", title: f.hasMicrophone ? "Karaoke night" : "Music & dance", Icon: Music, color: "#8B5CF6" });
  steps.push({ time: "9 PM", title: "Head home with memories", Icon: Moon, color: "#64748B" });

  // A plain check-in/check-out story isn't exciting; skip it.
  if (steps.length < 4) return null;

  return (
    <View className="bg-card border border-border rounded-3xl p-5">
      <Text className="text-lg font-[Inter_800ExtraBold] text-text-primary">Your day here</Text>
      <Text className="text-xs font-[Inter_500Medium] text-text-muted mb-4">A 12-hour day slot, the way guests love it</Text>
      {steps.map((s, i) => (
        <View key={s.time + s.title} className="flex-row">
          <View className="items-center mr-3" style={{ width: 34 }}>
            <View style={{ backgroundColor: s.color + "22" }} className="w-8 h-8 rounded-full items-center justify-center">
              <s.Icon size={15} color={s.color} />
            </View>
            {i < steps.length - 1 && <View className="w-0.5 flex-1 bg-border my-1" style={{ minHeight: 14 }} />}
          </View>
          <View className="flex-1 pb-3 pt-1">
            <Text className="text-[11px] font-[Inter_800ExtraBold] text-text-muted">{s.time}</Text>
            <Text className="text-sm font-[Inter_700Bold] text-text-primary">{s.title}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}
