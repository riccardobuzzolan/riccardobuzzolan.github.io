# Sito personale (riccardobuzzolan.github.io)

## Scopo

Sito personale statico: ripetizioni a Schio e online, una selezione di progetti e i contatti.

## Stack

HTML, CSS e JavaScript nativi. Nessun framework, backend, database, autenticazione o variabile ambiente. Le dipendenze npm servono solo ai controlli (ESLint, Prettier).
Node: nessun `engines` nel package.json, la CI usa Node 22. In locale fnm usa quindi Node 26: da verificare.

## Comandi

- `npm ci`, poi `python -m http.server 8000` e apri http://localhost:8000/
- Prima del commit: `npm run check` e `npm audit --audit-level=high`
- Controlli singoli: `npm run format:check`, `npm run lint`, `npm run check:links`, `npm test`

## Repo e deploy

- GitHub: riccardobuzzolan/riccardobuzzolan.github.io (pubblico), branch main
- Produzione e canonical: https://riccardobuzzolan.github.io/ (GitHub Pages pubblica la radice di main)
- Vercel: nessun progetto collegato. riccardo-buzzolan-portfolio.vercel.app appartiene a `..\portfolio-redirect`
- Firebase: non usato

## Vincoli

- Il repo è pubblico: niente dati personali in `docs\`. Usare `_privato\`, che è nel .gitignore.
- Lavorare su branch e PR. Prima del merge verificare la CI e i viewport 320, 375, 390, tablet e desktop.
- Rollback: revert con una nuova PR. Non riscrivere la cronologia.
- GitHub Pages non permette header HTTP. Il CSP dell'iframe Memory Atlas si configura nel repo usa-memory-atlas.
- Font solo locali e di sistema (niente Google Fonts). Il video resta su thinkingods.com.
- Quando cambia il portfolio, aggiornare anche Notion, Figma e ChatGPT (vedi `..\CLAUDE.md`).

## Stato (22/12/2026)

Clone pulito di main e6416ff. Fuse il 22/12: PR #54 (cache della geometria dello squalo, contrasto del pulsante privacy) e PR #55 (CodeQL init e analyze a 4.39.7 insieme, gruppo Dependabot `codeql-action`). Chiuse #50 e #51, sostituite dalla #55. I branch remoti non sono stati cancellati.

## Prossimo intervento

Da verificare. Restano da allineare Notion, Figma e ChatGPT (vedi `..\CLAUDE.md`).
