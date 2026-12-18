import type { CharacterSheet as Sheet, GamePhase } from "@rpg/shared";
import { percent } from "../lib/format";

function Bar({ kind, label, value, max }: { kind: "hp" | "mana" | "xp"; label: string; value: number; max: number }) {
  return (
    <div>
      <div className="spread small">
        <span>{label}</span>
        <span className="mono">
          {value} / {max}
        </span>
      </div>
      <div
        className={`bar ${kind}`}
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
      >
        <span style={{ width: `${percent(value, max)}%` }} />
      </div>
    </div>
  );
}

const RARITY_LABEL = { gewoehnlich: "", selten: "selten", episch: "episch" } as const;

/** Charakterbogen: Werte, Skills, Inventar, freigeschaltete Klassen. */
export function CharacterSheet({
  sheet,
  phase,
  onSwitchClass,
}: {
  sheet: Sheet;
  phase: GamePhase;
  onSwitchClass: (classId: string) => void;
}) {
  const s = sheet.stats;
  return (
    <aside className="panel stack sticky-col" aria-label="Charakterbogen">
      <div>
        <h2>{sheet.name}</h2>
        <div className="muted small">
          {sheet.className} · Stufe {sheet.level}
        </div>
      </div>

      <Bar kind="hp" label="Lebenspunkte" value={s.hp} max={s.maxHp} />
      <Bar kind="mana" label="Mana" value={s.mana} max={s.maxMana} />
      {sheet.xpNext !== null ? (
        <Bar kind="xp" label="Erfahrung" value={sheet.xp} max={sheet.xpNext} />
      ) : (
        <div className="small muted">Erfahrung: {sheet.xp} (Höchststufe)</div>
      )}

      <div className="stats3" aria-label="Werte">
        <div title="Stärke – Nahkampf, Kraftakte">
          <b>{fmt(s.str)}</b>
          <span className="small muted">Stärke</span>
        </div>
        <div title="Geschick – Schleichen, Ausweichen, Fernkampf">
          <b>{fmt(s.dex)}</b>
          <span className="small muted">Geschick</span>
        </div>
        <div title="Intellekt – Magie, Wissen, Heilung">
          <b>{fmt(s.int)}</b>
          <span className="small muted">Intellekt</span>
        </div>
      </div>

      <section className="stack" style={{ gap: "0.4rem" }}>
        <h3>Skills</h3>
        <ul className="list">
          {sheet.skills.map((sk) => (
            <li key={sk.id} title={sk.description}>
              <div className="spread">
                <strong className="small">{sk.name}</strong>
                {sk.cooldownRemaining > 0 ? (
                  <span className="badge" title="Züge bis wieder bereit">
                    ⏱ {sk.cooldownRemaining}
                  </span>
                ) : (
                  <span className="badge ok">bereit</span>
                )}
              </div>
              <div className="small muted">
                {sk.manaCost > 0 && `${sk.manaCost} Mana`}
                {sk.hpCost > 0 && ` · ${sk.hpCost} LP`}
                {sk.cooldownTurns > 0 && ` · CD ${sk.cooldownTurns}`}
                {sk.legacy && <span className="badge gold" style={{ marginLeft: 6 }}>Erbe</span>}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="stack" style={{ gap: "0.4rem" }}>
        <h3>Inventar</h3>
        {sheet.inventory.length === 0 ? (
          <p className="muted small" style={{ margin: 0 }}>
            Noch leer.
          </p>
        ) : (
          <ul className="list">
            {sheet.inventory.map((it) => (
              <li key={it.id}>
                <div className="spread">
                  <span className={`small rarity-${it.rarity}`}>
                    {it.name}
                    {it.qty > 1 && ` ×${it.qty}`}
                  </span>
                  {RARITY_LABEL[it.rarity] && <span className={`badge rarity-${it.rarity}`}>{RARITY_LABEL[it.rarity]}</span>}
                </div>
                <div className="small muted">{it.bonusText}</div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {sheet.unlockedClasses.length > 1 && (
        <section className="stack" style={{ gap: "0.4rem" }}>
          <h3>Deine Wege</h3>
          <ul className="list">
            {sheet.unlockedClasses.map((c) => (
              <li key={c.id} className="spread">
                <span className="small">{c.name}</span>
                {c.id === sheet.classId ? (
                  <span className="badge gold">aktiv</span>
                ) : (
                  phase === "prep" && (
                    <button
                      className="small"
                      onClick={() => {
                        if (window.confirm(`Wirklich zu ${c.name} wechseln? Nur ein Skill deiner jetzigen Klasse bleibt dir.`)) {
                          onSwitchClass(c.id);
                        }
                      }}
                    >
                      Wechseln
                    </button>
                  )
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}

function fmt(n: number): string {
  return n >= 0 ? `+${n}` : String(n);
}
