import { useCallback, useEffect, useRef, useState } from "react";
import {
  PROTOCOL_VERSION,
  type ClientMessage,
  type ErrorCode,
  type PlayerView,
  type ServerMessage,
  type StartClassId,
} from "@rpg/shared";
import { workerWsUrl } from "../config";
import { fetchRoomInfo } from "./api";
import { reconnectDelay } from "./format";
import { getOrCreateToken, markJoined } from "./storage";

export type ConnStatus = "connecting" | "open" | "reconnecting" | "closed";

export interface JoinData {
  name: string;
  classId: StartClassId;
}

export interface UnlockEvent {
  classId: string;
  className: string;
  flavor: string;
}

export interface RoomConnection {
  status: ConnStatus;
  view: PlayerView | null;
  playerId: string | null;
  /** Differenz Serveruhr − eigene Uhr (ms) für genaue Countdowns */
  serverOffset: number;
  /** Fehler beim Beitreten (z. B. Raum voll) – dann wird nicht neu verbunden */
  joinError: { code: ErrorCode; message: string } | null;
  /** Letzter "normaler" Fehler (z. B. Skill nicht bereit) für eine Meldung */
  error: { code: ErrorCode; message: string; at: number } | null;
  unlock: UnlockEvent | null;
  send: (msg: ClientMessage) => boolean;
  clearError: () => void;
  clearUnlock: () => void;
}

/**
 * Verbindet den Browser mit einem Spielraum.
 *   - meldet sich mit dem gespeicherten Token an ("hello")
 *   - beim ersten Mal zusätzlich mit Name + Klasse (joinData)
 *   - verbindet sich nach Abbrüchen automatisch neu (1 s, 2 s, 4 s … 15 s)
 *   - schickt alle 25 s ein "ping", damit die Verbindung nicht einschläft
 */
export function useRoom(code: string, joinData: JoinData | null): RoomConnection {
  const [status, setStatus] = useState<ConnStatus>("connecting");
  const [view, setView] = useState<PlayerView | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [serverOffset, setServerOffset] = useState(0);
  const [joinError, setJoinError] = useState<RoomConnection["joinError"]>(null);
  const [error, setError] = useState<RoomConnection["error"]>(null);
  const [unlock, setUnlock] = useState<UnlockEvent | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const joinKey = joinData ? `${joinData.name}|${joinData.classId}` : "";

  useEffect(() => {
    let stopped = false;
    let attempt = 0;
    let welcomed = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let pingTimer: ReturnType<typeof setInterval> | undefined;
    const token = getOrCreateToken(code);
    setJoinError(null);

    const connect = () => {
      setStatus(attempt === 0 ? "connecting" : "reconnecting");
      const ws = new WebSocket(workerWsUrl(`/api/rooms/${code}/ws`));
      wsRef.current = ws;

      ws.onopen = () => {
        const hello: ClientMessage = {
          type: "hello",
          protocol: PROTOCOL_VERSION,
          playerToken: token,
          ...(joinData ? { name: joinData.name, classId: joinData.classId } : {}),
        };
        ws.send(JSON.stringify(hello));
        pingTimer = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('{"type":"ping"}'), 25_000);
      };

      ws.onmessage = (event) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(String(event.data)) as ServerMessage;
        } catch {
          return;
        }
        switch (msg.type) {
          case "welcome":
            welcomed = true;
            attempt = 0;
            markJoined(code);
            setPlayerId(msg.playerId);
            setStatus("open");
            break;
          case "state":
            setView(msg.view);
            setServerOffset(msg.serverTime - Date.now());
            break;
          case "classUnlocked":
            setUnlock({ classId: msg.classId, className: msg.className, flavor: msg.flavor });
            break;
          case "error":
            if (!welcomed) {
              // Beitritt abgelehnt -> nicht endlos neu versuchen
              stopped = true;
              setJoinError({ code: msg.code, message: msg.message });
              setStatus("closed");
              ws.close(1000);
            } else {
              setError({ code: msg.code, message: msg.message, at: Date.now() });
            }
            break;
          case "pong":
            break;
        }
      };

      ws.onclose = (event) => {
        clearInterval(pingTimer);
        if (wsRef.current === ws) wsRef.current = null;
        if (stopped) return;
        if (event.code === 4000) {
          // Der Server hat uns geschlossen, weil derselbe Spieler woanders verbunden ist.
          stopped = true;
          setStatus("closed");
          setError({ code: "busy", message: "Das Spiel wurde in einem anderen Tab geöffnet.", at: Date.now() });
          return;
        }
        setStatus("reconnecting");
        attempt++;
        // Nach mehreren Fehlversuchen: Gibt es den Raum überhaupt noch?
        if (attempt === 3) {
          fetchRoomInfo(code)
            .then((info) => {
              if (info === null && !stopped) {
                stopped = true;
                clearTimeout(retryTimer);
                setStatus("closed");
                setJoinError({ code: "room_not_found", message: "Diesen Raum gibt es nicht mehr." });
              }
            })
            .catch(() => {}); // Server nicht erreichbar -> einfach weiter versuchen
        }
        retryTimer = setTimeout(connect, reconnectDelay(attempt - 1));
      };
    };

    /** Sofort neu verbinden, wenn das Netz zurück ist oder der Tab wieder sichtbar wird. */
    const retryNow = () => {
      if (stopped || document.visibilityState === "hidden") return;
      if (wsRef.current) return; // Verbindung besteht oder wird gerade aufgebaut
      clearTimeout(retryTimer);
      connect();
    };
    window.addEventListener("online", retryNow);
    document.addEventListener("visibilitychange", retryNow);

    connect();
    return () => {
      stopped = true;
      clearTimeout(retryTimer);
      clearInterval(pingTimer);
      window.removeEventListener("online", retryNow);
      document.removeEventListener("visibilitychange", retryNow);
      wsRef.current?.close(1000);
      wsRef.current = null;
    };
    // joinData steckt in joinKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, joinKey]);

  const send = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(msg));
    return true;
  }, []);

  return {
    status,
    view,
    playerId,
    serverOffset,
    joinError,
    error,
    unlock,
    send,
    clearError: useCallback(() => setError(null), []),
    clearUnlock: useCallback(() => setUnlock(null), []),
  };
}
