# Gutschein-Baukasten – Design (kurz)

## Ziel
Kleine statische WebApp, mit der das Bee-Team Alpakas-Team schnell Gutschein-PDFs
(Innenseite + Außenseite) aus den vorhandenen Vorlagen erzeugt. Nutzung per Link (GitHub Pages).

## Nicht-Ziele
Kein Server, keine Zahlung, keine Code-Prüfung/-Datenbank, keine Liste ausgestellter Gutscheine.

## Approaches
1. HTML/CSS + Browser-Druck: einfach, aber unterschiedliche Seitengrößen unzuverlässig. Verworfen.
2. **Layout-Beschreibung → Canvas-Vorschau + jsPDF (gewählt)**: exakte Seitengrößen, rein clientseitig.
3. Server-PDF: unnötiger Hosting-Aufwand. Verworfen.

## Entscheidungen (vom Nutzer)
- Hosting: öffentliches Repo, GitHub Pages; Nutzung durch Team per Link.
- Ausgabe: 1 PDF, 2 Seiten (beide Seiten A4 hochkant, gleich groß; Vorlagen haben fast A4-Seitenverhältnis und werden gleichmäßig auf A4 skaliert; Außentexte um 180° gedreht wie in der Vorlage).
- Titel „Gutschein für“ + Zeile 2: Dropdown (einen Alpakaspaziergang, ein Alpakapicknick, deinen Geburtstag, deine Feier) + „Eigener Text“.
- Freitext darunter komplett frei (mehrzeilig).
- Terminhinweis („Terminabsprache mit Gabo, Tel: 0151 24 183 184“) fest, per Häkchen abschaltbar.
- Außenseite: Code = freies Textfeld; „ausgestellt am“ = heute, änderbar; „Der Gutschein ist 3 Jahre gültig.“ fest; Kontaktdaten fest.
- Grafiken: aus den Vorlagen-PDFs extrahiert. Schrift: Comic Neue kursiv (frei) statt Comic Sans.

## Meine Entscheidungen (Builder)
- Keine Build-Tools: statisches HTML/JS, jsPDF und Schrift lokal im Repo (kein CDN).
- Ein Layout-Modul liefert Zeichenbefehle; Vorschau und PDF nutzen dieselben.
- Freitext: automatische Schriftverkleinerung, wenn er den Platz überschreitet.
