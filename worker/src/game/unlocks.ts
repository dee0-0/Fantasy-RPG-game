import { getClass } from "./config/classes";
import { MAX_PATH_DELTA_PER_TURN, MAX_PATH_EVENTS_PER_TURN, UNLOCK_RULES, isPathId } from "./config/paths";
import type { PathId, UnlockRule } from "./config/types";
import { switchClass } from "./progression";
import type { PlayerState } from "./state";

/**
 * Freischaltung versteckter Klassen. Ablauf:
 *   1. KI schlägt pathEvents vor        (z. B. { path: "necro", delta: 1 })
 *   2. applyPathEvents prüft & begrenzt (erlaubter Pfad? max. Delta? Pfad offen?)
 *   3. checkUnlock entscheidet          (Schwelle erreicht? Stufe? Ausgangsklasse?)
 *   4. Spieler nimmt an oder lehnt ab   (resolveUnlockChoice)
 * Die KI kann an keiner Stelle selbst freischalten.
 */

export interface PathEventProposal {
  path: string;
  delta: number;
  reason: string;
}

/** Pfade, die für diesen Spieler (mit seiner aktuellen Klasse) überhaupt zählen. */
export function eligiblePaths(p: PlayerState): PathId[] {
  const out = new Set<PathId>();
  for (const rule of UNLOCK_RULES) {
    if (p.unlockedClasses.includes(rule.classId)) continue;
    if (p.closedPaths.includes(rule.path)) continue;
    if (!rule.fromClasses.includes(p.classId)) continue;
    out.add(rule.path);
  }
  return [...out];
}

/** Wendet KI-Vorschläge an. Gibt die tatsächlich angewendeten Änderungen zurück. */
export function applyPathEvents(p: PlayerState, proposals: PathEventProposal[]): { path: PathId; delta: number }[] {
  const allowed = eligiblePaths(p);
  const applied: { path: PathId; delta: number }[] = [];
  const seen = new Set<string>();

  for (const ev of proposals) {
    if (applied.length >= MAX_PATH_EVENTS_PER_TURN) break;
    if (!isPathId(ev.path) || seen.has(ev.path)) continue;
    seen.add(ev.path);
    if (!allowed.includes(ev.path)) continue;
    if (!Number.isFinite(ev.delta)) continue;
    const delta = Math.max(-MAX_PATH_DELTA_PER_TURN, Math.min(MAX_PATH_DELTA_PER_TURN, Math.round(ev.delta)));
    if (delta === 0) continue;
    const current = p.paths[ev.path] ?? 0;
    p.paths[ev.path] = Math.max(0, current + delta);
    applied.push({ path: ev.path, delta });
  }
  return applied;
}

function ruleMet(p: PlayerState, rule: UnlockRule): boolean {
  return (
    rule.fromClasses.includes(p.classId) &&
    !p.unlockedClasses.includes(rule.classId) &&
    !p.closedPaths.includes(rule.path) &&
    p.level >= rule.minLevel &&
    (p.paths[rule.path] ?? 0) >= rule.threshold
  );
}

/**
 * Prüft, ob eine Bedingung erfüllt ist. Wenn ja: Klasse freischalten,
 * ausschliessende Pfade schliessen und ein Angebot (pendingUnlock) setzen.
 * Gibt die freigeschaltete Klassen-ID zurück, sonst null.
 */
export function checkUnlock(p: PlayerState): string | null {
  if (p.pendingUnlock) return null; // erst das offene Angebot klären
  const rule = UNLOCK_RULES.find((r) => ruleMet(p, r));
  if (!rule) return null;

  p.unlockedClasses.push(rule.classId);
  for (const closed of rule.closesPaths) {
    if (!p.closedPaths.includes(closed)) p.closedPaths.push(closed);
  }
  p.pendingUnlock = rule.classId;
  return rule.classId;
}

export type UnlockChoiceResult =
  | { ok: true; switched: boolean; keptSkill: string | null }
  | { ok: false; reason: string };

/**
 * Spieler entscheidet über eine Klasse. Abgelehnte Klassen bleiben
 * freigeschaltet und können später in der Vorbereitung noch gewählt werden.
 */
export function resolveUnlockChoice(p: PlayerState, classId: string, accept: boolean): UnlockChoiceResult {
  if (!p.unlockedClasses.includes(classId)) return { ok: false, reason: "Diese Klasse ist nicht freigeschaltet." };
  if (p.pendingUnlock === classId) p.pendingUnlock = null;
  if (!accept) return { ok: true, switched: false, keptSkill: null };
  if (p.classId === classId) return { ok: true, switched: false, keptSkill: null };
  getClass(classId); // wirft bei unbekannter Klasse
  const { keptSkill } = switchClass(p, classId);
  return { ok: true, switched: true, keptSkill };
}
