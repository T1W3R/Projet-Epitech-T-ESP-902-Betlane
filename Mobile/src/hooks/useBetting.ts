import * as React from "react";
import { listMarkets, listSelections, BettingMarket, BettingSelection } from "../services/bettingService";

export function useBetting(raceId: string) {
  const [markets, setMarkets] = React.useState<BettingMarket[]>([]);
  const [selectionsByMarket, setSelectionsByMarket] = React.useState<Record<string, BettingSelection[]>>({});
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const m = await listMarkets(raceId);
      setMarkets(m);
      const entries = await Promise.all(
        m.map(async (market) => {
          const s = await listSelections(market.id);
          return [market.id, s] as const;
        })
      );
      const map: Record<string, BettingSelection[]> = {};
      for (const [mid, sels] of entries) map[mid] = sels;
      setSelectionsByMarket(map);
    } catch (e: any) {
      setError(e?.message || "Erreur");
    } finally {
      setLoading(false);
    }
  }, [raceId]);

  React.useEffect(() => {
    refresh();
  }, [refresh]);

  return { markets, selectionsByMarket, loading, error, refresh };
}


