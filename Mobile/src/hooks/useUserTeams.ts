import { useEffect, useState, useCallback } from "react";
import { listUserTeams, Team } from "../services/teamService";
import { useAuth } from "../store/auth/AuthContext";

export function useUserTeams() {
  const { user } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const res = await listUserTeams(user.id);
      setTeams(res);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { teams, loading, refresh };
}


