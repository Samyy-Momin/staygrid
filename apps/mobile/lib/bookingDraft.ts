import AsyncStorage from "@react-native-async-storage/async-storage";
import { StayType } from "./bookingApi";
import { toDateStr } from "./format";

const KEY = "staygrid.bookingDraft.v1";
const MAX_AGE_MS = 7 * 24 * 3_600_000;

export type BookingDraft = {
  farmhouseId: string;
  title: string;
  photo?: string | null;
  city?: string | null;
  type: StayType;
  start: string | null;
  end: string | null;
  slot: string | null;
  adults: number;
  children: number;
  step: number;
  updatedAt: number;
};

export async function saveDraft(d: Omit<BookingDraft, "updatedAt">) {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify({ ...d, updatedAt: Date.now() }));
  } catch {}
}

/** The saved draft, or null if it's stale or its date has passed. */
export async function loadDraft(farmhouseId?: string): Promise<BookingDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const d: BookingDraft = JSON.parse(raw);
    if (Date.now() - d.updatedAt > MAX_AGE_MS) return null;
    if (d.start && d.start < toDateStr(new Date())) return null;
    if (farmhouseId && d.farmhouseId !== farmhouseId) return null;
    return d;
  } catch {
    return null;
  }
}

export async function clearDraft() {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {}
}
