import type { DiceRoll, DuelActionKind, GamePhase, ItemKind, ItemRarity, LogKind, Quest, StatKey } from "@rpg/shared";
import type { PathId } from "./config/types";

/**
 * Der VOLLSTÄNDIGE Zustand eines Raums, wie er im Durable Object
 * gespeichert wird. Das Frontend bekommt davon nur eine gefilterte Sicht
 * (siehe view.ts).
 */

export interface OwnedItem {
  id: string;
  name: string;
  kind: ItemKind;
  rarity: ItemRarity;
  /** Nur bei Waffen: welcher Wert profitiert */
  stat: StatKey | null;
  qty: number;
}

export interface PlayerState {
  id: string;
  /** Geheimes Token des Browsers (nie an den anderen Spieler senden!) */
  token: string;
  name: string;
  startClassId: string;
  classId: string;
  /** Frühere Klassen, in Reihenfolge */
  classHistory: string[];
  level: number;
  xp: number;
  hp: number;
  mana: number;
  inventory: OwnedItem[];
  /** Skill-IDs der aktuellen Klasse, die gelernt wurden */
  learnedSkills: string[];
  /** Skills aus früheren Klassen, die man behalten hat */
  legacySkills: string[];
  /** Restliche Züge bis Skill wieder bereit ist */
  cooldowns: Record<string, number>;
  /** Versteckte Pfad-Zähler – NIE an den Browser senden */
  paths: Partial<Record<PathId, number>>;
  closedPaths: PathId[];
  unlockedClasses: string[];
  pendingUnlock: string | null;
  quests: Quest[];
  /** Rollierende Kurz-Zusammenfassung der eigenen Geschichte (für die KI) */
  summary: string;
  location: string;
  timeOfDay: string;
  suggestions: string[];
  epicItems: number;
  knockedOutUntil: number | null;
  gmCalls: number;
  lastActionAt: number;
  ready: boolean;
}

export interface Npc {
  name: string;
  note: string;
  knownBy: string[];
}

export interface StoredLogEntry {
  id: number;
  ts: number;
  kind: LogKind;
  text: string;
  playerId?: string;
  dice?: DiceRoll;
  /** "all" oder die ID des einzigen Spielers, der den Eintrag sieht */
  visibleTo: "all" | string;
}

export interface RoomState {
  code: string;
  createdAt: number;
  /** Letzte Aktivität – nach 7 Tagen ohne Aktivität wird der Raum gelöscht */
  lastActivityAt: number;
  phase: GamePhase;
  prepMinutes: number;
  prepEndsAt: number | null;
  /** Nur lokal zum Testen (DEV_PREP_SECONDS): kürzere Vorbereitung in ms */
  prepMsOverride?: number;
  players: PlayerState[];
  npcs: Npc[];
  log: StoredLogEntry[];
  nextLogId: number;
  nextItemId: number;
  nextQuestId: number;
  gmCallsTotal: number;
  duel: DuelState | null;
  winnerId: string | null;
  /** Code des neuen Raums für die Revanche */
  rematchCode: string | null;
}

/* ------------------------------- Duell ------------------------------- */

/** Ein laufender Effekt auf einem Kämpfer. turns = verbleibende Runden. */
export type ActiveEffect =
  | { kind: "shield"; amount: number; turns: number }
  | { kind: "dodge"; charges: number; turns: number }
  | { kind: "dot"; perTurn: number; turns: number; source: string }
  | { kind: "buff"; stat: StatKey; amount: number; turns: number; source: string }
  | { kind: "summon"; damagePerTurn: number; turns: number; source: string }
  /** Betäubt in genau dieser Runde */
  | { kind: "stun"; round: number };

export interface DuelChoice {
  kind: DuelActionKind;
  skillId: string | null;
  itemId: string | null;
  /** Beschreibung des Spielers (nur für die Erzählung) */
  text: string;
  /** true = Zeit abgelaufen, automatisch gewählt */
  auto: boolean;
}

export interface DuelState {
  round: number;
  deadline: number;
  resolving: boolean;
  effects: Record<string, ActiveEffect[]>;
  choices: Record<string, DuelChoice | null>;
}

export function createRoomState(code: string, prepMinutes: number, now: number): RoomState {
  return {
    code,
    createdAt: now,
    lastActivityAt: now,
    phase: "lobby",
    prepMinutes,
    prepEndsAt: null,
    players: [],
    npcs: [],
    log: [],
    nextLogId: 1,
    nextItemId: 1,
    nextQuestId: 1,
    gmCallsTotal: 0,
    duel: null,
    winnerId: null,
    rematchCode: null,
  };
}

export function findPlayer(state: RoomState, playerId: string): PlayerState | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function otherPlayer(state: RoomState, playerId: string): PlayerState | undefined {
  return state.players.find((p) => p.id !== playerId);
}
