# Spiel online stellen (Deployment)

Am Ende läuft das Spiel unter **https://dee0-0.github.io/Fantasy-RPG-game/**.

Es gibt zwei Teile, die getrennt online gehen:

| Teil | Wohin | Wie |
|---|---|---|
| Server (`worker/`) | Cloudflare | einmalig von Hand mit `wrangler deploy` (bei Änderungen am Server wiederholen) |
| Frontend (`web/`) | GitHub Pages | automatisch durch GitHub Actions bei jedem Push auf `main` |

Reihenfolge: **1 → 2 → 3 → 4**. Dauert beim ersten Mal ca. 20 Minuten.

---

## 1. API-Key bei Anthropic holen

1. In der [Claude Console](https://console.anthropic.com/) anmelden (eigenes Konto, unabhängig von einem Claude-Abo).
2. **Billing**: Guthaben aufladen (vorausbezahlt – ist es leer, antwortet der Spielleiter einfach nicht mehr; es entsteht keine Rechnung).
3. **Empfohlen:** Unter *Limits* ein monatliches Ausgabenlimit setzen, z. B. 5 $.
4. **API Keys** → *Create Key* → Namen wie „drachenlande“ vergeben → Key kopieren (beginnt mit `sk-ant-`).

> ⚠️ Den Key **nie** in eine Datei im Repo, in einen Chat oder in einen Screenshot. Er gehört nur in Schritt 2.4.

## 2. Server bei Cloudflare veröffentlichen

1. Kostenloses Konto auf [cloudflare.com](https://dash.cloudflare.com/sign-up) anlegen.
2. Im Terminal, im Projektordner:
   ```bash
   npm install
   cd worker
   npx wrangler login        # öffnet den Browser, dort "Allow" klicken
   npx wrangler deploy
   ```
   Beim allerersten Mal fragt Cloudflare evtl. nach einer **workers.dev-Subdomain** (z. B. `dee0`). Die Ausgabe endet mit einer Adresse wie
   `https://fantasy-rpg-worker.dee0.workers.dev` → **diese Adresse notieren**.
3. Testen: Die Adresse + `/api/health` im Browser öffnen → `{"ok":true}`.
4. API-Key als Secret hinterlegen (wird verschlüsselt bei Cloudflare gespeichert):
   ```bash
   npx wrangler secret put ANTHROPIC_API_KEY
   ```
   Den Key aus Schritt 1 einfügen und Enter drücken. (Die Eingabe ist unsichtbar – das ist normal.)

Das Modell (`claude-haiku-5-5`) und die erlaubte Herkunft (`https://dee0-0.github.io`) stehen bereits in `worker/wrangler.jsonc`.

## 3. GitHub einrichten (einmalig)

Im Repo auf github.com:

1. **Settings → Pages → Build and deployment → Source:** „GitHub Actions“ wählen.
2. **Settings → Secrets and variables → Actions → Reiter „Variables“ → New repository variable:**
   - Name: `WORKER_URL`
   - Wert: die Adresse aus Schritt 2.2, z. B. `https://fantasy-rpg-worker.dee0.workers.dev` (ohne `/` am Ende)

   Das ist eine *Variable*, kein Secret – die Adresse ist ohnehin öffentlich.

## 4. Veröffentlichen

Die Arbeit liegt auf dem Branch `claude/bold-lamport-h375iy`. Sobald sie auf `main` ist (Pull Request erstellen und mergen), startet automatisch der Workflow **„CI & GitHub Pages“** (Reiter *Actions*):

1. Tests & Typecheck
2. Frontend bauen und auf GitHub Pages veröffentlichen

Nach 1–2 Minuten ist das Spiel erreichbar: **https://dee0-0.github.io/Fantasy-RPG-game/**

## Prüfen

1. Seite öffnen → „Raum erstellen“ → Name + Klasse → Raumcode erscheint.
2. Am zweiten Laptop den Link öffnen → beitreten → beide „Bereit!“.
3. Der Spielleiter sollte nach wenigen Sekunden den Prolog erzählen.

## Wenn etwas nicht klappt

| Problem | Ursache / Lösung |
|---|---|
| Seite weiss oder 404 | Pages-Quelle nicht auf „GitHub Actions“ (3.1) oder Workflow noch nicht fertig (Reiter *Actions*). |
| Workflow bricht ab: „WORKER_URL fehlt“ | Variable aus 3.2 fehlt oder ist falsch benannt. |
| „Server nicht erreichbar“ | `WORKER_URL` falsch, oder Worker nicht deployt (2.3 testen). |
| Im Browser-Konsole: CORS-Fehler | Die Seite läuft unter einer anderen Adresse als `https://dee0-0.github.io` → `ALLOWED_ORIGINS` in `worker/wrangler.jsonc` anpassen und `npx wrangler deploy`. |
| „Der Spielleiter ringt um Worte…“ | Secret fehlt (2.4), Key ungültig oder Guthaben leer. Live-Logs ansehen: `cd worker && npx wrangler tail`. |

## Später etwas ändern

- **Frontend geändert** → auf `main` pushen, der Rest passiert automatisch.
- **Server geändert** (`worker/`) → `cd worker && npx wrangler deploy`.
- **Anderes Modell** → `CLAUDE_MODEL` in `worker/wrangler.jsonc` ändern, dann `npx wrangler deploy`.
- **Key austauschen** → `npx wrangler secret put ANTHROPIC_API_KEY` erneut ausführen, alten Key in der Console löschen.
