import { useEffect, useState } from "react";
import { START_CLASSES } from "@rpg/shared";
import { WORKER_URL } from "./config";

/**
 * Schritt 1: Platzhalter, der nur prüft, ob der Worker erreichbar ist.
 * Lobby, Charakterbogen und Spielansicht folgen in Schritt 3.
 */
export function App() {
  const [status, setStatus] = useState<"pruefe" | "ok" | "fehler">("pruefe");

  useEffect(() => {
    fetch(`${WORKER_URL}/api/health`)
      .then((r) => setStatus(r.ok ? "ok" : "fehler"))
      .catch(() => setStatus("fehler"));
  }, []);

  return (
    <main style={{ fontFamily: "Georgia, serif", maxWidth: 640, margin: "3rem auto", padding: "0 1rem" }}>
      <h1>Chroniken der Drachenlande</h1>
      <p>Ein Text-Abenteuer für zwei Helden.</p>
      <p>
        Worker-Verbindung:{" "}
        {status === "pruefe" ? "wird geprüft…" : status === "ok" ? "✅ erreichbar" : "❌ nicht erreichbar"}
      </p>
      <p>Startklassen: {START_CLASSES.join(", ")}</p>
    </main>
  );
}
