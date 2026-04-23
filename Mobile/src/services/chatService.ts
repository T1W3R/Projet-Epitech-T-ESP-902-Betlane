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

export async function updateTeamMessage(
  messageId: string,
  content: string,
): Promise<TeamMessage> {
  const { data, error } = await db
    .from("team_messages")
    .eq("id", messageId)
    .update({ content });
  if (error) throw new Error(error);
  return data as unknown as TeamMessage;
}

export async function deleteTeamMessage(messageId: string): Promise<void> {
  const { error } = await db
    .from("team_messages")
    .eq("id", messageId)
    .delete();
  if (error) throw new Error(error);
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
): { url?: string; data?: string; durationMs?: number } | null {
  try {
    const parsed = JSON.parse(content);
    if (parsed?.type === "audio") {
      const durationMs =
        typeof parsed?.durationMs === "number" && parsed.durationMs >= 0
          ? parsed.durationMs
          : undefined;
      if (typeof parsed?.url === "string") {
        return { url: parsed.url, durationMs };
      }
      if (typeof parsed?.data === "string") {
        return { data: parsed.data, durationMs };
      }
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

/** Message spécial : podium des 3 meilleurs parieurs après une course. */
export type PodiumEntry = {
  userId: string;
  name: string;
  avatar_url?: string | null;
  points: number;
  race_points?: number;
  rank: number;
};

export type PodiumContent = {
  raceId?: string;
  raceName?: string;
  stage?: string;
  teamId?: string;
  results: PodiumEntry[];
};

export function isPodiumContent(content: string): boolean {
  try {
    const parsed = JSON.parse(content);
    return (
      parsed?.type === "podium" &&
      Array.isArray(parsed?.results)
    );
  } catch {
    return false;
  }
}

export function parsePodiumContent(content: string): PodiumContent | null {
  try {
    const parsed = JSON.parse(content);
    if (parsed?.type !== "podium" || !Array.isArray(parsed.results)) return null;
    const results: PodiumEntry[] = parsed.results
      .filter((r: any) => r && typeof r.userId === "string")
      .map((r: any, idx: number) => ({
        userId: String(r.userId),
        name: typeof r.name === "string" && r.name ? r.name : "Inconnu",
        avatar_url: r.avatar_url ?? null,
        points: Number.isFinite(r.points) ? Number(r.points) : 0,
        race_points: Number.isFinite(r.race_points)
          ? Number(r.race_points)
          : undefined,
        rank: Number.isFinite(r.rank) ? Number(r.rank) : idx + 1,
      }));
    return {
      raceId: typeof parsed.raceId === "string" ? parsed.raceId : undefined,
      raceName: typeof parsed.raceName === "string" ? parsed.raceName : undefined,
      stage: typeof parsed.stage === "string" ? parsed.stage : undefined,
      teamId: typeof parsed.teamId === "string" ? parsed.teamId : undefined,
      results,
    };
  } catch {
    return null;
  }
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

const POLL_INTERVAL_MS = 3000;

/** Polling-based real-time subscription for new messages */
export function subscribeTeamMessages(
  teamId: string,
  onInsert: (m: TeamMessage) => void,
) {
  const emittedIds = new Set<string>();
  let mounted = true;

  const poll = async () => {
    if (!mounted) return;
    try {
      const rows = await listTeamMessages(teamId);
      for (const r of rows) {
        if (!mounted) return;
        if (emittedIds.has(r.id)) continue;
        emittedIds.add(r.id);
        onInsert(r);
      }
    } catch {
      // Ignore poll errors (network, etc.)
    }
  };

  poll();
  const interval = setInterval(poll, POLL_INTERVAL_MS);

  return () => {
    mounted = false;
    clearInterval(interval);
  };
}

/** Returns the latest message for a team (for unread badge) */
export async function getLastTeamMessage(
  teamId: string,
): Promise<TeamMessage | null> {
  const rows = await listTeamMessages(teamId, 1);
  return rows.length > 0 ? rows[rows.length - 1] : null;
}

export type ChatProfile = {
  name: string;
  avatar_url?: string;
};

/** Fetch display names and avatars for user IDs (for chat) */
export async function getProfilesByIds(
  ids: string[],
): Promise<Record<string, ChatProfile>> {
  const unique = [...new Set(ids)].filter(Boolean);
  if (unique.length === 0) return {};
  const idsParam = unique.join(",");
  const { data, error } = await db.query<
    Array<{
      id: string;
      display_name?: string;
      email?: string;
      avatar_url?: string;
    }>
  >(`/data/profiles?id=in.(${idsParam})`);
  if (error) return {};
  const map: Record<string, ChatProfile> = {};
  for (const p of data || []) {
    map[p.id] = {
      name: p.display_name || p.email?.split("@")[0] || "Utilisateur",
      avatar_url: p.avatar_url || undefined,
    };
  }
  return map;
}
