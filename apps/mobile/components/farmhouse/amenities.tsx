import {
  Droplets, Droplet, Trees, Sparkles, Target, Wifi, Tv, Coffee, Flame, Speaker, Mic, Grid, Circle,
  Accessibility, Tent, PartyPopper, Refrigerator, Baby, Home, Dog, Heart,
} from "lucide-react-native";
import { ComponentType } from "react";

export type Amenity = {
  key: string;
  label: string;
  detail?: string;
  group: "Outdoor" | "Kitchen" | "Entertainment" | "Games" | "Good to know" | "Extras";
  Icon: ComponentType<{ size?: number; color?: string }>;
  color: string;
};

/** Every amenity the listing actually has, most exciting first. */
export function buildAmenities(f: any): Amenity[] {
  if (!f) return [];
  const list: (Amenity | false)[] = [
    f.hasPool && {
      key: "pool", label: "Private pool", group: "Outdoor", Icon: Droplets, color: "#0EA5A4",
      detail: f.poolSize ? `${f.poolSize} ft` : undefined,
    },
    !!f.babyPoolSize && { key: "babypool", label: "Kids pool", detail: `${f.babyPoolSize} ft`, group: "Outdoor", Icon: Baby, color: "#0EA5A4" },
    f.hasTurf && { key: "turf", label: "Turf ground", group: "Outdoor", Icon: Tent, color: "#16A34A" },
    f.hasRainDance && { key: "rain", label: "Rain dance", group: "Outdoor", Icon: Droplet, color: "#0066CC" },
    f.hasBbq && { key: "bbq", label: "BBQ setup", group: "Kitchen", Icon: Flame, color: "#FF7A45" },
    f.hasSpeakers && { key: "speakers", label: "Sound system", group: "Entertainment", Icon: Speaker, color: "#8B5CF6" },
    f.hasCelebrationArea && { key: "celebrate", label: "Party area", group: "Outdoor", Icon: PartyPopper, color: "#F43F5E" },
    f.hasGardenArea && { key: "garden", label: "Garden lawn", group: "Outdoor", Icon: Trees, color: "#16A34A" },
    f.hasGazebo && { key: "gazebo", label: "Gazebo", group: "Outdoor", Icon: Home, color: "#16A34A" },
    f.hasPlayArea && { key: "play", label: "Kids play area", group: "Outdoor", Icon: Sparkles, color: "#F59E0B" },
    f.hasMicrophone && { key: "mic", label: "Karaoke mic", group: "Entertainment", Icon: Mic, color: "#8B5CF6" },
    f.hasTv && { key: "tv", label: "Smart TV", group: "Entertainment", Icon: Tv, color: "#8B5CF6" },
    f.hasWifi && { key: "wifi", label: "Wi-Fi", group: "Entertainment", Icon: Wifi, color: "#0066CC" },
    f.hasCricket && { key: "cricket", label: "Cricket kit", group: "Games", Icon: Target, color: "#16A34A" },
    f.hasBadminton && { key: "badminton", label: "Badminton", group: "Games", Icon: Target, color: "#16A34A" },
    f.has8BallPool && { key: "8ball", label: "Pool table", group: "Games", Icon: Circle, color: "#1E293B" },
    f.hasCarom && { key: "carom", label: "Carom", group: "Games", Icon: Target, color: "#F59E0B" },
    f.hasChess && { key: "chess", label: "Chess", group: "Games", Icon: Grid, color: "#64748B" },
    f.hasKitchen && { key: "kitchen", label: "Kitchen", group: "Kitchen", Icon: Coffee, color: "#FF7A45" },
    f.hasGas && { key: "gas", label: "Gas stove", detail: f.gasCharge ? `₹${f.gasCharge} extra` : undefined, group: "Kitchen", Icon: Flame, color: "#FF7A45" },
    f.hasFridge && { key: "fridge", label: "Fridge", group: "Kitchen", Icon: Refrigerator, color: "#0066CC" },
    f.hasRoWater && { key: "ro", label: "RO water", group: "Kitchen", Icon: Droplet, color: "#0066CC" },
    f.isCoupleFriendly && { key: "couple", label: "Couple friendly", group: "Good to know", Icon: Heart, color: "#F43F5E" },
    f.isPetFriendly && { key: "pet", label: "Pet friendly", group: "Good to know", Icon: Dog, color: "#F59E0B" },
    f.isWheelchairAccessible && { key: "wheel", label: "Wheelchair access", group: "Good to know", Icon: Accessibility, color: "#16A34A" },
  ];
  const custom: Amenity[] = (f.customAmenities || []).filter(Boolean).map((label: string, i: number) => ({
    key: `custom-${i}`, label, group: "Extras" as const, Icon: Sparkles, color: "#10B981",
  }));
  return [...(list.filter(Boolean) as Amenity[]), ...custom];
}

export const AMENITY_GROUPS: Amenity["group"][] = ["Outdoor", "Entertainment", "Games", "Kitchen", "Good to know", "Extras"];
