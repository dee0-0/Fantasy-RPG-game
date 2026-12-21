import type { DuelActionKind, ErrorCode, StatKey } from "@rpg/shared";
import { findSkill, getClass } from "./config/classes";
import { COUNTERS } from "./config/counters";
import { DUEL, POTION_HEAL_RATIO } from "./config/rules";
import type { SkillDef, SkillTag } from "./config/types";
import { STAT_LABEL } from "./checks";
import { cryptoRng, roll, type Rng } from "./dice";
import { cleanText } from "../gm/schema";
import { canUseSkill, computeStats, paySkill, tickCooldowns } from "./progression";
import type { ActiveEffect, DuelChoice, DuelState, PlayerState, RoomState } from "./state";

/**
 * Das Duell. Ablauf einer Runde:
 *   1. Beide wählen eine Aktion (oder nach 60 s automatisch "verteidigen").
 *   2. resolveRound(): Initiative würfeln, Aktionen in Reihenfolge ausführen,
 *      Rundenende (Gift, Beschwörungen, Effekte laufen ab, Cooldowns, Mana).
 *   3. Sieg prüfen: K.o., sonst nach Runde 10 der höhere LP-Anteil.
 *   4. Der Spielleiter erzählt die Ergebnis-Zeilen nach (ändert nichts mehr).
 * Alles hier ist reine Logik – kein Netzwerk, gut testbar.
 */

type EngineError = { error: ErrorCode; message: string };
const err = (error: ErrorCode, message: string): EngineError => ({ error, message });

export function startDuel(state: RoomState, now: number): void {
  state.duel = {
    round: 1,
    deadline: now + DUEL.roundMs,
    resolving: false,
    effects: Object.fromEntries(state.players.map((p) => [p.id, []])),
    choices: Object.fromEntries(state.players.map((p) => [p.id, null])),
  };
}

/* ----------------------------- Hilfen ----------------------------- */

function opponentOf(state: RoomState, id: string): PlayerState {
  const o = state.players.find((p) => p.id !== id);
  if (!o) throw new Error("Gegner fehlt");
  return o;
}

/** Wert inkl. Ausrüstung + Buffs/Debuffs aus dem Duell. */
export function effStat(p: PlayerState, effects: ActiveEffect[], stat: StatKey): number {
  const base = computeStats(p)[stat];
  const mod = effects.reduce((sum, e) => (e.kind === "buff" && e.stat === stat ? sum + e.amount : sum), 0);
  return base + mod;
}

export function isStunned(effects: ActiveEffect[], round: number): boolean {
  return effects.some((e) => e.kind === "stun" && e.round === round);
}

function counterFor(tags: SkillTag[], target: PlayerState) {
  const targetTags = getClass(target.classId).tags;
  return COUNTERS.find((c) => tags.includes(c.attackTag) && c.targetClassTags.some((t) => targetTags.includes(t))) ?? null;
}

/** Schaden zufügen: erst Verteidigung (halbiert), dann Schilde, dann LP. */
function applyDamage(target: PlayerState, effects: ActiveEffect[], amount: number, defending: boolean) {
  let dmg = defending ? Math.ceil(amount / 2) : amount;
  let absorbed = 0;
  for (const e of effects) {
    if (e.kind !== "shield" || dmg <= 0) continue;
    const take = Math.min(e.amount, dmg);
    e.amount -= take;
    dmg -= take;
    absorbed += take;
  }
  // leere Schilde entfernen
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i]!;
    if (e.kind === "shield" && e.amount <= 0) effects.splice(i, 1);
  }
  target.hp -= dmg;
  return { dealt: dmg, absorbed };
}

function heal(p: PlayerState, amount: number): number {
  const max = computeStats({ ...p, hp: Infinity }).maxHp;
  const before = p.hp;
  p.hp = Math.min(max, p.hp + amount);
  return p.hp - before;
}

function restoreMana(p: PlayerState, amount: number): number {
  const max = computeStats({ ...p, mana: Infinity }).maxMana;
  const before = p.mana;
  p.mana = Math.min(max, p.mana + amount);
  return p.mana - before;
}

/* --------------------------- Aktion wählen --------------------------- */

export function submitDuelAction(
  state: RoomState,
  playerId: string,
  input: { kind: DuelActionKind; skillId?: unknown; itemId?: unknown; text?: unknown },
): { bothChosen: boolean } | EngineError {
  const duel = state.duel;
  if (state.phase !== "duel" || !duel) return err("wrong_phase", "Gerade läuft kein Duell.");
  if (duel.resolving) return err("busy", "Die Runde wird gerade ausgewertet.");
  const p = state.players.find((x) => x.id === playerId);
  if (!p) return err("not_joined", "Du bist nicht im Raum.");
  if (duel.choices[playerId]) return err("bad_request", "Du hast für diese Runde schon gewählt.");

  const choice: DuelChoice = {
    kind: input.kind,
    skillId: null,
    itemId: null,
    text: cleanText(input.text, DUEL.flavorMaxLength),
    auto: false,
  };

  if (input.kind === "skill") {
    if (typeof input.skillId !== "string") return err("bad_request", "Welcher Skill?");
    const can = canUseSkill(p, input.skillId);
    if (!can.ok) return err("skill_unavailable", can.reason);
    choice.skillId = input.skillId;
  } else if (input.kind === "trank") {
    const item = p.inventory.find((i) => i.id === input.itemId && i.kind === "trank" && i.qty > 0);
    if (!item) return err("bad_request", "Diesen Trank hast du nicht.");
    choice.itemId = item.id;
  }

  duel.choices[playerId] = choice;
  return { bothChosen: state.players.every((x) => duel.choices[x.id]) };
}

/* ------------------------- Runde auswerten ------------------------- */

export interface RoundResult {
  round: number;
  /** Lesbare Ergebnis-Zeilen (für Log und Spielleiter) */
  lines: string[];
  /** Was jeder Spieler gewählt hat (für das Log) */
  actions: { playerId: string; label: string; text: string; auto: boolean }[];
  hpBefore: Record<string, number>;
  ended: boolean;
  winnerId: string | null;
}

function actionLabel(c: DuelChoice, p: PlayerState): string {
  switch (c.kind) {
    case "angriff":
      return "Angriff";
    case "verteidigen":
      return c.auto ? "Verteidigen (Zeit abgelaufen)" : "Verteidigen";
    case "trank":
      return `Trank: ${p.inventory.find((i) => i.id === c.itemId)?.name ?? "Trank"}`;
    case "skill":
      return findSkill(c.skillId ?? "")?.name ?? "Skill";
  }
}

export function resolveRound(state: RoomState, rng: Rng = cryptoRng): RoundResult {
  const duel = state.duel;
  if (!duel || state.phase !== "duel") throw new Error("Kein Duell aktiv");
  const [a, b] = state.players as [PlayerState, PlayerState];
  const round = duel.round;
  const lines: string[] = [];
  const hpBefore = { [a.id]: a.hp, [b.id]: b.hp };

  // Fehlende Wahl -> automatisch verteidigen
  for (const p of [a, b]) {
    duel.choices[p.id] ??= { kind: "verteidigen", skillId: null, itemId: null, text: "", auto: true };
  }
  const choiceOf = (p: PlayerState) => duel.choices[p.id]!;
  const fx = (p: PlayerState) => (duel.effects[p.id] ??= []);
  const defending = (p: PlayerState) => choiceOf(p).kind === "verteidigen" && !isStunned(fx(p), round);

  const actions = [a, b].map((p) => ({
    playerId: p.id,
    label: actionLabel(choiceOf(p), p),
    text: choiceOf(p).text,
    auto: choiceOf(p).auto,
  }));

  // 1) Initiative: W20 + Geschick, bei Gleichstand höheres Geschick, dann Münzwurf
  const init = (p: PlayerState) => roll(20, rng) + effStat(p, fx(p), "dex");
  const ia = init(a);
  const ib = init(b);
  const aFirst = ia !== ib ? ia > ib : effStat(a, fx(a), "dex") !== effStat(b, fx(b), "dex") ? effStat(a, fx(a), "dex") > effStat(b, fx(b), "dex") : rng() < 0.5;
  const order = aFirst ? [a, b] : [b, a];
  lines.push(`Runde ${round} – Initiative: ${order[0]!.name} (${aFirst ? ia : ib}) vor ${order[1]!.name} (${aFirst ? ib : ia}).`);

  // 2) Aktionen
  for (const actor of order) {
    if (actor.hp <= 0) continue; // schon besiegt
    const target = opponentOf(state, actor.id);
    performAction(actor, target, choiceOf(actor));
  }

  function attackRoll(actor: PlayerState, target: PlayerState, mod: number, what: string) {
    // Ausweichen kontert jeden Angriff vollständig
    const dodge = fx(target).find((e) => e.kind === "dodge" && e.charges > 0);
    if (dodge && dodge.kind === "dodge") {
      dodge.charges--;
      if (dodge.charges <= 0) fx(target).splice(fx(target).indexOf(dodge), 1);
      lines.push(`${target.name} weicht ${what} aus!`);
      return { hit: false, crit: false };
    }
    const natural = roll(20, rng);
    // Abwehr: Geschick zählt nur halb (sonst wäre Geschick zu stark: Initiative + Angriff + Abwehr)
    const defense = DUEL.baseDefense + Math.floor(effStat(target, fx(target), "dex") / 2);
    const total = natural + mod;
    const hit = natural === 20 || (natural !== 1 && total >= defense);
    const crit = natural === 20;
    lines.push(
      `${actor.name}: ${what} – W20 ${natural}${mod >= 0 ? "+" : ""}${mod} = ${total} gegen Abwehr ${defense}: ${crit ? "KRITISCHER TREFFER!" : hit ? "Treffer." : natural === 1 ? "Patzer!" : "verfehlt."}`,
    );
    return { hit, crit };
  }

  function dealDamage(actor: PlayerState, target: PlayerState, raw: number, tags: SkillTag[], crit: boolean, lifesteal = 0) {
    let amount = raw * (crit ? DUEL.critMultiplier : 1);
    const counter = counterFor(tags, target);
    if (counter) amount *= counter.multiplier;
    amount = Math.max(1, Math.floor(amount));
    const res = applyDamage(target, fx(target), amount, defending(target));
    const parts = [`${res.dealt} Schaden an ${target.name}`];
    if (res.absorbed > 0) parts.push(`${res.absorbed} vom Schild abgefangen`);
    if (defending(target)) parts.push("halbiert durch Deckung");
    if (counter) parts.push(`Konter ×${counter.multiplier}: ${counter.text}`);
    lines.push(`→ ${parts.join(", ")}.`);
    if (lifesteal > 0 && res.dealt > 0) {
      const healed = heal(actor, Math.floor(res.dealt * lifesteal));
      if (healed > 0) lines.push(`→ ${actor.name} entzieht ${healed} Leben.`);
    }
  }

  function performAction(actor: PlayerState, target: PlayerState, choice: DuelChoice) {
    if (isStunned(fx(actor), round)) {
      lines.push(`${actor.name} ist betäubt und kann nicht handeln.`);
      return;
    }
    switch (choice.kind) {
      case "verteidigen": {
        const gained = restoreMana(actor, DUEL.defendMana);
        lines.push(`${actor.name} geht in Deckung (halber Schaden diese Runde${gained ? `, +${gained} Mana` : ""}).`);
        return;
      }
      case "trank": {
        const item = actor.inventory.find((i) => i.id === choice.itemId && i.qty > 0);
        if (!item) {
          lines.push(`${actor.name} greift ins Leere – der Trank ist weg.`);
          return;
        }
        const max = computeStats({ ...actor, hp: Infinity }).maxHp;
        const healed = heal(actor, Math.ceil(max * POTION_HEAL_RATIO[item.rarity]));
        item.qty--;
        if (item.qty <= 0) actor.inventory.splice(actor.inventory.indexOf(item), 1);
        lines.push(`${actor.name} trinkt ${item.name} und heilt ${healed} LP.`);
        return;
      }
      case "angriff": {
        const stat: StatKey = effStat(actor, fx(actor), "str") >= effStat(actor, fx(actor), "dex") ? "str" : "dex";
        const mod = effStat(actor, fx(actor), stat);
        const r = attackRoll(actor, target, mod, `Angriff (${STAT_LABEL[stat]})`);
        if (r.hit) dealDamage(actor, target, roll(DUEL.basicAttackDie, rng) + Math.max(0, mod), ["physisch"], r.crit);
        return;
      }
      case "skill": {
        const skill = findSkill(choice.skillId ?? "");
        const can = skill ? canUseSkill(actor, skill.id) : { ok: false as const, reason: "" };
        if (!skill || !can.ok) {
          lines.push(`${actor.name} kann ${skill?.name ?? "den Skill"} nicht mehr einsetzen – der Zug verpufft.`);
          return;
        }
        paySkill(actor, skill.id);
        useSkill(actor, target, skill);
        return;
      }
    }
  }

  function useSkill(actor: PlayerState, target: PlayerState, skill: SkillDef) {
    const offensive = skill.effects.some((e) => e.kind === "damage" || e.kind === "dot" || e.kind === "stun" || e.kind === "debuff");
    let hit = false;
    let crit = false;
    if (offensive) {
      const mod = effStat(actor, fx(actor), skill.check) + DUEL.skillAttackBonus;
      ({ hit, crit } = attackRoll(actor, target, mod, skill.name));
    } else {
      lines.push(`${actor.name}: ${skill.name}.`);
    }

    for (const e of skill.effects) {
      switch (e.kind) {
        case "damage":
          if (hit) dealDamage(actor, target, e.base + roll(e.die, rng) + Math.max(0, effStat(actor, fx(actor), e.stat)), skill.tags, crit, e.lifesteal ?? 0);
          break;
        case "dot":
          if (hit) {
            fx(target).push({ kind: "dot", perTurn: e.perTurn, turns: e.turns, source: skill.name });
            lines.push(`→ ${target.name} leidet unter ${skill.name} (${e.perTurn}/Runde, ${e.turns} Runden).`);
          }
          break;
        case "stun":
          if (hit && roll(100, rng) <= e.chance) {
            fx(target).push({ kind: "stun", round: round + 1 });
            lines.push(`→ ${target.name} ist für die nächste Runde betäubt!`);
          }
          break;
        case "debuff":
          if (hit) {
            fx(target).push({ kind: "buff", stat: e.stat, amount: -e.amount, turns: e.turns, source: skill.name });
            lines.push(`→ ${target.name}: ${STAT_LABEL[e.stat]} −${e.amount} für ${e.turns} Runden.`);
          }
          break;
        case "heal": {
          const healed = heal(actor, e.base + roll(e.die, rng));
          lines.push(`→ ${actor.name} heilt ${healed} LP.`);
          if (skill.tags.includes("heilig") || skill.tags.includes("natur")) {
            const before = fx(actor).length;
            duel!.effects[actor.id] = fx(actor).filter((x) => x.kind !== "dot");
            if (fx(actor).length < before) lines.push(`→ Konter: Die Heilung reinigt ${actor.name} von Gift und Seuche.`);
          }
          break;
        }
        case "shield":
          fx(actor).push({ kind: "shield", amount: e.amount, turns: e.turns });
          lines.push(`→ ${actor.name} erhält einen Schild (${e.amount}).`);
          break;
        case "dodge":
          fx(actor).push({ kind: "dodge", charges: e.turns, turns: e.turns + 1 });
          lines.push(`→ ${actor.name} wird schwer zu treffen (weicht ${e.turns}× aus).`);
          break;
        case "buff":
          fx(actor).push({ kind: "buff", stat: e.stat, amount: e.amount, turns: e.turns, source: skill.name });
          lines.push(`→ ${actor.name}: ${STAT_LABEL[e.stat]} +${e.amount} für ${e.turns} Runden.`);
          break;
        case "summon":
          fx(actor).push({ kind: "summon", damagePerTurn: e.damagePerTurn, turns: e.turns, source: skill.name });
          lines.push(`→ ${skill.name}: Ein Verbündeter kämpft ${e.turns} Runden an ${actor.name}s Seite.`);
          break;
        case "manaRestore": {
          const gained = restoreMana(actor, e.amount);
          lines.push(`→ ${actor.name} gewinnt ${gained} Mana.`);
          break;
        }
      }
    }
  }

  // 3) Rundenende: Gift & Beschwörungen wirken, Effekte laufen ab
  for (const p of [a, b]) {
    const other = opponentOf(state, p.id);
    for (const e of [...fx(p)]) {
      if (e.kind === "dot" && p.hp > 0) {
        const res = applyDamage(p, fx(p), e.perTurn, false);
        lines.push(`${e.source} schadet ${p.name}: ${res.dealt}${res.absorbed ? ` (${res.absorbed} vom Schild)` : ""}.`);
      }
      if (e.kind === "summon" && other.hp > 0) {
        const res = applyDamage(other, fx(other), e.damagePerTurn, defending(other));
        lines.push(`${e.source} (${p.name}) trifft ${other.name}: ${res.dealt}.`);
      }
    }
  }
  for (const p of [a, b]) {
    duel.effects[p.id] = fx(p)
      .map((e) => (e.kind === "stun" ? e : { ...e, turns: e.turns - 1 }))
      .filter((e) => (e.kind === "stun" ? e.round > round : e.turns > 0));
    tickCooldowns(p);
    if (p.hp > 0) restoreMana(p, DUEL.manaRegen);
  }

  // 4) Sieg prüfen
  const outcome = decideWinner(state, round);
  for (const p of [a, b]) p.hp = Math.max(0, p.hp);
  if (outcome.ended) {
    state.phase = "ended";
    state.winnerId = outcome.winnerId;
    lines.push(outcome.text);
  } else if (outcome.text) {
    lines.push(outcome.text);
  }

  duel.resolving = true;
  return { round, lines, actions, hpBefore, ended: outcome.ended, winnerId: outcome.winnerId };
}

/** Wer hat gewonnen? Wird nach jeder Runde aufgerufen (LP können hier noch negativ sein). */
export function decideWinner(state: RoomState, round: number): { ended: boolean; winnerId: string | null; text: string } {
  const [a, b] = state.players as [PlayerState, PlayerState];
  const aDown = a.hp <= 0;
  const bDown = b.hp <= 0;
  if (aDown || bDown) {
    if (aDown && bDown) {
      if (a.hp === b.hp) return { ended: true, winnerId: null, text: "Beide gehen gleichzeitig zu Boden – unentschieden!" };
      const w = a.hp > b.hp ? a : b;
      return { ended: true, winnerId: w.id, text: `Beide stürzen – doch ${w.name} kommt zuerst wieder auf die Beine und gewinnt!` };
    }
    const w = aDown ? b : a;
    return { ended: true, winnerId: w.id, text: `${(aDown ? a : b).name} geht zu Boden. ${w.name} gewinnt das Duell!` };
  }
  if (round < DUEL.maxRounds) return { ended: false, winnerId: null, text: "" };

  const ratio = (p: PlayerState) => p.hp / computeStats({ ...p, hp: Infinity }).maxHp;
  const ra = ratio(a);
  const rb = ratio(b);
  if (Math.abs(ra - rb) > 1e-9) {
    const w = ra > rb ? a : b;
    return {
      ended: true,
      winnerId: w.id,
      text: `Die Zeit ist um! ${w.name} hat mit ${Math.round(Math.max(ra, rb) * 100)} % der Lebenskraft mehr übrig und gewinnt.`,
    };
  }
  if (round >= DUEL.suddenDeathMaxRound) return { ended: true, winnerId: null, text: "Keiner gibt nach – unentschieden!" };
  return { ended: false, winnerId: null, text: "Gleichstand! Es folgt eine Entscheidungsrunde." };
}

/** Nach der Erzählung: nächste Runde öffnen. */
export function beginNextRound(state: RoomState, now: number): void {
  const duel = state.duel;
  if (!duel || state.phase !== "duel") return;
  duel.round++;
  duel.deadline = now + DUEL.roundMs;
  duel.resolving = false;
  for (const p of state.players) duel.choices[p.id] = null;
}

/* ------------------------ Anzeige der Effekte ------------------------ */

export function describeEffects(effects: ActiveEffect[], round: number): string[] {
  return effects.flatMap((e) => {
    switch (e.kind) {
      case "shield":
        return [`Schild ${e.amount} (${e.turns})`];
      case "dodge":
        return [`Ausweichen ×${e.charges}`];
      case "dot":
        return [`${e.source} ${e.perTurn}/Runde (${e.turns})`];
      case "buff":
        return [`${STAT_LABEL[e.stat]} ${e.amount > 0 ? "+" : "−"}${Math.abs(e.amount)} (${e.turns})`];
      case "summon":
        return [`${e.source} (${e.turns})`];
      case "stun":
        return e.round === round ? ["Betäubt"] : e.round === round + 1 ? ["Betäubt (nächste Runde)"] : [];
    }
  });
}
