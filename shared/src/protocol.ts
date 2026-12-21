/**
 * WebSocket-Protokoll zwischen Browser (web) und Spielraum (worker).
 *
 * WICHTIG: Alles in diesem Paket landet auch im Browser-Bundle und ist damit
 * für Spieler lesbar. Deshalb stehen hier NUR öffentliche Dinge:
 *   - keine versteckten Klassen, keine Freischalt-Bedingungen
 *   - keine Pfad-Zähler (necro, holy, ...)
 * Diese liegen ausschliesslich im Worker.
 *
 * Spielablauf:
 *   lobby  -> beide treten bei, wählen Name + Startklasse, drücken "Bereit"
 *   prep   -> 10–15 Minuten: jeder spielt ALLEIN (private Szene) und macht
 *             seinen Charakter so stark wie möglich
 *   duel   -> gemeinsame Szene: Kampf gegeneinander, rundenbasiert
 *   ended  -> Sieger steht fest
 */

export const PROTOCOL_VERSION = 3;

/** Antwort auf GET /api/rooms/:code – öffentliche Infos vor dem Beitreten. */
export interface RoomInfo {
  code: string;
  phase: GamePhase;
  players: number;
  prepMinutes: number;
}

/* ------------------------------------------------------------------ */
/* Öffentliche Stammdaten                                              */
/* ------------------------------------------------------------------ */

/** Die vier Startklassen, die in der Lobby wählbar sind. */
export const START_CLASSES = ["krieger", "magier", "schurke", "heiler"] as const;
export type StartClassId = (typeof START_CLASSES)[number];

/** Klassen-IDs allgemein (inkl. versteckter) – nur als string bekannt. */
export type ClassId = string;

export type GamePhase = "lobby" | "prep" | "duel" | "ended";

export const LIMITS = {
  maxPlayers: 2,
  nameMaxLength: 24,
  actionMaxLength: 500,
  prepMinutesMin: 10,
  prepMinutesMax: 15,
  prepMinutesDefault: 15,
} as const;

/* ------------------------------------------------------------------ */
/* Sicht eines Spielers (vom Worker gefiltert)                         */
/* ------------------------------------------------------------------ */

export type StatKey = "str" | "dex" | "int";

export interface Stats {
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  /** Modifikatoren, die auf einen d20-Wurf addiert werden */
  str: number;
  dex: number;
  int: number;
}

export type ItemKind = "waffe" | "ruestung" | "amulett" | "trank";
export type ItemRarity = "gewoehnlich" | "selten" | "episch";

export interface Item {
  id: string;
  name: string;
  kind: ItemKind;
  rarity: ItemRarity;
  /** Lesbarer Bonus, vom Worker berechnet, z. B. "+2 Stärke" */
  bonusText: string;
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
  /** true = stammt aus einer früheren Klasse */
  legacy: boolean;
}

export interface CharacterSheet {
  playerId: string;
  name: string;
  classId: ClassId;
  className: string;
  level: number;
  xp: number;
  /** XP, ab der die nächste Stufe erreicht ist (null = Maximalstufe) */
  xpNext: number | null;
  stats: Stats;
  inventory: Item[];
  skills: SkillView[];
  /** Nur Klassen, die dieser Spieler bereits freigeschaltet hat (inkl. Startklasse). */
  unlockedClasses: { id: ClassId; name: string }[];
}

export type QuestStatus = "aktiv" | "erfuellt" | "gescheitert";

export interface Quest {
  id: string;
  title: string;
  description: string;
  status: QuestStatus;
}

export type Outcome = "patzer" | "misslungen" | "knapp" | "erfolg" | "triumph";

export interface DiceRoll {
  /** z. B. "Geschick-Probe" */
  label: string;
  die: 20;
  roll: number;
  modifier: number;
  total: number;
  outcome: Outcome;
}

export type LogKind = "narration" | "action" | "dice" | "system" | "combat";

export interface LogEntry {
  id: number;
  ts: number;
  kind: LogKind;
  /** Reiner Text – wird im Frontend NIE als HTML gerendert. */
  text: string;
  playerId?: string;
  dice?: DiceRoll;
}

export interface OtherPlayerView {
  playerId: string;
  name: string;
  online: boolean;
  ready: boolean;
  /** Klasse/Stufe des Gegners werden erst im Duell enthüllt. */
  className: string | null;
  level: number | null;
  /** true = ist in derselben Szene; false = "ist gerade woanders" */
  withYou: boolean;
}

export interface DuelFighterView {
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  /** Aktive Effekte als Text, z. B. "Schild 10 (2)" */
  effects: string[];
  /** Kann in dieser Runde nicht handeln */
  stunned: boolean;
}

export interface DuelView {
  round: number;
  maxRounds: number;
  /** Die Runde wird gerade ausgewertet/erzählt – keine Eingabe möglich */
  resolving: boolean;
  /** Zeitpunkt (ms), bis zu dem die Aktion gewählt sein muss */
  deadline: number;
  me: DuelFighterView;
  opponent: DuelFighterView;
  myActionSubmitted: boolean;
  opponentActionSubmitted: boolean;
}

export interface PlayerView {
  roomCode: string;
  phase: GamePhase;
  prepMinutes: number;
  /** Ende der Vorbereitungsphase (ms seit 1970), sonst null */
  prepEndsAt: number | null;
  me: CharacterSheet;
  ready: boolean;
  other: OtherPlayerView | null;
  scene: { mode: "shared" | "private" };
  /** Der Spielleiter schreibt gerade für diesen Spieler. */
  gmBusy: boolean;
  /** Bewusstlos bis (ms) – solange keine Aktionen möglich */
  knockedOutUntil: number | null;
  world: {
    location: string;
    timeOfDay: string;
    quests: Quest[];
    knownNpcs: { name: string; note: string }[];
  };
  /** Nur die für diesen Spieler sichtbaren Einträge (die letzten N). */
  log: LogEntry[];
  suggestions: string[];
  /** Offenes Freischalt-Angebot, falls vorhanden. */
  pendingUnlock: { classId: ClassId; className: string; flavor: string } | null;
  duel: DuelView | null;
  /** Sieger-ID; bei phase "ended" und null = unentschieden */
  winnerId: string | null;
  /** Code des Revanche-Raums, sobald jemand eine Revanche gestartet hat */
  rematchCode: string | null;
}

/* ------------------------------------------------------------------ */
/* Nachrichten Browser -> Worker                                      */
/* ------------------------------------------------------------------ */

export type DuelActionKind = "angriff" | "verteidigen" | "skill" | "trank";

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
  | { type: "ready"; ready: boolean }
  | { type: "action"; text: string; skillId?: string }
  | { type: "classChoice"; classId: ClassId; accept: boolean }
  | { type: "duelAction"; kind: DuelActionKind; skillId?: string; itemId?: string; text?: string }
  | { type: "rematch" }
  | { type: "ping" };

/* ------------------------------------------------------------------ */
/* Nachrichten Worker -> Browser                                      */
/* ------------------------------------------------------------------ */

export type ErrorCode =
  | "bad_request"
  | "room_not_found"
  | "room_full"
  | "not_joined"
  | "wrong_phase"
  | "rate_limited"
  | "busy"
  | "knocked_out"
  | "skill_unavailable"
  | "gm_failed"
  | "internal";

export type ServerMessage =
  | { type: "welcome"; playerId: string }
  /** serverTime: Uhrzeit des Servers (ms), damit der Browser Countdowns korrigieren kann */
  | { type: "state"; view: PlayerView; serverTime: number }
  | { type: "classUnlocked"; classId: ClassId; className: string; flavor: string }
  | { type: "error"; code: ErrorCode; message: string }
  | { type: "pong" };
