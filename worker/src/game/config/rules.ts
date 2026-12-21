import type { ItemKind, ItemRarity, Outcome } from "@rpg/shared";

/**
 * Allgemeine Zahlen des Regelwerks an einem Ort, damit man sie leicht
 * anpassen (balancen) kann.
 */

export const MAX_LEVEL = 6;

/** Gesamt-XP, die man für Stufe 2, 3, ... braucht. Index 0 = Stufe 2. */
export const XP_FOR_LEVEL = [60, 150, 270, 420, 600];

/** Maximale XP pro Zug, abhängig vom Würfelergebnis. */
export const XP_CAP_BY_OUTCOME: Record<Outcome, number> = {
  patzer: 10,
  misslungen: 15,
  knapp: 25,
  erfolg: 35,
  triumph: 45,
};

/** Bonus-XP, die der Worker selbst für eine erfüllte Quest vergibt. */
export const QUEST_COMPLETE_XP = 40;
export const MAX_ACTIVE_QUESTS = 3;

/** LP/Mana-Änderung pro Zug höchstens ± dieser Anteil vom Maximum. */
export const MAX_RESOURCE_DELTA_RATIO = 0.35;

/** Ab welchem Wurf-Gesamtwert welches Ergebnis (natürliche 1/20 gehen vor). */
export const OUTCOME_THRESHOLDS = { knapp: 10, erfolg: 15, triumph: 20 } as const;

/** Bonus auf den Wurf, wenn ein passender Skill eingesetzt wird. */
export const SKILL_CHECK_BONUS = 3;

/** Bewusstlos in der Vorbereitung: so lange keine Aktionen. */
export const KNOCKOUT_MS = 60_000;

/* ----------------------------- Gegenstände ----------------------------- */

export const ITEM_KINDS: ItemKind[] = ["waffe", "ruestung", "amulett", "trank"];
export const ITEM_RARITIES: ItemRarity[] = ["gewoehnlich", "selten", "episch"];

/** Bonus pro Seltenheit. Waffe: +Wert, Rüstung: +max LP, Amulett: +max Mana. */
export const ITEM_BONUS: Record<Exclude<ItemKind, "trank">, Record<ItemRarity, number>> = {
  waffe: { gewoehnlich: 1, selten: 2, episch: 4 },
  ruestung: { gewoehnlich: 5, selten: 10, episch: 20 },
  amulett: { gewoehnlich: 5, selten: 10, episch: 20 },
};

/** Tränke heilen im Duell so viel % der max LP. */
export const POTION_HEAL_RATIO: Record<ItemRarity, number> = {
  gewoehnlich: 0.2,
  selten: 0.35,
  episch: 0.5,
};

export const MAX_NEW_ITEMS_PER_TURN = 1;
export const MAX_EPIC_ITEMS_PER_GAME = 2;
/** Seltene Gegenstände erst ab diesem Ergebnis, epische erst bei Triumph. */
export const MIN_OUTCOME_FOR_RARITY: Record<ItemRarity, Outcome> = {
  gewoehnlich: "misslungen",
  selten: "knapp",
  episch: "triumph",
};

export const OUTCOME_ORDER: Outcome[] = ["patzer", "misslungen", "knapp", "erfolg", "triumph"];

/* ------------------------------- Limits -------------------------------- */

export const GM_LIMITS = {
  /** Mindestabstand zwischen zwei Aktionen eines Spielers */
  minActionIntervalMs: 2_000,
  /** Maximal so viele Spielleiter-Aufrufe pro Spieler und Spiel */
  maxCallsPerPlayer: 60,
  /** Maximal so viele Spielleiter-Aufrufe pro Raum insgesamt */
  maxCallsPerRoom: 160,
  /** Ausgabe-Begrenzung (Denken zählt mit hinein) */
  maxTokens: 3000,
} as const;

/** Wie viele Log-Einträge gespeichert / an den Browser / an die KI gehen. */
export const LOG_KEEP = 200;
export const LOG_TO_CLIENT = 60;
export const LOG_TO_GM = 10;

/* -------------------------------- Duell -------------------------------- */

export const DUEL = {
  /** Zeit pro Runde, um eine Aktion zu wählen */
  roundMs: 60_000,
  /** Nach so vielen Runden entscheidet der LP-Anteil */
  maxRounds: 10,
  /** Bei Gleichstand: Entscheidungsrunden bis hierhin, dann unentschieden */
  suddenDeathMaxRound: 13,
  /** Grundverteidigung: 11 + halbes Geschick */
  baseDefense: 11,
  /** Skills treffen etwas leichter als normale Angriffe */
  skillAttackBonus: 2,
  /** Grundangriff: 1W6 + max(Stärke, Geschick) */
  basicAttackDie: 6,
  /** Mana-Regeneration am Ende jeder Runde */
  manaRegen: 2,
  /** Zusätzliches Mana beim Verteidigen */
  defendMana: 3,
  /** Kritischer Treffer (natürliche 20) */
  critMultiplier: 2,
  /** Grösster Text, den man zu seiner Aktion schreiben darf */
  flavorMaxLength: 200,
} as const;
