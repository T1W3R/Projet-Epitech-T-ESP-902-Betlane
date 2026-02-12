import { db, getApiUrl } from "./dbClient";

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

/** Content format for audio: JSON string {"type":"audio","url":"..."} or {"type":"audio","data":"base64..."} */
export function isAudioContent(content: string): boolean {
  try {
    const parsed = JSON.parse(content);
    return parsed?.type === "audio" && (typeof parsed?.url === "string" || typeof parsed?.data === "string");
  } catch {
    return false;
  }
}

export function parseAudioContent(content: string): { url?: string; data?: string } | null {
  try {
    const parsed = JSON.parse(content);
    if (parsed?.type === "audio") {
      if (typeof parsed?.url === "string") return { url: parsed.url };
      if (typeof parsed?.data === "string") return { data: parsed.data };
    }
  } catch {}
  return null;
}

export async function uploadAudio(uri: string): Promise<string> {
  const token = db.getToken();
  if (!token) throw new Error("Not authenticated");

  const formData = new FormData();
  formData.append("audio", {
    uri,
    type: "audio/m4a",
    name: "recording.m4a",
  } as any);

  const res = await fetch(`${getApiUrl()}/upload/audio`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.url;
}

// Note: Real-time subscriptions are not available without Supabase.
// For real-time functionality, consider implementing WebSocket or polling.
export function subscribeTeamMessages(_teamId: string, _onInsert: (m: TeamMessage) => void) {
  console.warn("Real-time subscriptions not available. Consider implementing polling or WebSocket.");
  return () => {};
}
