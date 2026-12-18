import { describe, expect, it } from "vitest";
import { formatCountdown, formatDice, percent, reconnectDelay } from "../src/lib/format";
import { hashForRoom, roomCodeFromHash, shareLink } from "../src/lib/route";
import { getOrCreateToken, hasJoined, markJoined, type KeyValueStore } from "../src/lib/storage";

function fakeStore(): KeyValueStore {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

describe("Formatierung", () => {
  it("Countdown", () => {
    expect(formatCountdown(125_000)).toBe("2:05");
    expect(formatCountdown(900_000)).toBe("15:00");
    expect(formatCountdown(-5)).toBe("0:00");
    expect(formatCountdown(500)).toBe("0:01"); // aufrunden: nicht "0:00" anzeigen, solange Zeit übrig ist
  });

  it("Würfel", () => {
    expect(formatDice({ label: "x", die: 20, roll: 14, modifier: 3, total: 17, outcome: "erfolg" })).toBe("W20: 14 + 3 = 17 → Erfolg");
    expect(formatDice({ label: "x", die: 20, roll: 5, modifier: -1, total: 4, outcome: "misslungen" })).toBe("W20: 5 − 1 = 4 → Misslungen");
  });

  it("Prozent für Balken bleibt zwischen 0 und 100", () => {
    expect(percent(5, 10)).toBe(50);
    expect(percent(20, 10)).toBe(100);
    expect(percent(-3, 10)).toBe(0);
    expect(percent(1, 0)).toBe(0);
  });

  it("Reconnect-Wartezeit wächst und ist gedeckelt", () => {
    const noJitter = () => 0;
    expect([0, 1, 2, 3, 10].map((n) => reconnectDelay(n, noJitter))).toEqual([1000, 2000, 4000, 8000, 15000]);
    expect(reconnectDelay(0, () => 1)).toBe(1200); // max. 20 % Zufall obendrauf
  });
});

describe("Adresse (#/raum/CODE)", () => {
  it("liest gültige Codes", () => {
    expect(roomCodeFromHash("#/raum/ABCDEF")).toBe("ABCDEF");
    expect(roomCodeFromHash("#/raum/abcdef")).toBe("ABCDEF");
  });

  it("ignoriert ungültige Adressen", () => {
    expect(roomCodeFromHash("")).toBeNull();
    expect(roomCodeFromHash("#/raum/ABC")).toBeNull();
    expect(roomCodeFromHash("#/raum/ABCDE0")).toBeNull();
    expect(roomCodeFromHash("#/anders/ABCDEF")).toBeNull();
  });

  it("baut einen teilbaren Link", () => {
    expect(hashForRoom("ABCDEF")).toBe("#/raum/ABCDEF");
    expect(shareLink("ABCDEF", { origin: "https://dee0-0.github.io", pathname: "/Fantasy-RPG-game/" })).toBe(
      "https://dee0-0.github.io/Fantasy-RPG-game/#/raum/ABCDEF",
    );
  });
});

describe("Gespeichertes Token", () => {
  it("bleibt pro Raum gleich und ist pro Raum verschieden", () => {
    const store = fakeStore();
    const a1 = getOrCreateToken("AAAAAA", store);
    expect(getOrCreateToken("AAAAAA", store)).toBe(a1);
    expect(getOrCreateToken("BBBBBB", store)).not.toBe(a1);
    expect(a1).toMatch(/^[0-9a-f]{48}$/);
  });

  it("merkt sich, ob man beigetreten ist", () => {
    const store = fakeStore();
    expect(hasJoined("AAAAAA", store)).toBe(false);
    markJoined("AAAAAA", store);
    expect(hasJoined("AAAAAA", store)).toBe(true);
    expect(hasJoined("BBBBBB", store)).toBe(false);
  });
});
