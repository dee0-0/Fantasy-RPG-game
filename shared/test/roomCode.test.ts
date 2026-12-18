import { describe, expect, it } from "vitest";
import {
  ROOM_CODE_ALPHABET,
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
} from "../src/roomCode";

describe("Raumcodes", () => {
  it("erzeugt gültige 6-stellige Codes", () => {
    for (let i = 0; i < 100; i++) {
      const code = generateRoomCode();
      expect(code).toHaveLength(6);
      expect(isValidRoomCode(code)).toBe(true);
    }
  });

  it("ist mit festen Zufallsbytes deterministisch", () => {
    const code = generateRoomCode(() => new Uint8Array([0, 1, 2, 3, 4, 5]));
    expect(code).toBe(ROOM_CODE_ALPHABET.slice(0, 6));
  });

  it("normalisiert Eingaben von Spielern", () => {
    expect(normalizeRoomCode(" ab c-d2e ")).toBe("ABCD2E");
  });

  it("lehnt verwechselbare oder falsche Zeichen ab", () => {
    expect(isValidRoomCode("ABCDE0")).toBe(false); // 0 ist nicht erlaubt
    expect(isValidRoomCode("ABCDEI")).toBe(false); // I ist nicht erlaubt
    expect(isValidRoomCode("ABCDE")).toBe(false); // zu kurz
    expect(isValidRoomCode("abcdef")).toBe(false); // nicht normalisiert
  });
});
