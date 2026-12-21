import type { StatKey } from "@rpg/shared";

/** Pfade, auf denen sich versteckte Klassen "verdienen" lassen. */
export type PathId = "necro" | "holy" | "dragon" | "shadow" | "rune" | "wild" | "storm";

/** Schlagworte für Konter im Duell (Schritt 4), z. B. heilig vs. untot. */
export type SkillTag =
  | "feuer"
  | "eis"
  | "blitz"
  | "schatten"
  | "heilig"
  | "untot"
  | "natur"
  | "rune"
  | "gift"
  | "physisch";

/**
 * Wirkung eines Skills im Duell – als Regel, die der Worker versteht.
 * Würfel werden als Seitenzahl angegeben (z. B. die: 8 = 1W8).
 */
export type SkillEffect =
  | { kind: "damage"; base: number; die: number; stat: StatKey; lifesteal?: number }
  | { kind: "heal"; base: number; die: number }
  | { kind: "shield"; amount: number; turns: number }
  | { kind: "dodge"; turns: number }
  | { kind: "dot"; perTurn: number; turns: number }
  | { kind: "stun"; chance: number }
  | { kind: "buff"; stat: StatKey; amount: number; turns: number }
  | { kind: "debuff"; stat: StatKey; amount: number; turns: number }
  | { kind: "summon"; damagePerTurn: number; turns: number }
  | { kind: "manaRestore"; amount: number };

export interface SkillDef {
  id: string;
  name: string;
  description: string;
  /** Ab dieser Stufe gelernt (oder früher durch eine erfüllte Quest). */
  unlockLevel: number;
  manaCost: number;
  hpCost: number;
  cooldown: number;
  /** Welcher Wert bei Proben in der Vorbereitungsphase zählt. */
  check: StatKey;
  tags: SkillTag[];
  effects: SkillEffect[];
  /** Hinweis für den Spielleiter, wie der Skill erzählt werden soll. */
  narration: string;
}

export interface ClassDef {
  id: string;
  name: string;
  hidden: boolean;
  /** Kurzer Text, der beim Freischalten gezeigt wird. */
  unlockFlavor: string;
  mainStat: StatKey;
  /** Merkmale der Klasse für Konter im Duell (z. B. Nekromant = untot) */
  tags: SkillTag[];
  base: { hp: number; mana: number; str: number; dex: number; int: number };
  perLevel: { hp: number; mana: number };
  skills: SkillDef[];
}

/**
 * Freischalt-Bedingung einer versteckten Klasse. Für Spieler unsichtbar.
 */
export interface UnlockRule {
  classId: string;
  /** Aus welchen (aktuellen) Klassen man sie erreichen kann. */
  fromClasses: string[];
  path: PathId;
  threshold: number;
  minLevel: number;
  /** Pfade, die nach der Freischaltung dauerhaft verschlossen werden. */
  closesPaths: PathId[];
}

/** Konter: Angriff mit diesem Merkmal gegen eine Klasse mit diesen Merkmalen wirkt stärker. */
export interface CounterRule {
  attackTag: SkillTag;
  targetClassTags: SkillTag[];
  multiplier: number;
  text: string;
}

export interface PathDef {
  id: PathId;
  /** Beschreibung für den Spielleiter: welche Taten zählen? */
  gmHint: string;
}
