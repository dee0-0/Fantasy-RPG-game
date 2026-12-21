import type { ClientMessage, DuelActionKind, StartClassId } from "@rpg/shared";

/** Grösste erlaubte WebSocket-Nachricht in Bytes (Schutz vor Müll/Missbrauch). */
export const MAX_MESSAGE_BYTES = 4096;

const DUEL_KINDS: DuelActionKind[] = ["angriff", "verteidigen", "skill", "trank"];

const optStr = (v: unknown): v is string | undefined => v === undefined || typeof v === "string";

/**
 * Wandelt eine rohe WebSocket-Nachricht in eine geprüfte ClientMessage um.
 * Gibt null zurück, wenn irgendetwas nicht passt. Inhalte (Namen, Texte)
 * werden später in der Engine noch einmal genauer geprüft.
 */
export function parseClientMessage(raw: string | ArrayBuffer): ClientMessage | null {
  if (typeof raw !== "string" || raw.length > MAX_MESSAGE_BYTES) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const m = data as Record<string, unknown>;

  switch (m.type) {
    case "hello":
      if (typeof m.protocol !== "number" || typeof m.playerToken !== "string") return null;
      if (!optStr(m.name) || !optStr(m.classId)) return null;
      return {
        type: "hello",
        protocol: m.protocol,
        playerToken: m.playerToken,
        name: m.name,
        // Ob die Klasse gültig ist, prüft joinPlayer() in der Engine.
        classId: m.classId as StartClassId | undefined,
      };
    case "ready":
      return typeof m.ready === "boolean" ? { type: "ready", ready: m.ready } : null;
    case "action":
      if (typeof m.text !== "string" || !optStr(m.skillId)) return null;
      return { type: "action", text: m.text, skillId: m.skillId };
    case "classChoice":
      if (typeof m.classId !== "string" || typeof m.accept !== "boolean") return null;
      return { type: "classChoice", classId: m.classId, accept: m.accept };
    case "duelAction":
      if (!DUEL_KINDS.includes(m.kind as DuelActionKind)) return null;
      if (!optStr(m.skillId) || !optStr(m.itemId) || !optStr(m.text)) return null;
      return { type: "duelAction", kind: m.kind as DuelActionKind, skillId: m.skillId, itemId: m.itemId, text: m.text };
    case "ping":
      return { type: "ping" };
    case "rematch":
      return { type: "rematch" };
    default:
      return null;
  }
}
