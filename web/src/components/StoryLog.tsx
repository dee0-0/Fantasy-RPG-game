import { useEffect, useRef } from "react";
import type { LogEntry } from "@rpg/shared";
import { formatDice } from "../lib/format";

/**
 * Die Geschichte. WICHTIG für die Sicherheit: Alle Texte werden als
 * normale React-Textknoten ausgegeben ({entry.text}). React maskiert dabei
 * HTML automatisch – selbst wenn die KI "<script>" schreibt, erscheint das
 * nur als Text. Wir verwenden NIE dangerouslySetInnerHTML.
 */
export function StoryLog({
  entries,
  myId,
  gmBusy,
  names,
}: {
  entries: LogEntry[];
  myId: string;
  gmBusy: boolean;
  names: Record<string, string>;
}) {
  const endRef = useRef<HTMLDivElement>(null);
  const lastId = entries.at(-1)?.id;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [lastId, gmBusy]);

  return (
    <section className="panel story" aria-label="Geschichte" aria-live="polite">
      {entries.length === 0 && <p className="muted">Die Geschichte beginnt gleich …</p>}
      {entries.map((e) => {
        if (e.kind === "dice" && e.dice) {
          return (
            <div key={e.id} className="entry dice">
              🎲 {e.dice.label} · <span className={`outcome-${e.dice.outcome}`}>{formatDice(e.dice)}</span>
            </div>
          );
        }
        if (e.kind === "action") {
          const who = e.playerId && e.playerId !== myId ? (names[e.playerId] ?? "Gegner") : "Du";
          return (
            <div key={e.id} className="entry action">
              <span className="small muted" style={{ fontStyle: "normal" }}>
                {who}:{" "}
              </span>
              {e.text}
            </div>
          );
        }
        return (
          <div key={e.id} className={`entry ${e.kind}`}>
            {e.text}
          </div>
        );
      })}
      {gmBusy && <div className="typing">Der Spielleiter schreibt</div>}
      <div ref={endRef} />
    </section>
  );
}
