import type { PlayerView } from "@rpg/shared";
import { formatCountdown } from "../lib/format";
import { useNow } from "../lib/hooks";
import type { ConnStatus } from "../lib/useRoom";

const STATUS_TEXT: Record<ConnStatus, string> = {
  connecting: "verbinde…",
  open: "verbunden",
  reconnecting: "Verbindung verloren – versuche erneut…",
  closed: "getrennt",
};

const PHASE_TEXT: Record<PlayerView["phase"], string> = {
  lobby: "Lobby",
  prep: "Vorbereitung",
  duel: "Duell",
  ended: "Ende",
};

export function TopBar({
  code,
  status,
  view,
  serverOffset,
}: {
  code: string;
  status: ConnStatus;
  view: PlayerView | null;
  serverOffset: number;
}) {
  const now = useNow(500) + serverOffset;
  const remaining = view?.prepEndsAt ? view.prepEndsAt - now : null;
  const dotClass = status === "open" ? "on" : status === "closed" ? "off" : "warn";

  return (
    <header className="topbar">
      <div className="row" style={{ gap: "0.8rem" }}>
        <h1>
          <a href="#" style={{ color: "inherit", textDecoration: "none" }}>
            Drachenlande
          </a>
        </h1>
        <span className="chip" title="Raumcode">
          {code}
        </span>
        {view && <span className="muted small">{PHASE_TEXT[view.phase]}</span>}
      </div>
      <div className="row" style={{ gap: "1rem" }}>
        {remaining !== null && (
          <span
            className={`countdown${remaining < 60_000 ? " urgent" : ""}`}
            role="timer"
            aria-label={`Verbleibende Vorbereitungszeit ${formatCountdown(remaining)}`}
          >
            ⏳ {formatCountdown(remaining)}
          </span>
        )}
        <span className="row small muted" aria-live="polite">
          <span className={`dot ${dotClass}`} aria-hidden="true" />
          {STATUS_TEXT[status]}
        </span>
      </div>
    </header>
  );
}
