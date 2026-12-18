import { useState } from "react";
import type { DuelActionKind, DuelFighterView, PlayerView } from "@rpg/shared";
import { formatCountdown, percent } from "../lib/format";
import { useNow } from "../lib/hooks";
import { hashForRoom } from "../lib/route";

type Pick = { kind: DuelActionKind; skillId?: string; itemId?: string; label: string };

function Fighter({ title, sub, f, mine }: { title: string; sub: string; f: DuelFighterView; mine: boolean }) {
  return (
    <div className={`fighter${mine ? " mine" : ""}`}>
      <div className="spread">
        <strong style={{ fontFamily: "var(--serif)", fontSize: "1.1rem" }}>{title}</strong>
        <span className="small muted">{sub}</span>
      </div>
      <div className="spread small">
        <span>LP</span>
        <span className="mono">
          {f.hp} / {f.maxHp}
        </span>
      </div>
      <div className="bar hp" role="progressbar" aria-label={`Lebenspunkte ${title}`} aria-valuenow={f.hp} aria-valuemin={0} aria-valuemax={f.maxHp}>
        <span style={{ width: `${percent(f.hp, f.maxHp)}%` }} />
      </div>
      <div className="spread small">
        <span>Mana</span>
        <span className="mono">
          {f.mana} / {f.maxMana}
        </span>
      </div>
      <div className="bar mana" aria-hidden="true">
        <span style={{ width: `${percent(f.mana, f.maxMana)}%` }} />
      </div>
      <div className="row" style={{ gap: "0.3rem", minHeight: "1.6rem" }}>
        {f.effects.map((e) => (
          <span key={e} className={`badge${e.startsWith("Betäubt") ? " danger" : ""}`}>
            {e}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Duell-Ansicht: beide Kämpfer, Aktionswahl, Countdown, Ergebnis und Revanche. */
export function DuelPanel({
  view,
  serverOffset,
  connected,
  onAction,
  onRematch,
}: {
  view: PlayerView;
  serverOffset: number;
  connected: boolean;
  onAction: (pick: { kind: DuelActionKind; skillId?: string; itemId?: string; text?: string }) => boolean;
  onRematch: () => void;
}) {
  const duel = view.duel!;
  const other = view.other!;
  const now = useNow(500) + serverOffset;
  const [pick, setPick] = useState<Pick | null>(null);
  const [text, setText] = useState("");
  const ended = view.phase === "ended";
  const canChoose = !ended && connected && !duel.resolving && !duel.myActionSubmitted;
  const remaining = duel.deadline - now;

  function confirm() {
    if (!pick) return;
    if (onAction({ kind: pick.kind, skillId: pick.skillId, itemId: pick.itemId, text: text.trim() || undefined })) {
      setPick(null);
      setText("");
    }
  }

  const potions = view.me.inventory.filter((i) => i.kind === "trank");

  return (
    <section className="panel stack duel" aria-label="Duell">
      <div className="spread">
        <h2>⚔️ Arena von Valdris</h2>
        <span className="small muted">
          Runde {duel.round}
          {duel.round <= duel.maxRounds ? ` / ${duel.maxRounds}` : " (Entscheidung)"}
        </span>
        {!ended && !duel.resolving && (
          <span className={`countdown${remaining < 15_000 ? " urgent" : ""}`} role="timer">
            ⏳ {formatCountdown(remaining)}
          </span>
        )}
      </div>

      <div className="fighters">
        <Fighter title={view.me.name} sub={`${view.me.className} · St. ${view.me.level}`} f={duel.me} mine />
        <div className="versus" aria-hidden="true">
          VS
        </div>
        <Fighter
          title={other.name}
          sub={`${other.className ?? "?"} · St. ${other.level ?? "?"}`}
          f={duel.opponent}
          mine={false}
        />
      </div>

      {ended ? (
        <div className="stack" style={{ alignItems: "center", textAlign: "center" }}>
          <h2 style={{ fontSize: "1.6rem" }}>
            {view.winnerId === null
              ? "Unentschieden!"
              : view.winnerId === view.me.playerId
                ? "🏆 Du hast gewonnen!"
                : `${other.name} hat gewonnen.`}
          </h2>
          {view.rematchCode ? (
            <a className="button primary" href={hashForRoom(view.rematchCode)}>
              Zur Revanche (Raum {view.rematchCode})
            </a>
          ) : (
            <button className="primary" onClick={onRematch} disabled={!connected}>
              Revanche mit neuen Helden
            </button>
          )}
        </div>
      ) : duel.resolving ? (
        <p className="typing" style={{ margin: 0, textAlign: "center" }}>
          Die Runde wird ausgewertet
        </p>
      ) : duel.myActionSubmitted ? (
        <p className="muted" style={{ margin: 0, textAlign: "center" }}>
          Deine Wahl steht. {duel.opponentActionSubmitted ? "Gleich geht's los …" : `Warte auf ${other.name} …`}
        </p>
      ) : (
        <div className="stack" style={{ gap: "0.6rem" }}>
          {duel.me.stunned && (
            <p className="error-text small" style={{ margin: 0 }}>
              Du bist betäubt – deine Aktion verfällt in dieser Runde.
            </p>
          )}
          <div className="row" role="group" aria-label="Aktion wählen">
            {(
              [
                { kind: "angriff", label: "Angriff" },
                { kind: "verteidigen", label: "Verteidigen" },
              ] as Pick[]
            ).map((p) => (
              <button key={p.kind} aria-pressed={pick?.kind === p.kind} disabled={!canChoose} onClick={() => setPick(p)}>
                {p.label}
              </button>
            ))}
            {view.me.skills.map((sk) => {
              const ready = sk.cooldownRemaining === 0 && duel.me.mana >= sk.manaCost && duel.me.hp > sk.hpCost;
              return (
                <button
                  key={sk.id}
                  className="skill-chip"
                  aria-pressed={pick?.skillId === sk.id}
                  disabled={!canChoose || !ready}
                  title={`${sk.description} · ${sk.manaCost} Mana${sk.hpCost ? `, ${sk.hpCost} LP` : ""}${sk.cooldownRemaining ? ` · noch ${sk.cooldownRemaining} Runden` : ""}`}
                  onClick={() => setPick({ kind: "skill", skillId: sk.id, label: sk.name })}
                >
                  {sk.name}
                  {sk.cooldownRemaining > 0 ? ` ⏱${sk.cooldownRemaining}` : ` · ${sk.manaCost}`}
                </button>
              );
            })}
            {potions.map((it) => (
              <button
                key={it.id}
                className="skill-chip"
                aria-pressed={pick?.itemId === it.id}
                disabled={!canChoose}
                onClick={() => setPick({ kind: "trank", itemId: it.id, label: it.name })}
              >
                🧪 {it.name} ×{it.qty}
              </button>
            ))}
          </div>
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <input
              aria-label="Beschreibung deiner Aktion (optional)"
              placeholder={pick ? `Wie setzt du „${pick.label}“ ein? (optional)` : "Wähle zuerst eine Aktion"}
              value={text}
              maxLength={200}
              disabled={!canChoose || !pick}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && confirm()}
            />
            <button className="primary" disabled={!canChoose || !pick} onClick={confirm}>
              Bestätigen
            </button>
          </div>
          <p className="small muted" style={{ margin: 0 }}>
            Wählst du nicht rechtzeitig, verteidigst du dich automatisch.
          </p>
        </div>
      )}
    </section>
  );
}
