import { useEffect, useState } from "react";
import { api } from "./authApi";

export type OpenDay = { date: string; day: boolean; night: boolean };
export type OpenDays = Record<string, OpenDay[]>;

/** Batch "is it free?" for listing cards (one request for up to 60 stays). */
export function useOpenDays(ids: string[], from: string | null, days = 3) {
  const [data, setData] = useState<OpenDays>({});
  const key = ids.slice(0, 60).join(",");

  useEffect(() => {
    if (!key || !from) {
      setData({});
      return;
    }
    let live = true;
    api
      .get("/api/bookings/open-days", { params: { ids: key, from, days } })
      .then((r) => live && setData(r.data || {}))
      .catch(() => live && setData({}));
    return () => {
      live = false;
    };
  }, [key, from, days]);

  return data;
}

/** "Day & night" / "Day only" / "Night only" / null (booked). */
export const openLabel = (d?: OpenDay): string | null => {
  if (!d) return null;
  if (d.day && d.night) return "Day & night free";
  if (d.day) return "Day slot free";
  if (d.night) return "Night slot free";
  return null;
};
