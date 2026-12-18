import { useEffect, useState, type FormEvent } from "react";
import { LIMITS, START_CLASSES, type RoomInfo, type StartClassId } from "@rpg/shared";
import { START_CLASS_INFO } from "../data/startClasses";
import { fetchRoomInfo } from "../lib/api";
import { lastName, rememberName } from "../lib/storage";
import type { JoinData } from "../lib/useRoom";

/** Lobby Teil 1: Name und Startklasse wählen. */
export function JoinForm({
  code,
  initialError,
  onJoin,
  onLeave,
}: {
  code: string;
  initialError: string | null;
  onJoin: (data: JoinData) => void;
  onLeave: () => void;
}) {
  const [info, setInfo] = useState<RoomInfo | null | "loading">("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [name, setName] = useState(lastName);
  const [classId, setClassId] = useState<StartClassId | null>(null);

  useEffect(() => {
    fetchRoomInfo(code)
      .then(setInfo)
      .catch((e: Error) => setLoadError(e.message));
  }, [code]);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!classId) return;
    const trimmed = name.trim();
    rememberName(trimmed);
    onJoin({ name: trimmed, classId });
  }

  const blocked =
    info === null
      ? "Diesen Raum gibt es nicht. Prüfe den Code."
      : info !== "loading" && info.phase !== "lobby"
        ? "Das Spiel in diesem Raum hat bereits begonnen."
        : info !== "loading" && info.players >= LIMITS.maxPlayers
          ? "Dieser Raum ist schon voll."
          : null;

  return (
    <main className="center-page">
      <header className="hero">
        <h1>Raum {code}</h1>
        <p>Wer wirst du sein?</p>
      </header>

      {loadError || blocked ? (
        <section className="panel stack" role="alert">
          <p className="error-text">{loadError ?? blocked}</p>
          <button onClick={onLeave}>Zur Startseite</button>
        </section>
      ) : (
        <form className="panel stack" onSubmit={submit}>
          <div>
            <label htmlFor="name">Name deines Helden</label>
            <input
              id="name"
              value={name}
              maxLength={LIMITS.nameMaxLength}
              autoComplete="nickname"
              onChange={(e) => setName(e.target.value)}
              placeholder="z. B. Aldric"
              required
            />
          </div>

          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="muted small" style={{ marginBottom: "0.4rem" }}>
              Startklasse
            </legend>
            <div className="class-grid">
              {START_CLASSES.map((id) => {
                const c = START_CLASS_INFO[id];
                return (
                  <button
                    type="button"
                    key={id}
                    className="class-card"
                    aria-pressed={classId === id}
                    onClick={() => setClassId(id)}
                  >
                    <span className="name">
                      {c.icon} {c.name}
                    </span>
                    <span className="small">{c.tagline}</span>
                    <span className="small muted">{c.strengths}</span>
                  </button>
                );
              })}
            </div>
            <p className="muted small" style={{ marginTop: "0.6rem" }}>
              Gerüchte erzählen von verborgenen Wegen, die nur finden kann, wer die richtigen Entscheidungen trifft …
            </p>
          </fieldset>

          {initialError && (
            <p className="error-text" role="alert">
              {initialError}
            </p>
          )}

          <div className="spread">
            <button type="button" className="ghost" onClick={onLeave}>
              Zurück
            </button>
            <button type="submit" className="primary" disabled={info === "loading" || !classId || name.trim().length < 2}>
              Raum betreten
            </button>
          </div>
        </form>
      )}
    </main>
  );
}
