import { useState } from "react";
import type { PlayerView } from "@rpg/shared";
import { shareLink } from "../lib/route";

/** Lobby Teil 2: Warten auf den Mitspieler und "Bereit" drücken. */
export function Lobby({ view, onReady }: { view: PlayerView; onReady: (ready: boolean) => void }) {
  const [copied, setCopied] = useState(false);
  const link = shareLink(view.roomCode, window.location);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Zwischenablage nicht erlaubt – der Link steht ja sichtbar da.
    }
  }

  return (
    <main className="center-page stack">
      <section className="panel stack">
        <h2>Lade deinen Mitspieler ein</h2>
        <div className="row">
          <span className="chip" style={{ fontSize: "1.3rem", letterSpacing: "0.15em" }}>
            {view.roomCode}
          </span>
          <button className="small" onClick={copy}>
            {copied ? "Kopiert ✓" : "Link kopieren"}
          </button>
        </div>
        <p className="muted small mono" style={{ overflowWrap: "anywhere", margin: 0 }}>
          {link}
        </p>
      </section>

      <section className="panel stack" aria-live="polite">
        <h2>Helden</h2>
        <div className="player-slot">
          <span>
            <strong>{view.me.name}</strong> <span className="muted">· {view.me.className} (du)</span>
          </span>
          {view.ready ? <span className="badge ok">bereit</span> : <span className="badge">wartet</span>}
        </div>
        <div className="player-slot">
          {view.other ? (
            <>
              <span>
                <strong>{view.other.name}</strong>
                {view.other.className && <span className="muted"> · {view.other.className}</span>}{" "}
                <span className={`dot ${view.other.online ? "on" : "off"}`} style={{ marginLeft: 4 }} aria-hidden="true" />
                {!view.other.online && <span className="muted small"> (nicht verbunden)</span>}
              </span>
              {view.other.ready ? <span className="badge ok">bereit</span> : <span className="badge">wartet</span>}
            </>
          ) : (
            <span className="muted">Noch niemand da …</span>
          )}
        </div>

        <ol className="muted small" style={{ margin: "0.3rem 0", paddingLeft: "1.2rem" }}>
          <li>Wenn beide bereit sind, beginnt die Vorbereitung ({view.prepMinutes} Minuten).</li>
          <li>Jeder spielt allein: sammle Erfahrung, Ausrüstung und erfülle Quests.</li>
          <li>Danach trefft ihr euch in der Arena von Valdris zum Duell.</li>
        </ol>

        <button className={view.ready ? "" : "primary"} onClick={() => onReady(!view.ready)}>
          {view.ready ? "Doch nicht bereit" : "Bereit!"}
        </button>
      </section>
    </main>
  );
}
