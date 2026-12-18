import { describe, expect, it } from "vitest";
import { DUEL } from "../src/game/config/rules";
import { endPrep } from "../src/game/engine";
import { ROOM_TTL_MS, isExpired, nextAlarmAt, takeToken } from "../src/game/limits";
import { NOW, makeRoom } from "./helpers";

describe("Zähler mit Zeitfenster (Rate-Limit)", () => {
  it("erlaubt genau `limit` Aktionen pro Fenster", () => {
    let bucket = null;
    const results: boolean[] = [];
    for (let i = 0; i < 4; i++) {
      const r = takeToken(bucket, NOW + i, 3, 1000);
      bucket = r.bucket;
      results.push(r.allowed);
    }
    expect(results).toEqual([true, true, true, false]);
  });

  it("sagt, wie lange man warten muss", () => {
    const full = { windowStart: NOW, count: 3 };
    expect(takeToken(full, NOW + 400, 3, 1000)).toMatchObject({ allowed: false, retryAfterMs: 600 });
  });

  it("beginnt nach Ablauf des Fensters neu", () => {
    const full = { windowStart: NOW, count: 3 };
    expect(takeToken(full, NOW + 1000, 3, 1000)).toMatchObject({ allowed: true, bucket: { windowStart: NOW + 1000, count: 1 } });
  });
});

describe("Aufräumen alter Räume", () => {
  it("läuft 7 Tage nach der letzten Aktivität ab", () => {
    const s = makeRoom();
    s.lastActivityAt = NOW;
    expect(isExpired(s, NOW + ROOM_TTL_MS - 1)).toBe(false);
    expect(isExpired(s, NOW + ROOM_TTL_MS)).toBe(true);
  });

  it("der Alarm zeigt immer auf die früheste Frist", () => {
    const lobby = makeRoom();
    lobby.lastActivityAt = NOW;
    expect(nextAlarmAt(lobby)).toBe(NOW + ROOM_TTL_MS);

    const prep = makeRoom({ prep: true });
    prep.lastActivityAt = NOW;
    expect(nextAlarmAt(prep)).toBe(prep.prepEndsAt);

    const duel = makeRoom({ prep: true });
    endPrep(duel, NOW);
    duel.lastActivityAt = NOW;
    expect(nextAlarmAt(duel)).toBe(NOW + DUEL.roundMs);
    duel.duel!.resolving = true; // während der Erzählung keine Rundenfrist
    expect(nextAlarmAt(duel)).toBe(NOW + ROOM_TTL_MS);
  });
});
