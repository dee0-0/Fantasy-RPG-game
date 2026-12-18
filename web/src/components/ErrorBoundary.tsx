import { Component, type ReactNode } from "react";

/**
 * Fängt Programmfehler in der Oberfläche ab. Ohne das wäre bei einem Fehler
 * die ganze Seite weiss. Der Spielstand liegt sicher auf dem Server –
 * Neuladen genügt.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    console.error("Fehler in der Oberfläche:", error);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="center-page">
        <section className="panel stack" role="alert" style={{ textAlign: "center" }}>
          <h2>Ein Zauber ist fehlgeschlagen</h2>
          <p className="muted">Keine Sorge – dein Spielstand ist auf dem Server gespeichert.</p>
          <button className="primary" onClick={() => window.location.reload()}>
            Seite neu laden
          </button>
        </section>
      </main>
    );
  }
}
