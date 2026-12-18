import { describe, expect, it } from "vitest";
import { addLog, endPrep } from "../src/game/engine";
import { parseClientMessage } from "../src/game/messages";
import { buildPlayerView } from "../src/game/view";
import { NOW, TOKEN_A, TOKEN_B, makeRoom } from "./helpers";

const opts = { online: new Set(["p1", "p2"]), gmBusy: new Set<string>() };

describe("Gefilterte Sicht (was der Browser bekommt)", () => {
  it("enthält keine Pfad-Zähler und keine Tokens", () => {
    const s = makeRoom({ prep: true });
    s.players[0]!.paths.necro = 2;
    s.players[0]!.closedPaths.push("holy");
    const json = JSON.stringify(buildPlayerView(s, "p1", opts));
    expect(json).not.toContain("necro");
    expect(json).not.toContain("holy");
    expect(json).not.toContain(TOKEN_A);
    expect(json).not.toContain(TOKEN_B);
  });

  it("zeigt private Szenen des anderen nicht", () => {
    const s = makeRoom({ prep: true });
    addLog(s, { ts: NOW, kind: "narration", text: "Kim findet einen Drachen", visibleTo: "p2" });
    const view = buildPlayerView(s, "p1", opts);
    expect(view.log.some((e) => e.text.includes("Drachen"))).toBe(false);
    expect(view.other?.withYou).toBe(false); // "Kim ist gerade woanders"
    expect(view.scene.mode).toBe("private");
  });

  it("verrät Klasse/Stufe des Gegners in der Vorbereitung nicht", () => {
    expect(buildPlayerView(makeRoom(), "p1", opts).other?.className).toBe("Krieger"); // Lobby: Startklasse
    const s = makeRoom({ prep: true });
    expect(buildPlayerView(s, "p1", opts).other?.className).toBeNull();
    endPrep(s, NOW);
    expect(buildPlayerView(s, "p1", opts).other?.className).toBe("Krieger");
  });

  it("zeigt nur eigene freigeschaltete Klassen", () => {
    const s = makeRoom({ prep: true });
    s.players[1]!.unlockedClasses.push("drachenreiter");
    const view = buildPlayerView(s, "p1", opts);
    expect(view.me.unlockedClasses.map((c) => c.id)).toEqual(["magier"]);
  });
});

describe("WebSocket-Nachrichten prüfen", () => {
  it("akzeptiert gültige Nachrichten", () => {
    expect(parseClientMessage('{"type":"action","text":"Hallo"}')).toEqual({ type: "action", text: "Hallo", skillId: undefined });
    expect(parseClientMessage('{"type":"ready","ready":true}')).toEqual({ type: "ready", ready: true });
  });

  it("lehnt Müll ab", () => {
    expect(parseClientMessage("kein json")).toBeNull();
    expect(parseClientMessage('{"type":"admin"}')).toBeNull();
    expect(parseClientMessage('{"type":"action","text":123}')).toBeNull();
    expect(parseClientMessage('{"type":"duelAction","kind":"cheaten"}')).toBeNull();
    expect(parseClientMessage(JSON.stringify({ type: "action", text: "x".repeat(5000) }))).toBeNull();
    expect(parseClientMessage(new ArrayBuffer(8))).toBeNull();
  });
});
