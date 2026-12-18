import type { PlayerView } from "@rpg/shared";

/** Rechte Spalte: Ort, Quests, bekannte Figuren. */
export function WorldPanel({ view }: { view: PlayerView }) {
  const { world } = view;
  const active = world.quests.filter((q) => q.status === "aktiv");
  const done = world.quests.filter((q) => q.status !== "aktiv");

  return (
    <aside className="panel stack sticky-col world" aria-label="Welt">
      <section>
        <h3>Ort</h3>
        <div style={{ fontFamily: "var(--serif)", fontSize: "1.05rem" }}>{world.location}</div>
        <div className="small muted">{world.timeOfDay}</div>
      </section>

      <section className="stack" style={{ gap: "0.4rem" }}>
        <h3>Quests</h3>
        {active.length === 0 && done.length === 0 && <p className="muted small" style={{ margin: 0 }}>Keine Aufträge.</p>}
        <ul className="list">
          {active.map((q) => (
            <li key={q.id}>
              <strong className="small">{q.title}</strong>
              <div className="small muted">{q.description}</div>
            </li>
          ))}
          {done.map((q) => (
            <li key={q.id} style={{ opacity: 0.6 }}>
              <span className="small">
                {q.status === "erfuellt" ? "✓" : "✗"} {q.title}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {world.knownNpcs.length > 0 && (
        <section className="stack" style={{ gap: "0.4rem" }}>
          <h3>Bekannte Figuren</h3>
          <ul className="list">
            {world.knownNpcs.map((n) => (
              <li key={n.name}>
                <strong className="small">{n.name}</strong>
                {n.note && <div className="small muted">{n.note}</div>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}
