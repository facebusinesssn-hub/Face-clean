import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { preview, sampleOrders } from "./preview";
import { getOrdersByRequestIds } from "./clean.functions";

const topic = "faceclean-saved";
export const poll = preview ? false : 20000;
export function notifySave() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(topic);
  channel.postMessage("refresh");
  channel.close();
}
export function useLiveSite() {
  const cache = useQueryClient();
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(topic);
    channel.onmessage = () => {
      for (const key of ["site", "tracking"]) void cache.invalidateQueries({ queryKey: [key] });
    };
    return () => channel.close();
  }, [cache]);
}
export function useTracking(ids: string[]) {
  return useQuery({
    queryKey: ["tracking", ids],
    enabled: !!ids.length,
    refetchInterval: poll,
    refetchOnWindowFocus: "always",
    retry: 1,
    queryFn: () => (preview ? sampleOrders({ data: ids }) : getOrdersByRequestIds({ data: ids })),
  });
}
