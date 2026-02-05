import { supabase } from "./supabaseClient";

export type TeamMessage = {
  id: string;
  team_id: string;
  user_id: string;
  content: string;
  created_at: string;
};

export async function listTeamMessages(teamId: string, limit = 100): Promise<TeamMessage[]> {
  const { data, error } = await supabase
    .from("team_messages")
    .select("*")
    .eq("team_id", teamId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data || []).reverse() as TeamMessage[];
}

export async function sendTeamMessage(teamId: string, content: string, userId: string): Promise<TeamMessage> {
  const { data, error } = await supabase
    .from("team_messages")
    .insert({ team_id: teamId, content, user_id: userId })
    .select("*")
    .single();
  if (error) throw error;
  return data as TeamMessage;
}

export function subscribeTeamMessages(teamId: string, onInsert: (m: TeamMessage) => void) {
  const channel = supabase
  .channel(`team-messages:${teamId}`)
  .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'team_messages', filter: `team_id=eq.${teamId}` }, (payload) => {
      const row = payload.new as TeamMessage;
      if (row.team_id === teamId) onInsert(row);
    })
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}
