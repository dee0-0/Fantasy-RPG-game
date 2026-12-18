/**
 * Balance-Simulation: lässt jede Klasse 100× gegen jede andere kämpfen
 * (Stufe 1 und 3, einfache Kampf-KI) und zeigt die Siegquoten.
 * Ausführen: npm run balance -w worker
 */
import { it } from "vitest";
import { CLASSES } from "../src/game/config/classes";
import { beginNextRound, resolveRound, submitDuelAction } from "../src/game/duel";
import { createPlayer, endPrep, startPrep } from "../src/game/engine";
import { canUseSkill, computeStats, gainXp, switchClass } from "../src/game/progression";
import { findSkill } from "../src/game/config/classes";
import { createRoomState } from "../src/game/state";

function sim(c1: string, c2: string, level_xp: number) {
  const s = createRoomState("ABCDEF", 15, 0);
  const a = createPlayer("p1", "t".repeat(20), "A", "krieger");
  const b = createPlayer("p2", "u".repeat(20), "B", "krieger");
  for (const [p, c] of [[a, c1], [b, c2]] as const) { gainXp(p, level_xp); if (c !== "krieger") switchClass(p, c); }
  s.players.push(a, b);
  startPrep(s, 0); endPrep(s, 0);
  let rounds = 0;
  while (s.phase === "duel" && rounds < 20) {
    for (const p of s.players) {
      // "Vernünftige" KI: heilen wenn verletzt, Schutz wenn keiner aktiv, sonst stärkster Angriff
      const usable = p.learnedSkills.filter((id) => canUseSkill(p, id).ok).map((id) => findSkill(id)!);
      const hpRatio = p.hp / computeStats({ ...p, hp: Infinity }).maxHp;
      const has = (k: string) => (s.duel!.effects[p.id] ?? []).some((e) => e.kind === k);
      const heal = usable.find((sk) => sk.effects.some((e) => e.kind === "heal"));
      const guard = usable.find((sk) => sk.effects.some((e) => e.kind === "shield" || e.kind === "dodge"));
      const offensive = usable
        .filter((sk) => sk.effects.some((e) => e.kind === "damage" || e.kind === "dot" || e.kind === "summon" || e.kind === "stun"))
        .sort((x, y) => y.manaCost - x.manaCost);
      let pick = heal && hpRatio < 0.5 ? heal : guard && !has("shield") && !has("dodge") && Math.random() < 0.35 ? guard : offensive[0];
      if (!pick && usable.length) pick = usable[0];
      if (pick && Math.random() < 0.85) submitDuelAction(s, p.id, { kind: "skill", skillId: pick.id });
      else submitDuelAction(s, p.id, { kind: "angriff" });
    }
    resolveRound(s); rounds++;
    if (s.phase === "duel") beginNextRound(s, 0);
  }
  return { winner: s.winnerId === "p1" ? c1 : s.winnerId === "p2" ? c2 : null, rounds };
}

it("Simulation", () => {
  for (const xp of [0, 160]) {
    const ids = CLASSES.map((c) => c.id);
    const wins: Record<string, number> = {}; const games: Record<string, number> = {};
    let totalRounds = 0, n = 0, draws = 0;
    for (const c1 of ids) for (const c2 of ids) {
      if (c1 === c2) continue;
      for (let i = 0; i < 100; i++) {
        const r = sim(c1, c2, xp);
        games[c1] = (games[c1] ?? 0) + 1; games[c2] = (games[c2] ?? 0) + 1;
        if (r.winner) wins[r.winner] = (wins[r.winner] ?? 0) + 1; else draws++;
        totalRounds += r.rounds; n++;
      }
    }
    console.log(`\nStufe ${xp ? 3 : 1}: Ø Runden ${(totalRounds / n).toFixed(1)}, Unentschieden ${(100 * draws / n).toFixed(1)}%`);
    for (const id of ids.sort((x, y) => wins[y]! / games[y]! - wins[x]! / games[x]!)) console.log(`  ${id.padEnd(16)} ${(100 * (wins[id] ?? 0) / games[id]!).toFixed(0)}%`);
  }
}, 120000);
