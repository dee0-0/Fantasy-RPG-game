import { useEffect } from "react";

/** Kurze Fehlermeldung unten, verschwindet nach 5 Sekunden. */
export function Toast({ message, stamp, onClose }: { message: string; stamp: number; onClose: () => void }) {
  useEffect(() => {
    const id = setTimeout(onClose, 5000);
    return () => clearTimeout(id);
  }, [stamp, onClose]);

  return (
    <div className="toast" role="alert">
      <span>{message}</span>
      <button className="small ghost" onClick={onClose} aria-label="Meldung schliessen">
        ✕
      </button>
    </div>
  );
}
