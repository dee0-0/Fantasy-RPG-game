import { useCallback, useEffect, useState } from "react";
import { hasJoined } from "../lib/storage";
import { useRoom, type JoinData } from "../lib/useRoom";
import { GameView } from "./GameView";
import { JoinForm } from "./JoinForm";
import { Lobby } from "./Lobby";
import { Toast } from "./Toast";
import { TopBar } from "./TopBar";
import { UnlockModal } from "./UnlockModal";

/**
 * Ein Raum. Zwei Fälle:
 *   - Dieser Browser war noch nie in dem Raum -> erst Name/Klasse wählen (JoinForm)
 *   - Sonst -> direkt verbinden (auch nach Neuladen: das Token steckt im localStorage)
 */
export function RoomPage({ code, onLeave }: { code: string; onLeave: () => void }) {
  const [joinData, setJoinData] = useState<JoinData | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const known = hasJoined(code);

  if (!known && !joinData) {
    return <JoinForm code={code} initialError={joinError} onJoin={setJoinData} onLeave={onLeave} />;
  }
  return (
    <ConnectedRoom
      code={code}
      joinData={joinData}
      onJoinFailed={(msg) => {
        setJoinError(msg);
        setJoinData(null);
      }}
      onLeave={onLeave}
    />
  );
}

function ConnectedRoom({
  code,
  joinData,
  onJoinFailed,
  onLeave,
}: {
  code: string;
  joinData: JoinData | null;
  onJoinFailed: (message: string) => void;
  onLeave: () => void;
}) {
  const conn = useRoom(code, joinData);
  const { view, send } = conn;

  const onAction = useCallback((text: string, skillId?: string) => send({ type: "action", text, skillId }), [send]);
  const onSwitchClass = useCallback((classId: string) => send({ type: "classChoice", classId, accept: true }), [send]);

  // Erster Beitritt abgelehnt (z. B. Name vergeben) -> zurück zum Formular
  const firstJoinFailed = conn.joinError !== null && joinData !== null;
  useEffect(() => {
    if (firstJoinFailed && conn.joinError) onJoinFailed(conn.joinError.message);
  }, [firstJoinFailed, conn.joinError, onJoinFailed]);

  if (conn.joinError) {
    if (firstJoinFailed) return null;
    return (
      <main className="center-page">
        <section className="panel stack" role="alert">
          <h2>Raum {code}</h2>
          <p className="error-text">{conn.joinError.message}</p>
          <button onClick={onLeave}>Zur Startseite</button>
        </section>
      </main>
    );
  }

  return (
    <>
      <TopBar code={code} status={conn.status} view={view} serverOffset={conn.serverOffset} />
      {conn.status === "reconnecting" && <div className="banner">Verbindung unterbrochen – dein Spielstand ist sicher, wir verbinden neu …</div>}

      {!view ? (
        <main className="center-page">
          <p className="muted" style={{ textAlign: "center" }}>
            Verbinde mit Raum {code} …
          </p>
        </main>
      ) : view.phase === "lobby" ? (
        <Lobby view={view} onReady={(ready) => send({ type: "ready", ready })} />
      ) : (
        <GameView
          view={view}
          status={conn.status}
          serverOffset={conn.serverOffset}
          onAction={onAction}
          onSwitchClass={onSwitchClass}
          onDuelAction={(pick) => send({ type: "duelAction", ...pick })}
          onRematch={() => send({ type: "rematch" })}
        />
      )}

      {view?.pendingUnlock && view.phase === "prep" && (
        <UnlockModal
          className={view.pendingUnlock.className}
          flavor={view.pendingUnlock.flavor}
          onChoose={(accept) => {
            send({ type: "classChoice", classId: view.pendingUnlock!.classId, accept });
            conn.clearUnlock();
          }}
        />
      )}

      {conn.error && <Toast message={conn.error.message} stamp={conn.error.at} onClose={conn.clearError} />}
    </>
  );
}
