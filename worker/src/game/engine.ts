import { LIMITS, START_CLASSES, type DiceRoll, type ErrorCode, type StartClassId } from "@rpg/shared";
import { findSkill, getClass } from "./config/classes";
import {
  GM_LIMITS,
  KNOCKOUT_MS,
  LOG_KEEP,
  MAX_ACTIVE_QUESTS,
  MAX_EPIC_ITEMS_PER_GAME,
  MAX_NEW_ITEMS_PER_TURN,
  MAX_RESOURCE_DELTA_RATIO,
  MIN_OUTCOME_FOR_RARITY,
  OUTCOME_ORDER,
  QUEST_COMPLETE_XP,
  SKILL_CHECK_BONUS,
  XP_CAP_BY_OUTCOME,
} from "./config/rules";
import { makeCheck, pickStat } from "./checks";
import type { Rng } from "./dice";
import { startDuel } from "./duel";
import { cleanText, type PrepGmOutput } from "../gm/schema";
import {
  canUseSkill,
  computeStats,
  gainXp,
  learnNextSkill,
  learnSkillsForLevel,
  paySkill,
  restoreFully,
  tickCooldowns,
} from "./progression";
import type { PlayerState, RoomState, StoredLogEntry } from "./state";
import { applyPathEvents, checkUnlock } from "./unlocks";

export type EngineError = { error: ErrorCode; message: string };
const err = (error: ErrorCode, message: string): EngineError => ({ error, message });

/* ------------------------------- Log ------------------------------- */

export function addLog(state: RoomState, entry: Omit<StoredLogEntry, "id">): StoredLogEntry {
  const full = { ...entry, id: state.nextLogId++ };
  state.log.push(full);
  if (state.log.length > LOG_KEEP) state.log.splice(0, state.log.length - LOG_KEEP);
  return full;
}

/* ---------------------------- Beitreten ---------------------------- */

export function validateName(raw: unknown): string | null {
  const name = cleanText(raw, LIMITS.nameMaxLength).replace(/\s+/g, " ");
  return name.length >= 2 ? name : null;
}

export function createPlayer(id: string, token: string, name: string, classId: StartClassId): PlayerState {
  const cls = getClass(classId);
  const p: PlayerState = {
    id,
    token,
    name,
    startClassId: classId,
    classId,
    classHistory: [],
    level: 1,
    xp: 0,
    hp: cls.base.hp,
    mana: cls.base.mana,
    inventory: [],
    learnedSkills: [],
    legacySkills: [],
    cooldowns: {},
    paths: {},
    closedPaths: [],
    unlockedClasses: [classId],
    pendingUnlock: null,
    quests: [],
    summary: "",
    location: "Unterwegs in den Drachenlanden",
    timeOfDay: "Morgen",
    suggestions: [],
    epicItems: 0,
    knockedOutUntil: null,
    gmCalls: 0,
    lastActionAt: 0,
    ready: false,
  };
  learnSkillsForLevel(p);
  return p;
}

/**
 * Spieler betritt den Raum. Mit bekanntem Token -> Wiedereinstieg.
 * Sonst: neuer Spieler (nur in der Lobby und nur, wenn Platz frei ist).
 */
export function joinPlayer(
  state: RoomState,
  input: { token: string; name?: unknown; classId?: unknown },
  newId: string,
): { player: PlayerState; rejoined: boolean } | EngineError {
  if (typeof input.token !== "string" || input.token.length < 16 || input.token.length > 128) {
    return err("bad_request", "Ungültiges Spieler-Token.");
  }
  const existing = state.players.find((p) => p.token === input.token);
  if (existing) return { player: existing, rejoined: true };

  if (state.players.length >= LIMITS.maxPlayers) return err("room_full", "Dieser Raum ist schon voll.");
  if (state.phase !== "lobby") return err("wrong_phase", "Das Spiel hat bereits begonnen.");

  const name = validateName(input.name);
  if (!name) return err("bad_request", "Bitte gib einen Namen mit 2–24 Zeichen ein.");
  if (state.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
    return err("bad_request", "Dieser Name ist schon vergeben.");
  }
  if (!(START_CLASSES as readonly unknown[]).includes(input.classId)) {
    return err("bad_request", "Bitte wähle eine Startklasse.");
  }

  const player = createPlayer(newId, input.token, name, input.classId as StartClassId);
  state.players.push(player);
  addLog(state, { ts: Date.now(), kind: "system", text: `${name} betritt den Raum als ${getClass(player.classId).name}.`, visibleTo: "all" });
  return { player, rejoined: false };
}

/* ------------------------------ Phasen ------------------------------ */

/** Setzt "Bereit". Sind beide bereit, startet die Vorbereitung. Gibt true zurück, wenn gestartet. */
export function setReady(state: RoomState, playerId: string, ready: boolean, now: number): boolean | EngineError {
  if (state.phase !== "lobby") return err("wrong_phase", "Nur in der Lobby möglich.");
  const p = state.players.find((x) => x.id === playerId);
  if (!p) return err("not_joined", "Du bist nicht im Raum.");
  p.ready = ready;
  if (state.players.length === LIMITS.maxPlayers && state.players.every((x) => x.ready)) {
    startPrep(state, now);
    return true;
  }
  return false;
}

export function startPrep(state: RoomState, now: number): void {
  state.phase = "prep";
  state.prepEndsAt = now + (state.prepMsOverride ?? state.prepMinutes * 60_000);
  addLog(state, {
    ts: now,
    kind: "system",
    text: `Die Vorbereitung beginnt! Ihr habt ${state.prepMinutes} Minuten, um stärker zu werden. Danach kämpft ihr gegeneinander.`,
    visibleTo: "all",
  });
}

/** Ende der Vorbereitung: alle erholen sich, offene Angebote verfallen, das Duell beginnt. */
export function endPrep(state: RoomState, now: number): void {
  if (state.phase !== "prep") return;
  state.phase = "duel";
  state.prepEndsAt = null;
  for (const p of state.players) {
    p.pendingUnlock = null;
    p.knockedOutUntil = null;
    p.suggestions = [];
    restoreFully(p);
  }
  addLog(state, {
    ts: now,
    kind: "system",
    text: "Die Zeit ist um! Ein Hornstoss ruft euch in die Arena von Valdris. Das Duell beginnt.",
    visibleTo: "all",
  });
  startDuel(state, now);
}

/* ------------------------- Zug in der Vorbereitung ------------------------- */

export interface PrepTurn {
  playerId: string;
  kind: "prolog" | "action";
  text: string;
  skillId: string | null;
  check: DiceRoll | null;
  /** Zustand vor dem Zug, um bei einem KI-Fehler Kosten zurückzugeben */
  refund: { hp: number; mana: number; cooldowns: Record<string, number> };
}

export function beginPrologTurn(state: RoomState, playerId: string): PrepTurn {
  const p = state.players.find((x) => x.id === playerId)!;
  p.gmCalls++;
  state.gmCallsTotal++;
  return { playerId, kind: "prolog", text: "", skillId: null, check: null, refund: { hp: p.hp, mana: p.mana, cooldowns: { ...p.cooldowns } } };
}

/**
 * Prüft eine Spieleraktion und bereitet sie vor (Skill bezahlen, würfeln).
 * Danach ruft der Raum den Spielleiter auf und anschliessend applyPrepTurn.
 */
export function beginPrepTurn(
  state: RoomState,
  playerId: string,
  input: { text: unknown; skillId?: unknown },
  now: number,
  rng?: Rng,
): PrepTurn | EngineError {
  if (state.phase !== "prep") return err("wrong_phase", "Aktionen sind nur in der Vorbereitung möglich.");
  const p = state.players.find((x) => x.id === playerId);
  if (!p) return err("not_joined", "Du bist nicht im Raum.");
  if (p.knockedOutUntil && p.knockedOutUntil > now) return err("knocked_out", "Du bist noch bewusstlos.");
  if (now - p.lastActionAt < GM_LIMITS.minActionIntervalMs) return err("rate_limited", "Langsam, Held! Kurz durchatmen.");
  if (p.gmCalls >= GM_LIMITS.maxCallsPerPlayer || state.gmCallsTotal >= GM_LIMITS.maxCallsPerRoom) {
    return err("rate_limited", "Der Spielleiter ist erschöpft (Limit für dieses Spiel erreicht).");
  }

  const text = cleanText(input.text, LIMITS.actionMaxLength);
  if (!text) return err("bad_request", "Beschreibe, was du tun möchtest.");

  const refund = { hp: p.hp, mana: p.mana, cooldowns: { ...p.cooldowns } };
  let skillId: string | null = null;
  if (input.skillId !== undefined && input.skillId !== null && input.skillId !== "") {
    if (typeof input.skillId !== "string") return err("bad_request", "Ungültiger Skill.");
    const can = canUseSkill(p, input.skillId);
    if (!can.ok) return err("skill_unavailable", can.reason);
    skillId = input.skillId;
    paySkill(p, skillId);
  }

  const skill = skillId ? findSkill(skillId) : undefined;
  const stats = computeStats(p);
  const stat = pickStat(text, getClass(p.classId).mainStat, skill?.check);
  const modifier = stats[stat] + (skill ? SKILL_CHECK_BONUS : 0);
  const check = makeCheck(stat, modifier, rng);

  p.lastActionAt = now;
  p.gmCalls++;
  state.gmCallsTotal++;
  addLog(state, { ts: now, kind: "action", text: skill ? `${text} [${skill.name}]` : text, playerId, visibleTo: playerId });
  addLog(state, { ts: now, kind: "dice", text: check.label, playerId, dice: check, visibleTo: playerId });
  return { playerId, kind: "action", text, skillId, check, refund };
}

/** KI ist ausgefallen: Kosten zurückgeben, Hinweis loggen. */
export function failPrepTurn(state: RoomState, turn: PrepTurn, now: number): void {
  const p = state.players.find((x) => x.id === turn.playerId);
  if (!p) return;
  p.hp = turn.refund.hp;
  p.mana = turn.refund.mana;
  p.cooldowns = turn.refund.cooldowns;
  addLog(state, {
    ts: now,
    kind: "system",
    text: "Der Spielleiter ringt um Worte… Versuche es gleich noch einmal (deine Kosten wurden erstattet).",
    playerId: p.id,
    visibleTo: p.id,
  });
}

export interface ApplyResult {
  unlockedClassId: string | null;
  levelsGained: number;
  knockedOut: boolean;
}

function atLeast(outcome: DiceRoll["outcome"], min: DiceRoll["outcome"]): boolean {
  return OUTCOME_ORDER.indexOf(outcome) >= OUTCOME_ORDER.indexOf(min);
}

/**
 * Wendet den (bereits bereinigten) Vorschlag des Spielleiters an.
 * Hier stecken alle Spielregeln/Obergrenzen: Die KI schlägt vor, der Worker entscheidet.
 */
export function applyPrepTurn(state: RoomState, turn: PrepTurn, gm: PrepGmOutput, now: number): ApplyResult {
  const p = state.players.find((x) => x.id === turn.playerId);
  if (!p) return { unlockedClassId: null, levelsGained: 0, knockedOut: false };
  const isProlog = turn.kind === "prolog";
  const outcome = turn.check?.outcome ?? "knapp";

  // 1) Erzählung zuerst ins Log (nur für diesen Spieler sichtbar)
  addLog(state, { ts: now, kind: "narration", text: gm.narration, playerId: p.id, visibleTo: p.id });

  // 2) LP / Mana – begrenzt auf ±35 % des Maximums; im Prolog keine Änderung
  if (!isProlog) {
    const s = computeStats(p);
    const clamp = (v: number, max: number) => {
      const lim = Math.ceil(max * MAX_RESOURCE_DELTA_RATIO);
      return Math.max(-lim, Math.min(lim, v));
    };
    p.hp = Math.min(s.maxHp, p.hp + clamp(gm.hpDelta, s.maxHp));
    p.mana = Math.max(0, Math.min(s.maxMana, p.mana + clamp(gm.manaDelta, s.maxMana)));
  }

  // 3) Gegenstände
  if (!isProlog) {
    for (const item of gm.newItems.slice(0, MAX_NEW_ITEMS_PER_TURN)) {
      if (!atLeast(outcome, MIN_OUTCOME_FOR_RARITY[item.rarity])) continue;
      if (item.rarity === "episch" && p.epicItems >= MAX_EPIC_ITEMS_PER_GAME) continue;
      if (item.rarity === "episch") p.epicItems++;
      const existing = p.inventory.find((i) => i.kind === "trank" && item.kind === "trank" && i.rarity === item.rarity && i.name === item.name);
      if (existing) existing.qty++;
      else p.inventory.push({ id: `i${state.nextItemId++}`, name: item.name, kind: item.kind, rarity: item.rarity, stat: item.stat, qty: 1 });
    }
    p.inventory = p.inventory.filter((i) => !gm.removedItemIds.includes(i.id));
  }

  // 4) Quests: Abschluss gibt feste XP + nächsten Skill (vom Worker, nicht von der KI)
  let questXp = 0;
  for (const upd of gm.questUpdates) {
    const q = p.quests.find((x) => x.id === upd.id && x.status === "aktiv");
    if (!q) continue;
    q.status = upd.status;
    if (upd.status === "erfuellt") {
      questXp += QUEST_COMPLETE_XP;
      const skillId = learnNextSkill(p);
      const skill = skillId ? findSkill(skillId) : undefined;
      addLog(state, {
        ts: now,
        kind: "system",
        text: `Quest erfüllt: ${q.title} (+${QUEST_COMPLETE_XP} XP${skill ? `, neuer Skill: ${skill.name}` : ""})`,
        playerId: p.id,
        visibleTo: p.id,
      });
    }
  }
  const active = () => p.quests.filter((q) => q.status === "aktiv").length;
  for (const nq of gm.newQuests.slice(0, 1)) {
    if (active() >= MAX_ACTIVE_QUESTS) break;
    p.quests.push({ id: `q${state.nextQuestId++}`, title: nq.title, description: nq.description, status: "aktiv" });
  }

  // 5) XP – gedeckelt nach Würfelergebnis
  const xp = isProlog ? 0 : Math.max(0, Math.min(XP_CAP_BY_OUTCOME[outcome], gm.xp));
  const xpRes = gainXp(p, xp + questXp);
  if (xpRes.levelsGained > 0) {
    const names = xpRes.newSkills.map((id) => findSkill(id)?.name).filter(Boolean);
    addLog(state, {
      ts: now,
      kind: "system",
      text: `Stufenaufstieg! Du bist jetzt Stufe ${p.level}.${names.length ? ` Neu: ${names.join(", ")}.` : ""}`,
      playerId: p.id,
      visibleTo: p.id,
    });
  }

  // 6) NPCs
  for (const n of gm.npcs) {
    const existing = state.npcs.find((x) => x.name.toLowerCase() === n.name.toLowerCase());
    if (existing) {
      if (n.note) existing.note = n.note;
      if (!existing.knownBy.includes(p.id)) existing.knownBy.push(p.id);
    } else if (state.npcs.length < 40) {
      state.npcs.push({ name: n.name, note: n.note, knownBy: [p.id] });
    }
  }

  // 7) Ort, Zeit, Zusammenfassung, Vorschläge
  if (gm.location) p.location = gm.location;
  if (gm.timeOfDay) p.timeOfDay = gm.timeOfDay;
  if (gm.summary) p.summary = gm.summary;
  p.suggestions = gm.suggestions;

  // 8) Versteckte Pfade – nur bei echten Aktionen
  let unlockedClassId: string | null = null;
  if (!isProlog) {
    applyPathEvents(p, gm.pathEvents);
    unlockedClassId = checkUnlock(p);
  }

  // 9) Bewusstlos?
  let knockedOut = false;
  if (p.hp <= 0) {
    knockedOut = true;
    const s = computeStats({ ...p, hp: Infinity });
    p.hp = Math.ceil(s.maxHp / 2);
    p.knockedOutUntil = now + KNOCKOUT_MS;
    addLog(state, {
      ts: now,
      kind: "system",
      text: "Dir wird schwarz vor Augen… Du bist für eine Minute bewusstlos und kommst mit halber Lebenskraft wieder zu dir.",
      playerId: p.id,
      visibleTo: p.id,
    });
  }

  // 10) Cooldowns laufen pro eigenem Zug ab
  if (!isProlog) tickCooldowns(p);

  return { unlockedClassId, levelsGained: xpRes.levelsGained, knockedOut };
}
