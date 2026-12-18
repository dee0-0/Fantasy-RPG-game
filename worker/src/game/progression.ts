import type { StatKey, Stats } from "@rpg/shared";
import { getClass, findSkill } from "./config/classes";
import { ITEM_BONUS, MAX_LEVEL, XP_FOR_LEVEL } from "./config/rules";
import { STAT_LABEL } from "./checks";
import type { OwnedItem, PlayerState } from "./state";

/* ------------------------------ Stufen ------------------------------ */

export function levelForXp(xp: number): number {
  let level = 1;
  for (const needed of XP_FOR_LEVEL) {
    if (xp >= needed) level++;
  }
  return Math.min(level, MAX_LEVEL);
}

export function xpForNextLevel(level: number): number | null {
  return level >= MAX_LEVEL ? null : (XP_FOR_LEVEL[level - 1] ?? null);
}

/* ------------------------------ Werte ------------------------------- */

/** Pro Ausrüstungsart zählt nur der beste Gegenstand (kein Stapeln von 10 Schwertern). */
function bestBonus(items: OwnedItem[], kind: "waffe" | "ruestung" | "amulett", stat?: StatKey): number {
  let best = 0;
  for (const it of items) {
    if (it.kind !== kind) continue;
    if (kind === "waffe" && it.stat !== stat) continue;
    best = Math.max(best, ITEM_BONUS[kind][it.rarity]);
  }
  return best;
}

/** Berechnet Maximal-Werte aus Klasse + Stufe + Ausrüstung. */
export function computeStats(p: PlayerState): Stats {
  const cls = getClass(p.classId);
  const lvl = p.level - 1;
  const mainBonus = Math.floor(p.level / 2);
  const stat = (k: StatKey) =>
    cls.base[k] + (cls.mainStat === k ? mainBonus : 0) + bestBonus(p.inventory, "waffe", k);

  const maxHp = cls.base.hp + cls.perLevel.hp * lvl + bestBonus(p.inventory, "ruestung");
  const maxMana = cls.base.mana + cls.perLevel.mana * lvl + bestBonus(p.inventory, "amulett");
  return {
    hp: Math.min(p.hp, maxHp),
    maxHp,
    mana: Math.min(p.mana, maxMana),
    maxMana,
    str: stat("str"),
    dex: stat("dex"),
    int: stat("int"),
  };
}

export function itemBonusText(it: OwnedItem): string {
  if (it.kind === "trank") return "Heilt im Duell";
  if (it.kind === "waffe") return `+${ITEM_BONUS.waffe[it.rarity]} ${STAT_LABEL[it.stat ?? "str"]}`;
  if (it.kind === "ruestung") return `+${ITEM_BONUS.ruestung[it.rarity]} max. LP`;
  return `+${ITEM_BONUS.amulett[it.rarity]} max. Mana`;
}

/* ------------------------------ Skills ------------------------------ */

/** Lernt alle Skills der aktuellen Klasse bis zur aktuellen Stufe. Gibt neue IDs zurück. */
export function learnSkillsForLevel(p: PlayerState): string[] {
  const cls = getClass(p.classId);
  const learned: string[] = [];
  for (const s of cls.skills) {
    if (s.unlockLevel <= p.level && !p.learnedSkills.includes(s.id)) {
      p.learnedSkills.push(s.id);
      learned.push(s.id);
    }
  }
  return learned;
}

/** Quest-Belohnung: lernt den nächsten noch fehlenden Skill der Klasse sofort. */
export function learnNextSkill(p: PlayerState): string | null {
  const cls = getClass(p.classId);
  const next = cls.skills.find((s) => !p.learnedSkills.includes(s.id));
  if (!next) return null;
  p.learnedSkills.push(next.id);
  return next.id;
}

export function ownsSkill(p: PlayerState, skillId: string): boolean {
  return p.learnedSkills.includes(skillId) || p.legacySkills.includes(skillId);
}

export type SkillCheckResult = { ok: true } | { ok: false; reason: string };

/** Darf der Spieler den Skill JETZT einsetzen? (Besitz, Ressourcen, Cooldown) */
export function canUseSkill(p: PlayerState, skillId: string): SkillCheckResult {
  const skill = findSkill(skillId);
  if (!skill || !ownsSkill(p, skillId)) return { ok: false, reason: "Diesen Skill beherrschst du nicht." };
  const cd = p.cooldowns[skillId] ?? 0;
  if (cd > 0) return { ok: false, reason: `${skill.name} ist noch ${cd} Zug/Züge im Cooldown.` };
  if (p.mana < skill.manaCost) return { ok: false, reason: `Nicht genug Mana für ${skill.name}.` };
  if (skill.hpCost > 0 && p.hp <= skill.hpCost) return { ok: false, reason: `Zu wenig Lebenskraft für ${skill.name}.` };
  return { ok: true };
}

/** Zieht Kosten ab und setzt den Cooldown. Vorher canUseSkill prüfen! */
export function paySkill(p: PlayerState, skillId: string): void {
  const skill = findSkill(skillId);
  if (!skill) return;
  p.mana -= skill.manaCost;
  p.hp -= skill.hpCost;
  // +1, weil am Ende desselben Zuges direkt einmal heruntergezählt wird
  if (skill.cooldown > 0) p.cooldowns[skillId] = skill.cooldown + 1;
}

/** Am Ende jedes eigenen Zuges: alle Cooldowns um 1 senken. */
export function tickCooldowns(p: PlayerState): void {
  for (const [id, cd] of Object.entries(p.cooldowns)) {
    if (cd <= 1) delete p.cooldowns[id];
    else p.cooldowns[id] = cd - 1;
  }
}

/* --------------------------- Erfahrung ------------------------------ */

export interface XpResult {
  levelsGained: number;
  newSkills: string[];
}

/** Fügt XP hinzu, steigt ggf. auf (volle Heilung beim Aufstieg) und lernt Skills. */
export function gainXp(p: PlayerState, amount: number): XpResult {
  const before = p.level;
  p.xp += Math.max(0, Math.floor(amount));
  p.level = levelForXp(p.xp);
  const levelsGained = p.level - before;
  const newSkills = levelsGained > 0 ? learnSkillsForLevel(p) : [];
  if (levelsGained > 0) {
    const s = computeStats({ ...p, hp: Infinity, mana: Infinity });
    p.hp = s.maxHp;
    p.mana = s.maxMana;
  }
  return { levelsGained, newSkills };
}

/* --------------------------- Klassenwechsel --------------------------- */

/**
 * Wechselt die Klasse. Folgen:
 *   - Werte werden aus der neuen Klasse neu berechnet
 *   - Skills der neuen Klasse bis zur aktuellen Stufe werden gelernt
 *   - Von der alten Klasse bleibt genau EIN Skill (der stärkste gelernte) als "Erbe"
 *   - LP/Mana bleiben anteilig erhalten
 */
export function switchClass(p: PlayerState, newClassId: string): { keptSkill: string | null } {
  const oldClass = getClass(p.classId);
  const before = computeStats(p);
  const hpRatio = before.maxHp > 0 ? before.hp / before.maxHp : 1;
  const manaRatio = before.maxMana > 0 ? before.mana / before.maxMana : 1;

  const ownOld = oldClass.skills.filter((s) => p.learnedSkills.includes(s.id));
  const kept = ownOld.sort((a, b) => b.unlockLevel - a.unlockLevel)[0]?.id ?? null;

  p.classHistory.push(p.classId);
  p.classId = newClassId;
  p.learnedSkills = [];
  if (kept && !p.legacySkills.includes(kept)) p.legacySkills.push(kept);
  learnSkillsForLevel(p);

  const after = computeStats({ ...p, hp: Infinity, mana: Infinity });
  p.hp = Math.max(1, Math.round(after.maxHp * hpRatio));
  p.mana = Math.round(after.maxMana * manaRatio);
  // Cooldowns der alten Klasse sind egal, Erbe-Skill behält seinen.
  for (const id of Object.keys(p.cooldowns)) {
    if (!ownsSkill(p, id)) delete p.cooldowns[id];
  }
  return { keptSkill: kept };
}

/** Volle Erholung (z. B. vor dem Duell). */
export function restoreFully(p: PlayerState): void {
  const s = computeStats({ ...p, hp: Infinity, mana: Infinity });
  p.hp = s.maxHp;
  p.mana = s.maxMana;
  p.cooldowns = {};
}
