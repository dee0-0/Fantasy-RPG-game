import { describe, expect, it } from "vitest";
import { fixedRolls } from "../src/game/dice";
import {
  applyPrepTurn,
  beginPrepTurn,
  beginPrologTurn,
  endPrep,
  failPrepTurn,
  joinPlayer,
  setReady,
  type PrepTurn,
} from "../src/game/engine";
import { computeStats } from "../src/game/progression";
import { createRoomState } from "../src/game/state";
import { NOW, TOKEN_A, gmOutput, makeRoom } from "./helpers";

const p1 = (s: ReturnType<typeof makeRoom>) => s.players[0]!;

/** Startet einen Zug mit festem Würfelwurf (die Testuhr läuft pro Zug 10 s weiter). */
let clock = NOW;
function turnWith(state: ReturnType<typeof makeRoom>, roll: number, text = "Ich untersuche die Höhle"): PrepTurn {
  clock += 10_000;
  const t = beginPrepTurn(state, "p1", { text }, clock, fixedRolls([roll]));
  if ("error" in t) throw new Error(t.message);
  return t;
}

describe("Beitreten", () => {
  it("lässt maximal 2 Spieler hinein", () => {
    const s = makeRoom();
    const r = joinPlayer(s, { token: "token-cccccccccccccccc", name: "Max", classId: "schurke" }, "p3");
    expect(r).toMatchObject({ error: "room_full" });
  });

  it("erkennt einen Spieler am Token wieder (Reconnect)", () => {
    const s = makeRoom({ prep: true });
    const r = joinPlayer(s, { token: TOKEN_A }, "neu");
    expect(r).toMatchObject({ rejoined: true });
    if (!("error" in r)) expect(r.player.id).toBe("p1");
  });

  it("prüft Name und Startklasse", () => {
    const s = createRoomState("ABCDEF", 15, NOW);
    expect(joinPlayer(s, { token: TOKEN_A, name: "X", classId: "magier" }, "p1")).toMatchObject({ error: "bad_request" });
    expect(joinPlayer(s, { token: TOKEN_A, name: "Dee", classId: "nekromant" }, "p1")).toMatchObject({ error: "bad_request" });
    expect(joinPlayer(s, { token: "kurz", name: "Dee", classId: "magier" }, "p1")).toMatchObject({ error: "bad_request" });
  });
});

describe("Phasen", () => {
  it("startet die Vorbereitung erst, wenn beide bereit sind", () => {
    const s = makeRoom();
    expect(setReady(s, "p1", true, NOW)).toBe(false);
    expect(s.phase).toBe("lobby");
    expect(setReady(s, "p2", true, NOW)).toBe(true);
    expect(s.phase).toBe("prep");
    expect(s.prepEndsAt).toBe(NOW + 15 * 60_000);
  });

  it("vor dem Duell: volle Erholung, offene Angebote verfallen", () => {
    const s = makeRoom({ prep: true });
    p1(s).hp = 1;
    p1(s).pendingUnlock = "nekromant";
    endPrep(s, NOW);
    expect(s.phase).toBe("duel");
    expect(p1(s).hp).toBe(computeStats(p1(s)).maxHp);
    expect(p1(s).pendingUnlock).toBeNull();
  });
});

describe("Zug beginnen", () => {
  it("geht nur in der Vorbereitung", () => {
    expect(beginPrepTurn(makeRoom(), "p1", { text: "Hallo" }, NOW)).toMatchObject({ error: "wrong_phase" });
  });

  it("hat ein Rate-Limit pro Spieler", () => {
    const s = makeRoom({ prep: true });
    turnWith(s, 10);
    expect(beginPrepTurn(s, "p1", { text: "Nochmal" }, clock + 500)).toMatchObject({ error: "rate_limited" });
  });

  it("prüft und bezahlt Skills", () => {
    const s = makeRoom({ prep: true });
    expect(beginPrepTurn(s, "p1", { text: "x", skillId: "krieger_hieb" }, NOW)).toMatchObject({ error: "skill_unavailable" });
    const manaBefore = p1(s).mana;
    const t = beginPrepTurn(s, "p1", { text: "Ich schleudere Feuer", skillId: "magier_feuerball" }, NOW, fixedRolls([10]));
    expect("error" in t).toBe(false);
    expect(p1(s).mana).toBe(manaBefore - 5);
    if (!("error" in t)) expect(t.check?.label).toBe("Intellekt-Probe");
  });

  it("erstattet Kosten, wenn der Spielleiter ausfällt", () => {
    const s = makeRoom({ prep: true });
    const manaBefore = p1(s).mana;
    const t = beginPrepTurn(s, "p1", { text: "Feuer!", skillId: "magier_feuerball" }, NOW);
    if ("error" in t) throw new Error();
    failPrepTurn(s, t, NOW);
    expect(p1(s).mana).toBe(manaBefore);
    expect(p1(s).cooldowns).toEqual({});
  });
});

describe("KI-Vorschlag anwenden: Worker begrenzt", () => {
  it("deckelt XP nach Würfelergebnis", () => {
    const s = makeRoom({ prep: true });
    applyPrepTurn(s, turnWith(s, 2), gmOutput({ xp: 999 }), NOW); // 2+3 = misslungen -> max 15
    expect(p1(s).xp).toBe(15);
  });

  it("begrenzt Schaden auf 35 % der max. LP pro Zug", () => {
    const s = makeRoom({ prep: true });
    const max = computeStats(p1(s)).maxHp;
    applyPrepTurn(s, turnWith(s, 10), gmOutput({ hpDelta: -1000 }), NOW);
    expect(p1(s).hp).toBe(max - Math.ceil(max * 0.35));
  });

  it("epische Gegenstände nur bei Triumph", () => {
    const s = makeRoom({ prep: true });
    const epic = { name: "Drachenzahn", kind: "waffe" as const, rarity: "episch" as const, stat: "int" as const };
    applyPrepTurn(s, turnWith(s, 12), gmOutput({ newItems: [epic] }), NOW); // erfolg
    expect(p1(s).inventory).toHaveLength(0);
    applyPrepTurn(s, turnWith(s, 20, "Ich durchsuche den Hort"), gmOutput({ newItems: [epic] }), NOW);
    expect(p1(s).inventory).toHaveLength(1);
  });

  it("höchstens ein neuer Gegenstand pro Zug", () => {
    const s = makeRoom({ prep: true });
    const item = { name: "Trank", kind: "trank" as const, rarity: "gewoehnlich" as const, stat: null };
    applyPrepTurn(s, turnWith(s, 15), gmOutput({ newItems: [item, { ...item, name: "Trank 2" }] }), NOW);
    expect(p1(s).inventory).toHaveLength(1);
  });

  it("Quest-Abschluss: feste XP und ein neuer Skill vom Worker", () => {
    const s = makeRoom({ prep: true });
    applyPrepTurn(s, beginPrologTurn(s, "p1"), gmOutput({ newQuests: [{ title: "Die Glocke", description: "…" }] }), NOW);
    const q = p1(s).quests[0]!;
    applyPrepTurn(s, turnWith(s, 15), gmOutput({ questUpdates: [{ id: q.id, status: "erfuellt" }] }), NOW);
    expect(p1(s).quests[0]!.status).toBe("erfuellt");
    expect(p1(s).xp).toBe(40);
    expect(p1(s).learnedSkills).toContain("magier_frostlanze");
  });

  it("fremde oder erfundene Quest-IDs werden ignoriert", () => {
    const s = makeRoom({ prep: true });
    applyPrepTurn(s, turnWith(s, 15), gmOutput({ questUpdates: [{ id: "q999", status: "erfuellt" }] }), NOW);
    expect(p1(s).xp).toBe(0);
  });

  it("Prolog gibt keine Belohnungen, nur eine Start-Quest", () => {
    const s = makeRoom({ prep: true });
    applyPrepTurn(
      s,
      beginPrologTurn(s, "p1"),
      gmOutput({ xp: 45, hpDelta: -10, pathEvents: [{ path: "necro", delta: 1, reason: "" }], newQuests: [{ title: "Start", description: "" }] }),
      NOW,
    );
    expect(p1(s).xp).toBe(0);
    expect(p1(s).hp).toBe(computeStats(p1(s)).maxHp);
    expect(p1(s).paths).toEqual({});
    expect(p1(s).quests).toHaveLength(1);
  });

  it("bei 0 LP: bewusstlos statt tot", () => {
    const s = makeRoom({ prep: true });
    p1(s).hp = 3;
    const t = turnWith(s, 1);
    const res = applyPrepTurn(s, t, gmOutput({ hpDelta: -10 }), clock);
    expect(res.knockedOut).toBe(true);
    expect(p1(s).hp).toBeGreaterThan(0);
    expect(beginPrepTurn(s, "p1", { text: "Aufstehen" }, clock + 30_000)).toMatchObject({ error: "knocked_out" });
    expect(beginPrepTurn(s, "p1", { text: "Aufstehen" }, clock + 61_000)).not.toHaveProperty("error");
  });

  it("die Erzählung ist nur für den eigenen Spieler sichtbar", () => {
    const s = makeRoom({ prep: true });
    applyPrepTurn(s, turnWith(s, 10), gmOutput({ narration: "Geheime Gruft" }), NOW);
    expect(s.log.find((e) => e.text === "Geheime Gruft")?.visibleTo).toBe("p1");
  });
});
