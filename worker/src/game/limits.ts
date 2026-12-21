import type { RoomState } from "./state";

/**
 * Limits und Aufräumen – als reine Funktionen, damit man sie testen kann.
 */

/** Räume ohne Aktivität werden nach 7 Tagen gelöscht. */
export const ROOM_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Neue Räume: höchstens 10 pro Stunde und IP, 100 pro Tag insgesamt (Kostenbremse). */
export const ROOM_CREATE_LIMITS = {
  perIp: { limit: 10, windowMs: 60 * 60 * 1000 },
  global: { limit: 100, windowMs: 24 * 60 * 60 * 1000 },
} as const;

/** WebSocket-Nachrichten pro Verbindung: höchstens 30 in 10 Sekunden. */
export const SOCKET_MESSAGE_LIMIT = { limit: 30, windowMs: 10_000 } as const;

/* ------------------------- Zähler mit Zeitfenster ------------------------- */

export interface Bucket {
  windowStart: number;
  count: number;
}

/**
 * "Fixed Window"-Zähler: In jedem Zeitfenster sind `limit` Aktionen erlaubt.
 * Gibt zurück, ob die Aktion erlaubt ist, und den neuen Zählerstand.
 */
export function takeToken(bucket: Bucket | null, now: number, limit: number, windowMs: number) {
  const fresh = !bucket || now - bucket.windowStart >= windowMs;
  const current: Bucket = fresh ? { windowStart: now, count: 0 } : { ...bucket };
  if (current.count >= limit) {
    return { allowed: false, bucket: current, retryAfterMs: current.windowStart + windowMs - now };
  }
  current.count++;
  return { allowed: true, bucket: current, retryAfterMs: 0 };
}

/* ------------------------------ Raum-Ablauf ------------------------------ */

export function isExpired(state: RoomState, now: number): boolean {
  return now >= state.lastActivityAt + ROOM_TTL_MS;
}

/**
 * Ein Durable Object hat genau EINEN Alarm. Er muss auf die früheste Frist zeigen:
 * Ende der Vorbereitung, Ende der Duellrunde oder Ablauf des Raums.
 */
export function nextAlarmAt(state: RoomState): number {
  const candidates = [state.lastActivityAt + ROOM_TTL_MS];
  if (state.phase === "prep" && state.prepEndsAt) candidates.push(state.prepEndsAt);
  if (state.phase === "duel" && state.duel && !state.duel.resolving) candidates.push(state.duel.deadline);
  return Math.min(...candidates);
}
