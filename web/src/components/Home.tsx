import { useState, type FormEvent } from "react";
import { LIMITS, ROOM_CODE_LENGTH, isValidRoomCode, normalizeRoomCode } from "@rpg/shared";
import { createRoom } from "../lib/api";

/** Startseite: Raum erstellen oder mit Code beitreten. */
export function Home({ onEnterRoom }: { onEnterRoom: (code: string) => void }) {
  const [minutes, setMinutes] = useState<number>(LIMITS.prepMinutesDefault);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate() {
    setBusy(true);
    setError(null);
    try {
      onEnterRoom(await createRoom(minutes));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unbekannter Fehler");
    } finally {
      setBusy(false);
    }
  }

  function handleJoin(e: FormEvent) {
    e.preventDefault();
    const normalized = normalizeRoomCode(code);
    if (!isValidRoomCode(normalized)) {
      setError(`Ein Raumcode hat ${ROOM_CODE_LENGTH} Zeichen, z. B. K7MPQ2.`);
      return;
    }
    onEnterRoom(normalized);
  }

  return (
    <main className="center-page">
      <header className="hero">
        <h1>Chroniken der Drachenlande</h1>
        <p>Zwei Helden. Eine Frist. Ein Duell.</p>
      </header>

      <div className="two-col">
        <section className="panel stack" aria-labelledby="create-h">
          <h2 id="create-h">Neues Spiel</h2>
          <p className="muted small">
            Ihr habt eine feste Zeit, um eure Helden in getrennten Abenteuern stark zu machen. Danach kämpft ihr in der
            Arena gegeneinander.
          </p>
          <div>
            <label htmlFor="minutes">Vorbereitungszeit: {minutes} Minuten</label>
            <input
              id="minutes"
              type="range"
              min={LIMITS.prepMinutesMin}
              max={LIMITS.prepMinutesMax}
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
            />
          </div>
          <button className="primary" onClick={handleCreate} disabled={busy}>
            {busy ? "Erstelle Raum…" : "Raum erstellen"}
          </button>
        </section>

        <form className="panel stack" onSubmit={handleJoin} aria-labelledby="join-h">
          <h2 id="join-h">Beitreten</h2>
          <p className="muted small">Dein Mitspieler hat dir einen Raumcode oder Link geschickt?</p>
          <div>
            <label htmlFor="code">Raumcode</label>
            <input
              id="code"
              className="mono"
              value={code}
              maxLength={12}
              autoComplete="off"
              placeholder="z. B. K7MPQ2"
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
          </div>
          <button type="submit" disabled={!code.trim()}>
            Beitreten
          </button>
        </form>
      </div>

      {error && (
        <p className="error-text" role="alert" style={{ textAlign: "center", marginTop: "1rem" }}>
          {error}
        </p>
      )}
    </main>
  );
}
