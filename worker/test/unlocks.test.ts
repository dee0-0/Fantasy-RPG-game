import { describe, expect, it } from "vitest";
import { createPlayer } from "../src/game/engine";
import { gainXp } from "../src/game/progression";
import { applyPathEvents, checkUnlock, eligiblePaths, resolveUnlockChoice } from "../src/game/unlocks";

const mage = () => {
  const p = createPlayer("p1", "t".repeat(20), "Dee", "magier");
  gainXp(p, 60); // Stufe 2 (Mindeststufe für Freischaltungen)
  return p;
};

describe("Pfad-Zähler", () => {
  it("zeigt nur Pfade, die zur Klasse passen", () => {
    expect(eligiblePaths(mage()).sort()).toEqual(["necro", "rune", "storm"]);
    expect(eligiblePaths(createPlayer("x", "t".repeat(20), "Kim", "krieger")).sort()).toEqual(["dragon", "holy", "storm"]);
  });

  it("begrenzt das Delta pro Zug auf ±1", () => {
    const p = mage();
    applyPathEvents(p, [{ path: "necro", delta: 50, reason: "KI übertreibt" }]);
    expect(p.paths.necro).toBe(1);
  });

  it("ignoriert unbekannte und unpassende Pfade", () => {
    const p = mage();
    const applied = applyPathEvents(p, [
      { path: "hack", delta: 1, reason: "" },
      { path: "dragon", delta: 1, reason: "Magier kann kein Drachenreiter werden" },
    ]);
    expect(applied).toEqual([]);
    expect(p.paths).toEqual({});
  });

  it("zählt denselben Pfad nur einmal pro Zug und höchstens 2 Ereignisse", () => {
    const p = mage();
    const applied = applyPathEvents(p, [
      { path: "necro", delta: 1, reason: "" },
      { path: "necro", delta: 1, reason: "" },
      { path: "rune", delta: 1, reason: "" },
      { path: "storm", delta: 1, reason: "" },
    ]);
    expect(applied.map((a) => a.path)).toEqual(["necro", "rune"]);
  });

  it("geht nicht unter 0", () => {
    const p = mage();
    applyPathEvents(p, [{ path: "necro", delta: -1, reason: "" }]);
    expect(p.paths.necro).toBe(0);
  });
});

describe("Freischaltung", () => {
  it("schaltet erst bei erreichter Schwelle frei", () => {
    const p = mage();
    for (let i = 0; i < 2; i++) applyPathEvents(p, [{ path: "necro", delta: 1, reason: "" }]);
    expect(checkUnlock(p)).toBeNull();
    applyPathEvents(p, [{ path: "necro", delta: 1, reason: "" }]);
    expect(checkUnlock(p)).toBe("nekromant");
    expect(p.pendingUnlock).toBe("nekromant");
    expect(p.unlockedClasses).toContain("nekromant");
  });

  it("verlangt die Mindeststufe", () => {
    const p = createPlayer("p1", "t".repeat(20), "Dee", "magier"); // Stufe 1
    p.paths.necro = 5;
    expect(checkUnlock(p)).toBeNull();
  });

  it("Nekromantie verschliesst den heiligen Pfad dauerhaft", () => {
    const p = createPlayer("p1", "t".repeat(20), "Lia", "heiler");
    gainXp(p, 60);
    p.paths.necro = 3;
    expect(checkUnlock(p)).toBe("nekromant");
    expect(p.closedPaths).toContain("holy");
    resolveUnlockChoice(p, "nekromant", false); // abgelehnt – Pfad bleibt trotzdem zu
    expect(eligiblePaths(p)).not.toContain("holy");
    p.paths.holy = 10;
    expect(checkUnlock(p)).toBeNull();
  });

  it("Annehmen wechselt die Klasse, Ablehnen nicht", () => {
    const a = mage();
    a.paths.rune = 3;
    checkUnlock(a);
    expect(resolveUnlockChoice(a, "runenmeister", true)).toMatchObject({ ok: true, switched: true });
    expect(a.classId).toBe("runenmeister");

    const b = mage();
    b.paths.rune = 3;
    checkUnlock(b);
    expect(resolveUnlockChoice(b, "runenmeister", false)).toMatchObject({ ok: true, switched: false });
    expect(b.classId).toBe("magier");
    expect(b.pendingUnlock).toBeNull();
  });

  it("eine nicht freigeschaltete Klasse kann man nicht wählen", () => {
    expect(resolveUnlockChoice(mage(), "drachenreiter", true).ok).toBe(false);
  });
});
