# Chroniken der Drachenlande

Browserbasiertes Text-RPG für **2 Spieler** an zwei Laptops. Ein KI-Spielleiter (Claude) erzählt eine epische Fantasy-Welt; ein Cloudflare Worker sorgt für Regeln, Würfel und Zustand.

**Spielidee:** Jeder hat 10–15 Minuten, um in seinem eigenen Abenteuer den Charakter so stark wie möglich zu machen – Erfahrung, Ausrüstung, Quests und vielleicht eine geheime Klasse. Danach treffen sich beide in der Arena von Valdris zum Duell.

- **Frontend:** React + TypeScript + Vite → GitHub Pages
- **Backend:** Cloudflare Worker + Durable Object (ein Objekt pro Spielraum, WebSocket)
- **KI:** Anthropic Messages API (Claude Haiku 5.5), nur im Worker aufgerufen
- **Sprache:** Deutsch

**Spielen:** https://dee0-0.github.io/Fantasy-RPG-game/ (nach der Einrichtung in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md))

Wie die Teile zusammenspielen: [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md)

## Status

| Schritt | Inhalt | Stand |
|---|---|---|
| 1 | Projektstruktur, README, Architektur | ✅ |
| 2 | Worker + Durable Object, Klassen/Skills, Claude-Aufruf, Validierung, Würfel, Inventar, Quests, Pfad-Zähler, Cooldowns | ✅ |
| 3 | React-Frontend: Lobby, Charakterbogen, Spielansicht, Freischalt-Szene | ✅ |
| 4 | Duell (Runden, Skill-Wirkungen, Konter, Tränke), Revanche, Balance-Simulation | ✅ |
| 5 | Limits, Fehlerbehandlung, Reconnect, Aufräumen alter Räume | ✅ |
| 6 | Deployment (wrangler + GitHub Actions) | ✅ (Einrichtung: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)) |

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

Dann `http://localhost:5173` in **zwei** Browserfenstern öffnen (z. B. eins davon privat/inkognito – sonst teilen sich beide dasselbe Spieler-Token).

### Ohne API-Key testen (kostenlos)

In `worker/.dev.vars` die Zeile `GM_MODE=fake` aktivieren (und für einen schnellen Test `DEV_PREP_SECONDS=60`, dann dauert die Vorbereitung nur eine Minute). Dann antwortet ein Test-Spielleiter mit festen Texten statt Claude. Er reagiert auf Stichwörter, z. B. führt „Ich lese das verbotene Buch über die Toten“ als Magier nach ein paar Zügen zur Nekromanten-Freischaltung. Alle Regeln und Obergrenzen gelten genauso.

## Prüfen

```bash
npm test          # alle Tests (Vitest) in shared, worker, web
npm run typecheck # TypeScript-Prüfung
npm run build     # Produktions-Build des Frontends
npm run balance -w worker   # Balance-Simulation: jede Klasse 100× gegen jede andere
```

## Sicherheit in einem Satz

Der API-Key liegt **nur** als Cloudflare-Secret im Worker (`wrangler secret put ANTHROPIC_API_KEY`), niemals im Frontend oder im Repo – `.dev.vars` ist deshalb in `.gitignore`.
