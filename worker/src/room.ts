import { DurableObject } from "cloudflare:workers";
import { LIMITS, PROTOCOL_VERSION, generateRoomCode, type ErrorCode, type RoomInfo, type ServerMessage } from "@rpg/shared";
import type { Env } from "./env";
import { findSkill, getClass } from "./game/config/classes";
import {
  addLog,
  applyPrepTurn,
  beginPrepTurn,
  beginPrologTurn,
  endPrep,
  failPrepTurn,
  joinPlayer,
  setReady,
  type PrepTurn,
} from "./game/engine";
import { beginNextRound, resolveRound, submitDuelAction } from "./game/duel";
import { parseClientMessage } from "./game/messages";
import { DUEL, GM_LIMITS } from "./game/config/rules";
import { SOCKET_MESSAGE_LIMIT, isExpired, nextAlarmAt, takeToken, type Bucket } from "./game/limits";
import { createRoomState, type RoomState } from "./game/state";
import { resolveUnlockChoice } from "./game/unlocks";
import { buildPlayerView } from "./game/view";
import { ClaudeGameMaster, GmError, type GameMaster } from "./gm/client";
import { FakeGameMaster } from "./gm/fake";
import { buildDuelContext, buildPrepContext } from "./gm/prompt";

interface Attachment {
  playerId: string | null;
}

/**
 * Ein Durable Object = ein Spielraum.
 *
 * Aufgaben:
 *   - WebSocket-Verbindungen annehmen (Hibernation-API: Cloudflare darf das
 *     Objekt schlafen legen, während niemand etwas tut – spart Kosten)
 *   - Zustand laden/speichern (ctx.storage)
 *   - Nachrichten an die Engine weitergeben
 *   - den Spielleiter aufrufen
 *   - Timer (Alarm) für das Ende der Vorbereitungsphase
 *
 * Die eigentlichen Regeln stehen in ./game/* (rein, testbar).
 */
export class Room extends DurableObject<Env> {
  private state: RoomState | null = null;
  /** Spieler, für die der Spielleiter gerade schreibt */
  private gmBusy = new Set<string>();
  private gmInstance: GameMaster | null = null;
  /** Nachrichten-Zähler pro Verbindung (Schutz vor Spam) */
  private socketBuckets = new WeakMap<WebSocket, Bucket>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Zustand laden, bevor irgendeine Nachricht verarbeitet wird.
    ctx.blockConcurrencyWhile(async () => {
      this.state = (await ctx.storage.get<RoomState>("state")) ?? null;
      // Ältere Spielstände ohne Aktivitäts-Datum: Erstellungszeit nehmen
      if (this.state && !this.state.lastActivityAt) this.state.lastActivityAt = this.state.createdAt;
    });
  }

  private get gm(): GameMaster {
    if (!this.gmInstance && this.env.GM_MODE === "fake") {
      // Nur für lokale Tests: kein API-Aufruf, keine Kosten.
      this.gmInstance = new FakeGameMaster();
    }
    if (!this.gmInstance) {
      if (!this.env.ANTHROPIC_API_KEY) throw new GmError("ANTHROPIC_API_KEY fehlt", "api");
      this.gmInstance = new ClaudeGameMaster(this.env.ANTHROPIC_API_KEY, this.env.CLAUDE_MODEL);
    }
    return this.gmInstance;
  }

  /* ----------------------------- HTTP ----------------------------- */

  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/init" && request.method === "POST") {
      if (this.state) return Response.json({ ok: false, reason: "exists" }, { status: 409 });
      const body = (await request.json().catch(() => ({}))) as { code?: string; prepMinutes?: number };
      const minutes = Math.round(Number(body.prepMinutes ?? LIMITS.prepMinutesDefault));
      const prepMinutes = Math.min(LIMITS.prepMinutesMax, Math.max(LIMITS.prepMinutesMin, Number.isFinite(minutes) ? minutes : LIMITS.prepMinutesDefault));
      this.state = createRoomState(String(body.code ?? ""), prepMinutes, Date.now());
      const devSeconds = Number(this.env.DEV_PREP_SECONDS);
      if (devSeconds > 0) this.state.prepMsOverride = devSeconds * 1000;
      await this.save();
      await this.scheduleAlarm(); // damit auch nie betretene Räume nach 7 Tagen verschwinden
      return Response.json({ ok: true });
    }

    if (url.pathname === "/info") {
      if (!this.state) return Response.json({ error: "room_not_found" }, { status: 404 });
      const info: RoomInfo = {
        code: this.state.code,
        phase: this.state.phase,
        players: this.state.players.length,
        prepMinutes: this.state.prepMinutes,
      };
      return Response.json(info);
    }

    if (request.headers.get("Upgrade") === "websocket") {
      if (!this.state) return Response.json({ error: "room_not_found" }, { status: 404 });
      const pair = new WebSocketPair();
      const [client, server] = [pair[0], pair[1]];
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ playerId: null } satisfies Attachment);
      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response("Not found", { status: 404 });
  }

  /* --------------------------- WebSocket --------------------------- */

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    try {
      await this.handleMessage(ws, raw);
    } catch (e) {
      // Ein Fehler darf nie den ganzen Raum lahmlegen.
      console.error("Fehler bei Nachricht:", e);
      this.sendError(ws, "internal", "Da ist etwas schiefgelaufen. Versuche es noch einmal.");
    }
  }

  private async handleMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const state = this.state;
    if (!state) return this.sendError(ws, "room_not_found", "Raum existiert nicht.");

    const limited = takeToken(this.socketBuckets.get(ws) ?? null, Date.now(), SOCKET_MESSAGE_LIMIT.limit, SOCKET_MESSAGE_LIMIT.windowMs);
    this.socketBuckets.set(ws, limited.bucket);
    if (!limited.allowed) return this.sendError(ws, "rate_limited", "Zu viele Nachrichten – kurz warten.");

    const msg = parseClientMessage(raw);
    if (!msg) return this.sendError(ws, "bad_request", "Unverständliche Nachricht.");
    state.lastActivityAt = Date.now();

    if (msg.type === "ping") return this.send(ws, { type: "pong" });

    if (msg.type === "hello") {
      if (msg.protocol !== PROTOCOL_VERSION) {
        return this.sendError(ws, "bad_request", "Bitte lade die Seite neu (neue Spielversion).");
      }
      const res = joinPlayer(state, { token: msg.playerToken, name: msg.name, classId: msg.classId }, crypto.randomUUID());
      if ("error" in res) return this.sendError(ws, res.error, res.message);
      // Alte Verbindung desselben Spielers (z. B. zweiter Tab) schliessen
      for (const other of this.socketsOf(res.player.id)) {
        if (other !== ws) other.close(4000, "Neue Verbindung geöffnet");
      }
      ws.serializeAttachment({ playerId: res.player.id } satisfies Attachment);
      this.send(ws, { type: "welcome", playerId: res.player.id });
      await this.save();
      this.broadcast();
      return;
    }

    const playerId = (ws.deserializeAttachment() as Attachment | null)?.playerId;
    if (!playerId) return this.sendError(ws, "not_joined", "Bitte zuerst beitreten.");

    switch (msg.type) {
      case "ready": {
        const started = setReady(state, playerId, msg.ready, Date.now());
        if (typeof started === "object") return this.sendError(ws, started.error, started.message);
        await this.save();
        this.broadcast();
        if (started) {
          await this.scheduleAlarm();
          // Prolog für beide Spieler gleichzeitig erzählen lassen
          await Promise.all(state.players.map((p) => this.runPrepTurn(beginPrologTurn(state, p.id))));
        }
        return;
      }

      case "action": {
        if (this.gmBusy.has(playerId)) return this.sendError(ws, "busy", "Der Spielleiter schreibt noch.");
        const turn = beginPrepTurn(state, playerId, { text: msg.text, skillId: msg.skillId }, Date.now());
        if ("error" in turn) return this.sendError(ws, turn.error, turn.message);
        await this.runPrepTurn(turn);
        return;
      }

      case "classChoice": {
        if (state.phase !== "prep") return this.sendError(ws, "wrong_phase", "Klassenwahl nur in der Vorbereitung.");
        if (this.gmBusy.has(playerId)) return this.sendError(ws, "busy", "Warte, bis der Spielleiter fertig ist.");
        const p = state.players.find((x) => x.id === playerId)!;
        const res = resolveUnlockChoice(p, msg.classId, msg.accept);
        if (!res.ok) return this.sendError(ws, "bad_request", res.reason);
        if (res.switched) {
          const kept = res.keptSkill ? findSkill(res.keptSkill)?.name : null;
          addLog(state, {
            ts: Date.now(),
            kind: "system",
            text: `Du bist jetzt ${getClass(p.classId).name}.${kept ? ` Aus deinem alten Weg bleibt dir: ${kept}.` : ""}`,
            playerId,
            visibleTo: playerId,
          });
        }
        await this.save();
        this.broadcast();
        return;
      }

      case "duelAction": {
        const res = submitDuelAction(state, playerId, msg);
        if ("error" in res) return this.sendError(ws, res.error, res.message);
        await this.save();
        this.broadcast();
        if (res.bothChosen) await this.runDuelRound();
        return;
      }

      case "rematch": {
        if (state.phase !== "ended") return this.sendError(ws, "wrong_phase", "Revanche erst nach dem Duell.");
        if (!state.rematchCode) {
          state.rematchCode = await this.createRematchRoom(state.prepMinutes);
          if (!state.rematchCode) return this.sendError(ws, "internal", "Revanche-Raum konnte nicht erstellt werden.");
          const p = state.players.find((x) => x.id === playerId)!;
          addLog(state, { ts: Date.now(), kind: "system", text: `${p.name} fordert eine Revanche!`, visibleTo: "all" });
          await this.save();
        }
        this.broadcast();
        return;
      }
    }
  }

  override async webSocketClose(): Promise<void> {
    this.broadcast(); // Online-Status hat sich geändert
  }

  override async webSocketError(): Promise<void> {
    this.broadcast();
  }

  /* ----------------------------- Alarm ----------------------------- */

  override async alarm(): Promise<void> {
    const state = this.state;
    if (!state) return;
    const now = Date.now();
    if (state.phase === "prep" && state.prepEndsAt && now >= state.prepEndsAt) {
      endPrep(state, now);
      await this.save();
      this.broadcast();
    } else if (state.phase === "duel" && state.duel && !state.duel.resolving && now >= state.duel.deadline) {
      // Zeit abgelaufen: wer nicht gewählt hat, verteidigt automatisch
      await this.runDuelRound();
      return;
    } else if (isExpired(state, now) && this.ctx.getWebSockets().length === 0) {
      // 7 Tage keine Aktivität: Raum komplett löschen (spart Speicher)
      await this.ctx.storage.deleteAll();
      this.state = null;
      return;
    }
    await this.scheduleAlarm();
  }

  /** Ein Alarm pro Durable Object: immer auf die nächste Frist setzen. */
  private async scheduleAlarm(): Promise<void> {
    if (this.state) await this.ctx.storage.setAlarm(nextAlarmAt(this.state));
  }

  /* ------------------------------ Duell ------------------------------ */

  private async runDuelRound(): Promise<void> {
    const state = this.state!;
    if (state.phase !== "duel" || !state.duel || state.duel.resolving) return;

    // 1) Regeln auswerten (sofort, ohne KI)
    const result = resolveRound(state);
    const now = Date.now();
    for (const a of result.actions) {
      addLog(state, {
        ts: now,
        kind: "action",
        text: `${a.label}${a.text ? ` – „${a.text}“` : ""}`,
        playerId: a.playerId,
        visibleTo: "all",
      });
    }
    addLog(state, { ts: now, kind: "combat", text: result.lines.join("\n"), visibleTo: "all" });
    for (const p of state.players) this.gmBusy.add(p.id);
    await this.save();
    this.broadcast();

    // 2) Erzählen lassen – ändert nichts mehr am Ergebnis
    try {
      if (state.gmCallsTotal < GM_LIMITS.maxCallsPerRoom + DUEL.suddenDeathMaxRound) {
        state.gmCallsTotal++;
        const out = await this.gm.duelRound(buildDuelContext(state, result));
        addLog(state, { ts: Date.now(), kind: "narration", text: out.narration, visibleTo: "all" });
      }
    } catch (e) {
      console.error("Spielleiter-Fehler (Duell):", e instanceof GmError ? `${e.kind}: ${e.message}` : e);
    } finally {
      for (const p of state.players) this.gmBusy.delete(p.id);
      if (!result.ended) beginNextRound(state, Date.now());
      await this.save();
      await this.scheduleAlarm();
      this.broadcast();
    }
  }

  /** Legt einen neuen, leeren Raum für die Revanche an (neue Charaktere). */
  private async createRematchRoom(prepMinutes: number): Promise<string | null> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateRoomCode();
      const stub = this.env.ROOMS.get(this.env.ROOMS.idFromName(code));
      const res = await stub.fetch("https://room/init", { method: "POST", body: JSON.stringify({ code, prepMinutes }) });
      if (res.ok) return code;
    }
    return null;
  }

  /* --------------------------- Spielleiter --------------------------- */

  private async runPrepTurn(turn: PrepTurn): Promise<void> {
    const state = this.state!;
    this.gmBusy.add(turn.playerId);
    await this.save();
    this.broadcast();
    try {
      const output = await this.gm.prepTurn(buildPrepContext(state, turn, Date.now()));
      if (state.phase !== "prep") return; // Zeit ist während des Schreibens abgelaufen
      const result = applyPrepTurn(state, turn, output, Date.now());
      if (result.unlockedClassId) {
        const cls = getClass(result.unlockedClassId);
        for (const ws of this.socketsOf(turn.playerId)) {
          this.send(ws, { type: "classUnlocked", classId: cls.id, className: cls.name, flavor: cls.unlockFlavor });
        }
      }
    } catch (e) {
      console.error("Spielleiter-Fehler:", e instanceof GmError ? `${e.kind}: ${e.message}` : e);
      if (state.phase === "prep") failPrepTurn(state, turn, Date.now());
    } finally {
      this.gmBusy.delete(turn.playerId);
      await this.save();
      this.broadcast();
    }
  }

  /* ----------------------------- Helfer ----------------------------- */

  private async save(): Promise<void> {
    if (this.state) await this.ctx.storage.put("state", this.state);
  }

  private socketsOf(playerId: string): WebSocket[] {
    return this.ctx.getWebSockets().filter((ws) => (ws.deserializeAttachment() as Attachment | null)?.playerId === playerId);
  }

  private onlinePlayers(): Set<string> {
    const set = new Set<string>();
    for (const ws of this.ctx.getWebSockets()) {
      const id = (ws.deserializeAttachment() as Attachment | null)?.playerId;
      if (id && ws.readyState === WebSocket.OPEN) set.add(id);
    }
    return set;
  }

  /** Schickt jedem verbundenen Spieler SEINE gefilterte Sicht. */
  private broadcast(): void {
    const state = this.state;
    if (!state) return;
    const online = this.onlinePlayers();
    for (const ws of this.ctx.getWebSockets()) {
      const id = (ws.deserializeAttachment() as Attachment | null)?.playerId;
      if (!id) continue;
      this.send(ws, {
        type: "state",
        view: buildPlayerView(state, id, { online, gmBusy: this.gmBusy }),
        serverTime: Date.now(),
      });
    }
  }

  private send(ws: WebSocket, msg: ServerMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Verbindung schon zu – egal, der Spieler bekommt beim Reconnect den vollen Stand.
    }
  }

  private sendError(ws: WebSocket, code: ErrorCode, message: string): void {
    this.send(ws, { type: "error", code, message });
  }
}
