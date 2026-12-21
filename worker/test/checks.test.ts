import { describe, expect, it } from "vitest";
import { makeCheck, outcomeFor, pickStat } from "../src/game/checks";
import { fixedRolls, roll } from "../src/game/dice";

describe("Würfel", () => {
  it("bleibt immer im Bereich 1..20", () => {
    for (let i = 0; i < 500; i++) {
      const r = roll(20);
      expect(r).toBeGreaterThanOrEqual(1);
      expect(r).toBeLessThanOrEqual(20);
    }
  });

  it("liefert mit fixedRolls genau die gewünschten Werte", () => {
    const rng = fixedRolls([1, 7, 20]);
    expect([roll(20, rng), roll(20, rng), roll(20, rng)]).toEqual([1, 7, 20]);
  });
});

describe("Probe: welcher Wert zählt?", () => {
  it("erkennt Schlüsselwörter am Wortanfang", () => {
    expect(pickStat("Ich schleiche mich an der Wache vorbei", "str")).toBe("dex");
    expect(pickStat("Ich lese das alte Buch", "str")).toBe("int");
    expect(pickStat("Ich greife den Ork an", "int")).toBe("str");
  });

  it("verwechselt keine Wortteile (springe ≠ ring, Haus ≠ hauen)", () => {
    expect(pickStat("Ich springe über den Bach", "int")).toBe("dex");
    expect(pickStat("Ich gehe ins Haus", "int")).toBe("int");
  });

  it("nimmt sonst den Hauptwert der Klasse", () => {
    expect(pickStat("Ich warte ab", "int")).toBe("int");
  });

  it("ein Skill gibt den Wert immer vor", () => {
    expect(pickStat("Ich schleiche", "str", "int")).toBe("int");
  });
});

describe("Ergebnis-Stufen", () => {
  it("natürliche 1 ist immer Patzer, natürliche 20 immer Triumph", () => {
    expect(outcomeFor(1, 30)).toBe("patzer");
    expect(outcomeFor(20, 5)).toBe("triumph");
  });

  it("stuft nach Gesamtwert ein", () => {
    expect(outcomeFor(5, 9)).toBe("misslungen");
    expect(outcomeFor(8, 10)).toBe("knapp");
    expect(outcomeFor(12, 15)).toBe("erfolg");
    expect(outcomeFor(17, 20)).toBe("triumph");
  });

  it("makeCheck rechnet Wurf + Modifikator", () => {
    const c = makeCheck("dex", 3, fixedRolls([11]));
    expect(c).toMatchObject({ roll: 11, modifier: 3, total: 14, outcome: "knapp", label: "Geschick-Probe" });
  });
});
