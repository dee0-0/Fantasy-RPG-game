/**
 * WebSocket-Protokoll zwischen Browser (web) und Spielraum (worker).
 *
 * WICHTIG: Alles in diesem Paket landet auch im Browser-Bundle und ist damit
 * für Spieler lesbar. Deshalb stehen hier NUR öffentliche Dinge:
 *   - keine versteckten Klassen, keine Freischalt-Bedingungen
 *   - keine Pfad-Zähler (necro, mercy, ...)
 * Diese liegen ausschliesslich im Worker.
 */

export const PROTOCOL_VERSION = 1;

/* ------------------------------------------------------------------ */
/* Öffentliche Stammdaten                                              */
/* ------------------------------------------------------------------ */

/** Die vier Startklassen, die in der Lobby wählbar sind. */
export const START_CLASSES = ["krieger", "magier", "schurke", "heiler"] as const;
export type StartClassId = (typeof START_CLASSES)[number];

/** Klassen-IDs allgemein (inkl. versteckter) – nur als string bekannt. */
export type ClassId = string;

export const LIMITS = {
  maxPlayers: 2,
  nameMaxLength: 24,
  actionMaxLength: 500,
} as const;

/* ------------------------------------------------------------------ */
/* Sicht eines Spielers (vom Worker gefiltert)                         */
/* ------------------------------------------------------------------ */

export interface Stats {
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  strength: number;
  dexterity: number;
  intellect: number;
}

export interface Item {
  id: string;
  name: string;
  qty: number;
}

export interface SkillView {
  id: string;
  name: string;
  description: string;
  manaCost: number;
  hpCost: number;
  cooldownTurns: number;
  /** 0 = sofort einsetzbar */
  cooldownRemaining: number;
}

export interface CharacterSheet {
  playerId: string;
  name: string;
  classId: ClassId;
  className: string;
  level: number;
  xp: number;
  stats: Stats;
  inventory: Item[];
  skills: SkillView[];
  /** Nur Klassen, die dieser Spieler bereits freigeschaltet hat. */
  unlockedClasses: { id: ClassId; name: string }[];
}

export type QuestStatus = "aktiv" | "erfuellt" | "gescheitert";

export interface Quest {
  id: string;
  title: string;
  description: string;
  status: QuestStatus;
}

export interface DiceRoll {
  /** z. B. "Geschick-Probe" */
  label: string;
  die: 20;
  roll: number;
  modifier: number;
  total: number;
  difficulty: number;
  success: boolean;
  /** natürliche 20 bzw. natürliche 1 */
  critical: "success" | "failure" | null;
}

export type LogKind = "narration" | "action" | "dice" | "system";

export interface LogEntry {
  id: string;
  ts: number;
  kind: LogKind;
  /** Reiner Text – wird im Frontend NIE als HTML gerendert. */
  text: string;
  playerId?: string;
  dice?: DiceRoll;
}

export type SceneMode = "shared" | "private";

export interface OtherPlayerView {
  playerId: string;
  name: string;
  className: string;
  online: boolean;
  /** true = ist in derselben Szene; false = "ist gerade woanders" */
  withYou: boolean;
}

export interface PlayerView {
  roomCode: string;
  me: CharacterSheet;
  other: OtherPlayerView | null;
  scene: {
    mode: SceneMode;
    /** Hat dieser Spieler in der aktuellen Runde schon gehandelt? */
    waitingForOthers: boolean;
  };
  world: {
    location: string;
    day: number;
    timeOfDay: string;
    quests: Quest[];
    knownNpcs: { name: string; note: string }[];
  };
  /** Nur die für diesen Spieler sichtbaren Einträge (die letzten N). */
  log: LogEntry[];
  suggestions: string[];
  /** Offenes Freischalt-Angebot, falls vorhanden. */
  pendingUnlock: { classId: ClassId; className: string; flavor: string } | null;
}

/* ------------------------------------------------------------------ */
/* Nachrichten Browser -> Worker                                      */
/* ------------------------------------------------------------------ */

export type ClientMessage =
  | {
      type: "hello";
      protocol: number;
      /** Geheimes Token aus localStorage; identifiziert den Spieler beim Wiederbetreten. */
      playerToken: string;
      /** Nur beim ersten Betreten nötig. */
      name?: string;
      classId?: StartClassId;
    }
  | { type: "action"; text: string; skillId?: string }
  | { type: "classChoice"; classId: ClassId; accept: boolean }
  | { type: "ping" };

/* ------------------------------------------------------------------ */
/* Nachrichten Worker -> Browser                                      */
/* ------------------------------------------------------------------ */

export type ErrorCode =
  | "bad_request"
  | "room_full"
  | "not_joined"
  | "rate_limited"
  | "not_your_turn"
  | "skill_unavailable"
  | "gm_failed"
  | "internal";

export type ServerMessage =
  | { type: "welcome"; playerId: string }
  | { type: "state"; view: PlayerView }
  | { type: "gmTyping"; typing: boolean }
  | { type: "classUnlocked"; classId: ClassId; className: string; flavor: string }
  | { type: "error"; code: ErrorCode; message: string }
  | { type: "pong" };
