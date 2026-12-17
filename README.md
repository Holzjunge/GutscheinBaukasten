# Gutschein-Baukasten

Kleine WebApp, die aus den Bee-Team-Alpakas-Vorlagen ein Gutschein-PDF erzeugt
(Seite 1 innen, Seite 2 außen, beide A4 hochkant).

## Bedienung
1. „Gutschein für“ wählen (oder „Eigener Text“).
2. Freitext schreiben. Er verkleinert sich automatisch, wenn er lang wird.
3. Terminhinweis (Gabo) per Häkchen ein- oder ausblenden.
4. Gutscheincode eintragen, „Ausgestellt am“ ist heute vorausgefüllt.
5. „PDF erstellen“. Die Vorschau zeigt vorher beide Seiten.

Alles läuft im Browser. Es werden keine Daten hochgeladen oder gespeichert.

## Lokal starten
```bash
python3 -m http.server 8000   # dann http://localhost:8000 öffnen
```
(Direkt per Doppelklick auf `index.html` geht nicht, weil Browser dann keine Module laden.)

## Tests
```bash
npm install
npm test          # Layout, Text, PDF
npm run smoke     # Browser-Test mit Playwright, braucht pdfinfo/pdftotext
```

## Veröffentlichen (GitHub Pages)
Repository muss öffentlich sein. Unter *Settings → Pages* als Quelle **GitHub Actions** wählen.
Bei jedem Push auf `main` veröffentlicht `.github/workflows/pages.yml` die App.

## Technik und Schriften
- Layout: `src/layout.js` (Positionen aus der Vorlage, auf A4 skaliert), Vorschau `src/preview.js`, PDF `src/pdf.js` (jsPDF, lokal in `vendor/`).
- Grafiken stammen aus `reference/vorlage-alpakaspaziergang.pdf` (`scripts/extract-assets.sh`).
- Freie Ersatzschriften (SIL OFL): Comic Neue Bold Italic (Titel, Freitext), Michroma (Außenseite, statt „Federation“), Open Sans (Gültigkeitszeile, Terminhinweis).
- Zeichen außerhalb von Latin-1 plus gängiger Satzzeichen (z. B. Emoji) werden aus dem Text entfernt.
- Auf der Außenseite steht die E-Mail wie in der Vorlage: `info@bee-team-shop`.
