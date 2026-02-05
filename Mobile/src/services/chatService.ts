import { db } from "./dbClient";

export type TeamMessage = {
  id: string;
  team_id: string;
  user_id: string;
  content: string;
  created_at: string;
};

export async function listTeamMessages(teamId: string, limit = 100): Promise<TeamMessage[]> {
  const { data, error } = await db.query<TeamMessage[]>(
    `/data/team_messages?team_id=eq.${teamId}&order=created_at.desc&limit=${limit}`
  );
  if (error) throw new Error(error);
  return (data || []).reverse();
}

export async function sendTeamMessage(teamId: string, content: string, userId: string): Promise<TeamMessage> {
  const { data, error } = await db.from("team_messages").insert({
    team_id: teamId,
    content,
    user_id: userId,
  });
  if (error) throw new Error(error);
  return data as unknown as TeamMessage;
}

// Note: Real-time subscriptions are not available without Supabase.
// For real-time functionality, consider implementing WebSocket or polling.
export function subscribeTeamMessages(_teamId: string, _onInsert: (m: TeamMessage) => void) {
  console.warn("Real-time subscriptions not available. Consider implementing polling or WebSocket.");
  return () => {};
}
