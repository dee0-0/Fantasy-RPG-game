import { describe, expect, it } from "vitest";
import { createPlayer } from "../src/game/engine";
import {
  canUseSkill,
  computeStats,
  gainXp,
  levelForXp,
  paySkill,
  switchClass,
  tickCooldowns,
} from "../src/game/progression";

const mage = () => createPlayer("p1", "t".repeat(20), "Dee", "magier");

describe("Stufen & Skills", () => {
  it("berechnet die Stufe aus den XP", () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(59)).toBe(1);
    expect(levelForXp(60)).toBe(2);
    expect(levelForXp(99999)).toBe(6);
  });

  it("startet mit den Stufe-1-Skills", () => {
    expect(mage().learnedSkills).toEqual(["magier_feuerball", "magier_arkanschild"]);
  });

  it("lernt beim Aufstieg neue Skills und heilt voll", () => {
    const p = mage();
    p.hp = 1;
    const res = gainXp(p, 160);
    expect(p.level).toBe(3);
    expect(res.newSkills).toEqual(["magier_frostlanze", "magier_manafluss"]);
    expect(p.hp).toBe(computeStats(p).maxHp);
  });
});

describe("Ausrüstung", () => {
  it("zählt pro Art nur den besten Gegenstand (kein Stapeln)", () => {
    const p = mage();
    const base = computeStats(p).int;
    p.inventory.push({ id: "i1", name: "Stab", kind: "waffe", rarity: "selten", stat: "int", qty: 1 });
    p.inventory.push({ id: "i2", name: "Stab 2", kind: "waffe", rarity: "selten", stat: "int", qty: 1 });
    p.inventory.push({ id: "i3", name: "Zweig", kind: "waffe", rarity: "gewoehnlich", stat: "int", qty: 1 });
    expect(computeStats(p).int).toBe(base + 2);
  });
});

describe("Skill-Prüfung (Besitz, Ressourcen, Cooldown)", () => {
  it("lehnt fremde Skills ab", () => {
    expect(canUseSkill(mage(), "krieger_hieb").ok).toBe(false);
    expect(canUseSkill(mage(), "gibt_es_nicht").ok).toBe(false);
  });

  it("lehnt ab bei zu wenig Mana", () => {
    const p = mage();
    p.mana = 2;
    expect(canUseSkill(p, "magier_feuerball").ok).toBe(false);
  });

  it("setzt Cooldown und zählt ihn pro Zug herunter", () => {
    const p = mage();
    expect(canUseSkill(p, "magier_arkanschild").ok).toBe(true); // Cooldown 3
    paySkill(p, "magier_arkanschild");
    tickCooldowns(p); // Ende des Zuges, in dem er benutzt wurde
    expect(p.cooldowns["magier_arkanschild"]).toBe(3);
    expect(canUseSkill(p, "magier_arkanschild").ok).toBe(false);
    tickCooldowns(p);
    tickCooldowns(p);
    tickCooldowns(p);
    expect(canUseSkill(p, "magier_arkanschild").ok).toBe(true);
  });
});

describe("Klassenwechsel", () => {
  it("behält genau einen Skill der alten Klasse als Erbe", () => {
    const p = mage();
    gainXp(p, 160); // Stufe 3
    const { keptSkill } = switchClass(p, "nekromant");
    expect(keptSkill).toBe("magier_manafluss"); // stärkster gelernter
    expect(p.legacySkills).toEqual(["magier_manafluss"]);
    expect(p.learnedSkills.every((id) => id.startsWith("nekro_"))).toBe(true);
    expect(p.classHistory).toEqual(["magier"]);
  });

  it("überträgt LP anteilig", () => {
    const p = mage();
    p.hp = Math.floor(computeStats(p).maxHp / 2);
    switchClass(p, "runenmeister");
    const s = computeStats(p);
    expect(p.hp / s.maxHp).toBeCloseTo(0.5, 1);
  });
});
