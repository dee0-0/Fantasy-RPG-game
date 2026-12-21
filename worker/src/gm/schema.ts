import type { ItemKind, ItemRarity, StatKey } from "@rpg/shared";
import { PATH_IDS } from "../game/config/paths";
import { ITEM_KINDS, ITEM_RARITIES } from "../game/config/rules";

/**
 * Das JSON-Format, in dem der Spielleiter antworten MUSS.
 *
 * Zwei Sicherungen:
 *   1. "Structured Outputs": Die API zwingt das Modell in dieses Schema.
 *   2. sanitizeGmOutput(): Wir prüfen trotzdem alles selbst und kürzen/
 *      begrenzen, denn "vertraue nie Daten von aussen" – auch nicht der KI.
 */

const nullableString = { anyOf: [{ type: "string" }, { type: "null" }] };

export const PREP_OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "narration",
    "suggestions",
    "location",
    "timeOfDay",
    "hpDelta",
    "manaDelta",
    "xp",
    "newItems",
    "removedItemIds",
    "newQuests",
    "questUpdates",
    "npcs",
    "pathEvents",
    "summary",
  ],
  properties: {
    narration: { type: "string", description: "Erzähltext auf Deutsch, max. ~150 Wörter, endet mit einer offenen Handlungsmöglichkeit." },
    suggestions: { type: "array", items: { type: "string" }, description: "2–3 kurze Aktionsvorschläge (max. 8 Wörter)." },
    location: { ...nullableString, description: "Neuer Ort oder null, wenn unverändert." },
    timeOfDay: { ...nullableString, description: "Neue Tageszeit oder null." },
    hpDelta: { type: "integer", description: "LP-Änderung des Spielers (negativ = Schaden)." },
    manaDelta: { type: "integer", description: "Mana-Änderung des Spielers." },
    xp: { type: "integer", description: "Vorgeschlagene Erfahrungspunkte für diesen Zug (0–45)." },
    newItems: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "kind", "rarity", "stat"],
        properties: {
          name: { type: "string" },
          kind: { type: "string", enum: ITEM_KINDS },
          rarity: { type: "string", enum: ITEM_RARITIES },
          stat: { anyOf: [{ type: "string", enum: ["str", "dex", "int"] }, { type: "null" }] },
        },
      },
    },
    removedItemIds: { type: "array", items: { type: "string" } },
    newQuests: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "description"],
        properties: { title: { type: "string" }, description: { type: "string" } },
      },
    },
    questUpdates: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "status"],
        properties: {
          id: { type: "string" },
          status: { type: "string", enum: ["erfuellt", "gescheitert"] },
        },
      },
    },
    npcs: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "note"],
        properties: { name: { type: "string" }, note: { type: "string" } },
      },
    },
    pathEvents: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["path", "delta", "reason"],
        properties: {
          path: { type: "string", enum: PATH_IDS },
          delta: { type: "integer" },
          reason: { type: "string" },
        },
      },
    },
    summary: { type: "string", description: "Aktualisierte Kurz-Zusammenfassung der Geschichte dieses Spielers (max. 80 Wörter)." },
  },
} as const;

export const DUEL_OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["narration"],
  properties: {
    narration: { type: "string", description: "Erzählung der Duellrunde, max. ~120 Wörter." },
  },
} as const;

/* ------------------------------------------------------------------ */
/* Validierung                                                         */
/* ------------------------------------------------------------------ */

export interface PrepGmOutput {
  narration: string;
  suggestions: string[];
  location: string | null;
  timeOfDay: string | null;
  hpDelta: number;
  manaDelta: number;
  xp: number;
  newItems: { name: string; kind: ItemKind; rarity: ItemRarity; stat: StatKey | null }[];
  removedItemIds: string[];
  newQuests: { title: string; description: string }[];
  questUpdates: { id: string; status: "erfuellt" | "gescheitert" }[];
  npcs: { name: string; note: string }[];
  pathEvents: { path: string; delta: number; reason: string }[];
  summary: string;
}

/** Entfernt Steuerzeichen (ausser Zeilenumbruch) und kürzt. */
export function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  // eslint-disable-next-line no-control-regex
  const noCtrl = value.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "").replace(/\n{3,}/g, "\n\n");
  const trimmed = noCtrl.trim();
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen - 1).trimEnd() + "…" : trimmed;
}

function int(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.round(value) : 0;
}

function arr(value: unknown, max: number): unknown[] {
  return Array.isArray(value) ? value.slice(0, max) : [];
}

function obj(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

/**
 * Macht aus beliebigem Input eine sichere PrepGmOutput-Struktur.
 * Spielregeln (z. B. max. XP) werden NICHT hier, sondern in apply.ts angewendet.
 * Wirft, wenn nicht einmal ein Erzähltext vorhanden ist.
 */
export function sanitizeGmOutput(raw: unknown): PrepGmOutput {
  const o = obj(raw);
  const narration = cleanText(o.narration, 1500);
  if (!narration) throw new Error("GM-Antwort ohne Erzähltext");

  const newItems: PrepGmOutput["newItems"] = [];
  for (const it of arr(o.newItems, 3)) {
    const i = obj(it);
    const kind = oneOf(i.kind, ITEM_KINDS);
    const rarity = oneOf(i.rarity, ITEM_RARITIES);
    const name = cleanText(i.name, 40);
    if (!kind || !rarity || !name) continue;
    const stat = kind === "waffe" ? (oneOf(i.stat, ["str", "dex", "int"] as const) ?? "str") : null;
    newItems.push({ name, kind, rarity, stat });
  }

  return {
    narration,
    suggestions: arr(o.suggestions, 3).map((s) => cleanText(s, 80)).filter(Boolean),
    location: o.location == null ? null : cleanText(o.location, 60) || null,
    timeOfDay: o.timeOfDay == null ? null : cleanText(o.timeOfDay, 30) || null,
    hpDelta: int(o.hpDelta),
    manaDelta: int(o.manaDelta),
    xp: int(o.xp),
    newItems,
    removedItemIds: arr(o.removedItemIds, 5).filter((x): x is string => typeof x === "string"),
    newQuests: arr(o.newQuests, 2)
      .map((q) => ({ title: cleanText(obj(q).title, 60), description: cleanText(obj(q).description, 200) }))
      .filter((q) => q.title),
    questUpdates: arr(o.questUpdates, 3).flatMap((q) => {
      const status = oneOf(obj(q).status, ["erfuellt", "gescheitert"] as const);
      const id = obj(q).id;
      return status && typeof id === "string" ? [{ id, status }] : [];
    }),
    npcs: arr(o.npcs, 3)
      .map((n) => ({ name: cleanText(obj(n).name, 40), note: cleanText(obj(n).note, 120) }))
      .filter((n) => n.name),
    pathEvents: arr(o.pathEvents, 4).map((e) => ({
      path: typeof obj(e).path === "string" ? (obj(e).path as string) : "",
      delta: int(obj(e).delta),
      reason: cleanText(obj(e).reason, 120),
    })),
    summary: cleanText(o.summary, 600),
  };
}

export function sanitizeDuelOutput(raw: unknown): { narration: string } {
  const narration = cleanText(obj(raw).narration, 1200);
  if (!narration) throw new Error("GM-Antwort ohne Erzähltext");
  return { narration };
}
