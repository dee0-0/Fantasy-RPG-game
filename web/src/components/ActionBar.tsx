import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { LIMITS, type PlayerView } from "@rpg/shared";

/** Eingabe: Freitext + optionaler Skill + Vorschlags-Buttons. */
export function ActionBar({
  view,
  disabledReason,
  onAction,
}: {
  view: PlayerView;
  /** Wenn gesetzt, ist die Eingabe gesperrt und zeigt diesen Grund. */
  disabledReason: string | null;
  onAction: (text: string, skillId?: string) => boolean;
}) {
  const [text, setText] = useState("");
  const [skillId, setSkillId] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const skills = view.me.skills;
  const selected = skills.find((s) => s.id === skillId) ?? null;
  const disabled = disabledReason !== null;

  function submit(e?: FormEvent) {
    e?.preventDefault();
    const t = text.trim();
    if (!t || disabled) return;
    if (onAction(t, skillId ?? undefined)) {
      setText("");
      setSkillId(null);
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter = senden, Shift+Enter = neue Zeile
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <form className="panel stack" onSubmit={submit} aria-label="Deine Aktion">
      {view.suggestions.length > 0 && (
        <div className="suggestions" aria-label="Vorschläge">
          {view.suggestions.map((s) => (
            <button
              type="button"
              key={s}
              disabled={disabled}
              onClick={() => {
                setText(s);
                inputRef.current?.focus();
              }}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="skills" role="group" aria-label="Skill einsetzen (optional)">
        {skills.map((sk) => {
          const notReady = sk.cooldownRemaining > 0 || view.me.stats.mana < sk.manaCost;
          return (
            <button
              type="button"
              key={sk.id}
              className="skill-chip"
              aria-pressed={skillId === sk.id}
              disabled={disabled || notReady}
              title={`${sk.description} (${sk.manaCost} Mana${sk.cooldownRemaining ? `, noch ${sk.cooldownRemaining} Züge` : ""})`}
              onClick={() => setSkillId(skillId === sk.id ? null : sk.id)}
            >
              {sk.name}
            </button>
          );
        })}
      </div>

      <div>
        <label htmlFor="action-text" className="sr-only">
          Was tust du?
        </label>
        <textarea
          id="action-text"
          ref={inputRef}
          value={text}
          maxLength={LIMITS.actionMaxLength}
          disabled={disabled}
          placeholder={
            disabledReason ??
            (selected ? `Wie setzt du ${selected.name} ein?` : "Was tust du? (Enter = senden, Shift+Enter = neue Zeile)")
          }
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
        />
      </div>
      <div className="spread">
        <span className="small muted">
          {selected ? `Skill: ${selected.name} (+3 auf den Wurf)` : "Kein Skill gewählt"} · {text.length}/
          {LIMITS.actionMaxLength}
        </span>
        <button type="submit" className="primary" disabled={disabled || !text.trim()}>
          Handeln
        </button>
      </div>
    </form>
  );
}
