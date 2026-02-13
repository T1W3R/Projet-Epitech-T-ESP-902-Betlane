import { db, getApiUrl } from "./dbClient";

export type TeamMessage = {
  id: string;
  team_id: string;
  user_id: string;
  content: string;
  created_at: string;
};

export async function listTeamMessages(
  teamId: string,
  limit = 100,
): Promise<TeamMessage[]> {
  const { data, error } = await db.query<TeamMessage[]>(
    `/data/team_messages?team_id=eq.${teamId}&order=created_at.desc&limit=${limit}`,
  );
  if (error) throw new Error(error);
  return (data || []).reverse();
}

export async function sendTeamMessage(
  teamId: string,
  content: string,
  userId: string,
): Promise<TeamMessage> {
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
    return (
      parsed?.type === "audio" &&
      (typeof parsed?.url === "string" || typeof parsed?.data === "string")
    );
  } catch {
    return false;
  }
}

export function parseAudioContent(
  content: string,
): { url?: string; data?: string } | null {
  try {
    const parsed = JSON.parse(content);
    if (parsed?.type === "audio") {
      if (typeof parsed?.url === "string") return { url: parsed.url };
      if (typeof parsed?.data === "string") return { data: parsed.data };
    }
  } catch {}
  return null;
}

/** Resolves an audio URL (relative or absolute) to a full fetchable URL. */
export function resolveAudioUrl(urlOrPath: string): string {
  const base = ensureApiUrlWithPort(getApiUrl()).replace(/\/$/, "");
  if (urlOrPath.startsWith("http://") || urlOrPath.startsWith("https://")) {
    return urlOrPath;
  }
  const path = urlOrPath.startsWith("/") ? urlOrPath : `/${urlOrPath}`;
  return `${base}${path}`;
}

function ensureApiUrlWithPort(base: string): string {
  const u = base.replace(/\/$/, "");
  if (!u.match(/:\d+$/)) {
    return u + ":3001";
  }
  return u;
}

/** Content format for image: JSON string {"type":"image","url":"...","width":number,"height":number} */
export function isImageContent(content: string): boolean {
  try {
    const parsed = JSON.parse(content);
    return (
      parsed?.type === "image" &&
      typeof parsed?.url === "string" &&
      typeof parsed?.width === "number" &&
      typeof parsed?.height === "number"
    );
  } catch {
    return false;
  }
}

export function parseImageContent(
  content: string,
): { url: string; width: number; height: number } | null {
  try {
    const parsed = JSON.parse(content);
    if (
      parsed?.type === "image" &&
      typeof parsed?.url === "string" &&
      typeof parsed?.width === "number" &&
      typeof parsed?.height === "number"
    ) {
      return { url: parsed.url, width: parsed.width, height: parsed.height };
    }
  } catch {}
  return null;
}

/** Resolves an image URL (relative or absolute) to a full fetchable URL. */
export function resolveImageUrl(urlOrPath: string): string {
  return resolveAudioUrl(urlOrPath);
}

export async function uploadImage(uri: string): Promise<string> {
  const token = db.getToken();
  if (!token) throw new Error("Not authenticated");

  const ext = uri.match(/\.(jpe?g|png|gif|webp)$/i)?.[1] || "jpg";
  const mime = ext === "png" ? "image/png" : ext === "gif" ? "image/gif" : ext === "webp" ? "image/webp" : "image/jpeg";
  const formData = new FormData();
  formData.append("image", {
    uri,
    type: mime,
    name: `image.${ext}`,
  } as any);

  const baseUrl = ensureApiUrlWithPort(getApiUrl());
  const url = `${baseUrl}/upload/image`;
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  const text = await res.text();
  if (!text || text.trim().startsWith("<")) {
    throw new Error(
      res.ok
        ? "Réponse invalide du serveur"
        : `Erreur serveur (${res.status}). Vérifiez que le backend est démarré et accessible à ${url}`,
    );
  }
  let data: { url?: string; error?: string };
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`Réponse invalide: ${text.slice(0, 100)}`);
  }
  if (data.error) throw new Error(data.error);
  if (!data.url) throw new Error("URL manquante dans la réponse");
  return data.url;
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

  const baseUrl = ensureApiUrlWithPort(getApiUrl());
  const url = `${baseUrl}/upload/audio`;
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  const text = await res.text();
  if (!text || text.trim().startsWith("<")) {
    throw new Error(
      res.ok
        ? "Réponse invalide du serveur"
        : `Erreur serveur (${res.status}). Vérifiez que le backend est démarré et accessible à ${url}`,
    );
  }
  let data: { url?: string; error?: string };
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`Réponse invalide: ${text.slice(0, 100)}`);
  }
  if (data.error) throw new Error(data.error);
  if (!data.url) throw new Error("URL manquante dans la réponse");
  return data.url;
}

// Note: Real-time subscriptions are not available without Supabase.
// For real-time functionality, consider implementing WebSocket or polling.
export function subscribeTeamMessages(
  _teamId: string,
  _onInsert: (m: TeamMessage) => void,
) {
  console.warn(
    "Real-time subscriptions not available. Consider implementing polling or WebSocket.",
  );
  return () => {};
}
