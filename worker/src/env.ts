/** Alles, was der Worker von Cloudflare bekommt (Bindings, Vars, Secrets). */
export interface Env {
  ROOMS: DurableObjectNamespace;
  /** Zähler für Limits (z. B. Räume pro IP) */
  LIMITER: DurableObjectNamespace;
  /** Kommagetrennte Liste erlaubter Origins, z. B. "https://dee0-0.github.io" */
  ALLOWED_ORIGINS: string;
  CLAUDE_MODEL: string;
  /** "fake" = Spielleiter ohne KI (nur lokal zum Testen). Sonst Claude. */
  GM_MODE?: string;
  /** Nur lokal: Vorbereitung dauert so viele Sekunden statt 10–15 Minuten. */
  DEV_PREP_SECONDS?: string;
  /** Secret – nur per `wrangler secret put` gesetzt, nie im Repo. */
  ANTHROPIC_API_KEY: string;
}
