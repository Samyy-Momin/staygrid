import { Text } from "react-native";
import { formatINR } from "../../lib/format";

export function PriceTag({
  amount,
  unit,
  size = "md",
  light = false,
}: {
  amount: number | string | null | undefined;
  unit?: string;
  size?: "sm" | "md" | "lg";
  light?: boolean;
}) {
  const sizeClass = size === "lg" ? "text-2xl" : size === "sm" ? "text-sm" : "text-lg";
  const main = light ? "text-white" : "text-text-primary";
  const sub = light ? "text-white/75" : "text-text-muted";
  return (
    <Text className={`${sizeClass} font-[Inter_800ExtraBold] ${main}`}>
      ₹{formatINR(amount)}
      {unit ? <Text className={`text-xs font-[Inter_500Medium] ${sub}`}> / {unit}</Text> : null}
    </Text>
  );
}
