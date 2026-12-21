import type { CharacterSheet, DuelFighterView, DuelView, PlayerView, SkillView } from "@rpg/shared";
import { findSkill, getClass } from "./config/classes";
import { DUEL, LOG_TO_CLIENT } from "./config/rules";
import { describeEffects, isStunned } from "./duel";
import { computeStats, itemBonusText, xpForNextLevel } from "./progression";
import type { PlayerState, RoomState } from "./state";

/**
 * Baut die Sicht EINES Spielers. Alles, was hier nicht explizit
 * hineinkopiert wird, verlässt den Server nicht. Insbesondere NIE:
 *   - p.paths / p.closedPaths  (versteckte Zähler)
 *   - p.token                  (Geheimnis des Browsers)
 *   - private Log-Einträge des anderen Spielers
 */

function skillView(p: PlayerState, id: string, legacy: boolean): SkillView | null {
  const s = findSkill(id);
  if (!s) return null;
  return {
    id: s.id,
    name: s.name,
    description: s.description,
    manaCost: s.manaCost,
    hpCost: s.hpCost,
    cooldownTurns: s.cooldown,
    cooldownRemaining: p.cooldowns[id] ?? 0,
    legacy,
  };
}

export function characterSheet(p: PlayerState): CharacterSheet {
  return {
    playerId: p.id,
    name: p.name,
    classId: p.classId,
    className: getClass(p.classId).name,
    level: p.level,
    xp: p.xp,
    xpNext: xpForNextLevel(p.level),
    stats: computeStats(p),
    inventory: p.inventory.map((i) => ({
      id: i.id,
      name: i.name,
      kind: i.kind,
      rarity: i.rarity,
      bonusText: itemBonusText(i),
      qty: i.qty,
    })),
    skills: [
      ...p.learnedSkills.map((id) => skillView(p, id, false)),
      ...p.legacySkills.map((id) => skillView(p, id, true)),
    ].filter((s): s is SkillView => s !== null),
    unlockedClasses: p.unlockedClasses.map((id) => ({ id, name: getClass(id).name })),
  };
}

export function buildPlayerView(
  state: RoomState,
  playerId: string,
  opts: { online: Set<string>; gmBusy: Set<string> },
): PlayerView {
  const me = state.players.find((p) => p.id === playerId);
  if (!me) throw new Error("Spieler nicht im Raum");
  const other = state.players.find((p) => p.id !== playerId) ?? null;
  // In der Lobby ist die Startklasse öffentlich. Während der Vorbereitung bleibt
  // geheim, was aus dem Gegner wird – erst im Duell wird es enthüllt.
  const revealOpponent = state.phase !== "prep";
  const pending = me.pendingUnlock ? getClass(me.pendingUnlock) : null;

  return {
    roomCode: state.code,
    phase: state.phase,
    prepMinutes: state.prepMinutes,
    prepEndsAt: state.prepEndsAt,
    me: characterSheet(me),
    ready: me.ready,
    other: other
      ? {
          playerId: other.id,
          name: other.name,
          online: opts.online.has(other.id),
          ready: other.ready,
          className: revealOpponent ? getClass(other.classId).name : null,
          level: revealOpponent ? other.level : null,
          withYou: state.phase !== "prep",
        }
      : null,
    scene: { mode: state.phase === "prep" ? "private" : "shared" },
    gmBusy: opts.gmBusy.has(playerId),
    knockedOutUntil: me.knockedOutUntil,
    world: {
      location: state.phase === "prep" || state.phase === "lobby" ? me.location : "Arena von Valdris",
      timeOfDay: me.timeOfDay,
      quests: me.quests,
      knownNpcs: state.npcs.filter((n) => n.knownBy.includes(me.id)).map((n) => ({ name: n.name, note: n.note })),
    },
    log: state.log
      .filter((e) => e.visibleTo === "all" || e.visibleTo === me.id)
      .slice(-LOG_TO_CLIENT)
      .map(({ visibleTo: _v, ...rest }) => rest),
    suggestions: me.suggestions,
    pendingUnlock: pending ? { classId: pending.id, className: pending.name, flavor: pending.unlockFlavor } : null,
    duel: duelView(state, me, other),
    winnerId: state.winnerId,
    rematchCode: state.rematchCode,
  };
}

function duelView(state: RoomState, me: PlayerState, other: PlayerState | null): DuelView | null {
  const duel = state.duel;
  if (!duel || !other || (state.phase !== "duel" && state.phase !== "ended")) return null;
  const fighter = (p: PlayerState): DuelFighterView => {
    const s = computeStats(p);
    const effects = duel.effects[p.id] ?? [];
    return {
      hp: s.hp,
      maxHp: s.maxHp,
      mana: s.mana,
      maxMana: s.maxMana,
      effects: describeEffects(effects, duel.round),
      stunned: isStunned(effects, duel.round),
    };
  };
  return {
    round: duel.round,
    maxRounds: DUEL.maxRounds,
    resolving: duel.resolving,
    deadline: duel.deadline,
    me: fighter(me),
    opponent: fighter(other),
    myActionSubmitted: duel.choices[me.id] != null,
    opponentActionSubmitted: duel.choices[other.id] != null,
  };
}
