import type { DuelActionKind, PlayerView } from "@rpg/shared";
import { formatCountdown } from "../lib/format";
import { useNow } from "../lib/hooks";
import type { ConnStatus } from "../lib/useRoom";
import { ActionBar } from "./ActionBar";
import { CharacterSheet } from "./CharacterSheet";
import { DuelPanel } from "./DuelPanel";
import { StoryLog } from "./StoryLog";
import { WorldPanel } from "./WorldPanel";

/** Hauptansicht während Vorbereitung, Duell und Ende. */
export function GameView({
  view,
  status,
  serverOffset,
  onAction,
  onSwitchClass,
  onDuelAction,
  onRematch,
}: {
  view: PlayerView;
  status: ConnStatus;
  serverOffset: number;
  onAction: (text: string, skillId?: string) => boolean;
  onSwitchClass: (classId: string) => void;
  onDuelAction: (pick: { kind: DuelActionKind; skillId?: string; itemId?: string; text?: string }) => boolean;
  onRematch: () => void;
}) {
  const now = useNow(1000) + serverOffset;
  const knockedOutMs = view.knockedOutUntil ? view.knockedOutUntil - now : 0;
  const names: Record<string, string> = { [view.me.playerId]: view.me.name };
  if (view.other) names[view.other.playerId] = view.other.name;

  const disabledReason =
    status !== "open"
      ? "Keine Verbindung …"
      : view.gmBusy
          ? "Der Spielleiter schreibt …"
          : knockedOutMs > 0
            ? `Du bist bewusstlos – noch ${formatCountdown(knockedOutMs)}`
            : view.pendingUnlock
              ? "Triff zuerst deine Entscheidung."
              : null;

  return (
    <main className="game">
      <CharacterSheet sheet={view.me} phase={view.phase} onSwitchClass={onSwitchClass} />

      <div className="center">
        {view.other && (
          <div className="away" aria-live="polite">
            <span className={`dot ${view.other.online ? "on" : "off"}`} aria-hidden="true" />
            {view.other.withYou ? (
              <span>
                {view.other.name}
                {view.other.className && ` · ${view.other.className} Stufe ${view.other.level}`} ist hier.
              </span>
            ) : (
              <span>{view.other.name} ist gerade woanders.</span>
            )}
            {!view.other.online && <span>(nicht verbunden)</span>}
          </div>
        )}

        {view.duel && view.other && (
          <DuelPanel
            view={view}
            serverOffset={serverOffset}
            connected={status === "open"}
            onAction={onDuelAction}
            onRematch={onRematch}
          />
        )}

        <StoryLog entries={view.log} myId={view.me.playerId} gmBusy={view.gmBusy} names={names} />
        {view.phase === "prep" && <ActionBar view={view} disabledReason={disabledReason} onAction={onAction} />}
      </div>

      <WorldPanel view={view} />
    </main>
  );
}
