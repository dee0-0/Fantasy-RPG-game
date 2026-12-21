import { useEffect, useRef } from "react";

/** Dramatische Freischalt-Szene: neue Klasse annehmen oder ablehnen. */
export function UnlockModal({
  className,
  flavor,
  onChoose,
}: {
  className: string;
  flavor: string;
  onChoose: (accept: boolean) => void;
}) {
  const acceptRef = useRef<HTMLButtonElement>(null);
  useEffect(() => acceptRef.current?.focus(), []);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="unlock-title">
      <div className="modal stack">
        <div className="eyebrow">Ein verborgener Weg öffnet sich</div>
        <h2 id="unlock-title">{className}</h2>
        <p>{flavor}</p>
        <p className="small muted" style={{ fontFamily: "var(--sans)" }}>
          Nimmst du an, wechselst du die Klasse: neue Skills und Werte. Von deinem alten Weg bleibt dir nur ein Skill.
          Lehnst du ab, kannst du dich bis zum Ende der Vorbereitung noch umentscheiden.
        </p>
        <div className="row" style={{ justifyContent: "center", gap: "0.8rem" }}>
          <button onClick={() => onChoose(false)}>Ablehnen</button>
          <button ref={acceptRef} className="primary" onClick={() => onChoose(true)}>
            Annehmen
          </button>
        </div>
      </div>
    </div>
  );
}
