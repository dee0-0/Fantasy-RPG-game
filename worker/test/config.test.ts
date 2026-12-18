import { describe, expect, it } from "vitest";
import { START_CLASSES } from "@rpg/shared";
import { CLASSES } from "../src/game/config/classes";
import { PATH_IDS, UNLOCK_RULES } from "../src/game/config/paths";
import { MAX_LEVEL } from "../src/game/config/rules";

describe("Klassen-Konfiguration", () => {
  it("hat genau die 4 Startklassen als nicht versteckt", () => {
    expect(CLASSES.filter((c) => !c.hidden).map((c) => c.id).sort()).toEqual([...START_CLASSES].sort());
  });

  it("jede Klasse hat 5–6 Skills mit eindeutigen IDs", () => {
    const ids = new Set<string>();
    for (const c of CLASSES) {
      expect(c.skills.length).toBeGreaterThanOrEqual(5);
      expect(c.skills.length).toBeLessThanOrEqual(6);
      expect(c.skills.filter((s) => s.unlockLevel === 1).length).toBeGreaterThanOrEqual(1);
      for (const s of c.skills) {
        expect(ids.has(s.id), s.id).toBe(false);
        ids.add(s.id);
        expect(s.unlockLevel).toBeLessThanOrEqual(MAX_LEVEL);
        expect(s.effects.length).toBeGreaterThan(0);
      }
    }
  });

  it("jede versteckte Klasse hat genau eine Freischalt-Regel aus Startklassen", () => {
    for (const c of CLASSES.filter((x) => x.hidden)) {
      const rules = UNLOCK_RULES.filter((r) => r.classId === c.id);
      expect(rules, c.id).toHaveLength(1);
      for (const from of rules[0]!.fromClasses) expect(START_CLASSES).toContain(from);
      expect(PATH_IDS).toContain(rules[0]!.path);
    }
  });

  it("Nekromantie und heiliger Pfad schliessen sich gegenseitig aus", () => {
    const necro = UNLOCK_RULES.find((r) => r.classId === "nekromant")!;
    const holy = UNLOCK_RULES.find((r) => r.classId === "lichtgeweihter")!;
    expect(necro.closesPaths).toContain("holy");
    expect(holy.closesPaths).toContain("necro");
  });
});
