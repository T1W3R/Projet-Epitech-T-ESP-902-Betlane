import { useState, useEffect, useCallback } from "react";
import { getLastTeamMessage } from "../services/chatService";
import { getLastReadAt, setLastReadAt } from "../utils/teamUnreadStorage";
import { useAuth } from "../store/auth/AuthContext";

/** Returns a map of teamId -> hasUnread, plus markAsRead(teamId) */
export function useTeamUnreadBadges(teamIds: string[]) {
  const { user } = useAuth();
  const selfId = user?.id;
  const [unreadMap, setUnreadMap] = useState<Record<string, boolean>>({});

  const refreshUnread = useCallback(async () => {
    if (!selfId || teamIds.length === 0) {
      setUnreadMap({});
      return;
    }
    const results: Record<string, boolean> = {};
    await Promise.all(
      teamIds.map(async (teamId) => {
        try {
          const lastMsg = await getLastTeamMessage(teamId);
          if (!lastMsg) {
            results[teamId] = false;
            return;
          }
          if (lastMsg.user_id === selfId) {
            results[teamId] = false;
            return;
          }
          const lastRead = await getLastReadAt(teamId);
          const msgTime = new Date(lastMsg.created_at).getTime();
          results[teamId] = lastRead === null || msgTime > lastRead;
        } catch {
          results[teamId] = false;
        }
      }),
    );
    setUnreadMap(results);
  }, [teamIds.join(","), selfId]);

  useEffect(() => {
    refreshUnread();
    const interval = setInterval(refreshUnread, 5000);
    return () => clearInterval(interval);
  }, [refreshUnread]);

  const markAsRead = useCallback(async (teamId: string) => {
    await setLastReadAt(teamId, Date.now());
    setUnreadMap((prev) => ({ ...prev, [teamId]: false }));
  }, []);

  return { unreadMap, markAsRead, refreshUnread };
}
