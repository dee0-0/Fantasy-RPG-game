import type { RoomInfo } from "@rpg/shared";
import { WORKER_URL } from "../config";

export class ApiError extends Error {}

export async function createRoom(prepMinutes: number): Promise<string> {
  const res = await fetch(`${WORKER_URL}/api/rooms`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prepMinutes }),
  }).catch(() => {
    throw new ApiError("Server nicht erreichbar.");
  });
  if (res.status === 429) {
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    throw new ApiError(data.message ?? "Zu viele neue Räume. Bitte warte etwas.");
  }
  if (!res.ok) throw new ApiError("Raum konnte nicht erstellt werden.");
  const data = (await res.json()) as { code?: string };
  if (!data.code) throw new ApiError("Unerwartete Antwort vom Server.");
  return data.code;
}

/** null = Raum gibt es nicht */
export async function fetchRoomInfo(code: string): Promise<RoomInfo | null> {
  const res = await fetch(`${WORKER_URL}/api/rooms/${encodeURIComponent(code)}`).catch(() => {
    throw new ApiError("Server nicht erreichbar.");
  });
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new ApiError("Raum konnte nicht geladen werden.");
  return (await res.json()) as RoomInfo;
}
