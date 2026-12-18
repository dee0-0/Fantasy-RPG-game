# Chroniken der Drachenlande

Browserbasiertes Text-RPG für **2 Spieler** an zwei Laptops. Ein KI-Spielleiter (Claude) erzählt eine epische Fantasy-Welt; ein Cloudflare Worker sorgt für Regeln, Würfel und Zustand.

- **Frontend:** React + TypeScript + Vite → GitHub Pages
- **Backend:** Cloudflare Worker + Durable Object (ein Objekt pro Spielraum, WebSocket)
- **KI:** Anthropic Messages API, nur im Worker aufgerufen
- **Sprache:** Deutsch

Wie die Teile zusammenspielen: [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md)

## Status

| Schritt | Inhalt | Stand |
|---|---|---|
| 1 | Projektstruktur, README, Architektur | ✅ |
| 2 | Worker + Durable Object, Klassen/Skills, Claude-Aufruf, Validierung | ⏳ |
| 3 | React-Frontend: Lobby, Charakterbogen, Spielansicht | ⏳ |
| 4 | Würfel, Inventar, Quests, Pfad-Zähler, Freischaltung, Cooldowns | ⏳ |
| 5 | Limits, Fehlerbehandlung, Reconnect | ⏳ |
| 6 | Deployment (wrangler + GitHub Actions) | ⏳ |

## Lokal starten

Voraussetzung: Node.js 22+.

```bash
npm install

# Terminal 1 – Worker (http://localhost:8787)
cp worker/.dev.vars.example worker/.dev.vars   # dann eigenen API-Key eintragen
npm run dev:worker

# Terminal 2 – Frontend (http://localhost:5173)
cp web/.env.example web/.env.local
npm run dev:web
```

## Prüfen

```bash
npm test          # alle Tests (Vitest) in shared, worker, web
npm run typecheck # TypeScript-Prüfung
npm run build     # Produktions-Build des Frontends
```

## Sicherheit in einem Satz

Der API-Key liegt **nur** als Cloudflare-Secret im Worker (`wrangler secret put ANTHROPIC_API_KEY`), niemals im Frontend oder im Repo – `.dev.vars` ist deshalb in `.gitignore`.
