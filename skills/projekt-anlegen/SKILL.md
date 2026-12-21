---
name: projekt-anlegen
description: Richtet ein Projekt im Entwicklungsprozess von DeepBrookLabs ein – Repo, Ordner und Vorlagen, Labels, Kanban-Board, Skills und Projektkonfiguration.
disable-model-invocation: true
---

Führt den Nutzer im aktuellen Ordner durchs Setup eines Projekts. Du führst das Gespräch; die festen Schritte erledigen die Skripte in `scripts/` neben dieser Datei (Node.js, ohne Abhängigkeiten); `<skill>` in den Befehlen unten ist der Ordner dieser Datei. Jedes Skript hat `--dry-run`: Lass es zuerst trocken laufen, zeig dem Nutzer die Ausgabe knapp und starte den Lauf, wenn sie passt. Was auf GitHub endgültig entfernt wird (Labels, Board-Optionen samt ihrer Kartenwerte), entfernt ein Skript nur, nachdem der Nutzer genau diesem Schritt zugestimmt hat. Sprich Deutsch, einfach und ohne Fachjargon; der Nutzer kann ein Anfänger sein.

## 1. Voraussetzungen

```
node <skill>/scripts/voraussetzungen.mjs
```

Das Skript prüft Git, Node.js, die GitHub CLI `gh` und die Anmeldung bei GitHub (mit den Berechtigungen `repo` und `project`) und ändert nichts. Claude Code läuft schon, sonst wärst du nicht hier. Findet die Shell `node` gar nicht, erklär die Installation selbst (Windows: PowerShell als Administrator öffnen, dann `winget install --id OpenJS.NodeJS.LTS -e`; macOS `brew install node`; Ubuntu/Debian `curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash - && sudo apt install -y nodejs`; sonst https://nodejs.org/).

Ist etwas offen, halte an und erklär jeden Punkt Schritt für Schritt mit dem Hinweis aus der Ausgabe:
- **Installation:** Frag, ob du den Befehl ausführen sollst; nur bei Ja ausführen. Danach müssen Terminal und Claude Code meist neu starten, und du vergisst dabei das Gespräch. Sag dem Nutzer deshalb vor dem Neustart ausdrücklich: „Schließ das Terminal, öffne ein neues im selben Ordner, starte Claude Code und gib wieder `/projekt-anlegen` ein. Das Setup prüft dann erneut und macht dort weiter, wo noch etwas fehlt.“
- **Selbst eingeben** (Anmeldung): Der Nutzer gibt den Befehl mit Präfix `!` ein, z. B. `! gh auth login`; fehlt ihm ein GitHub-Konto, erklär zuerst die Registrierung.

Starte das Skript danach erneut und mach erst weiter, wenn alles ✓ ist.

**Schon eingerichtet?** Gibt es im Ordner schon `docs/agents/prozess.md`, läuft das Projekt bereits mit dem Prozess. Dann gilt nur der Abschnitt „Bestehendes Projekt“ am Ende; die Schritte 2 bis 8 entfallen.

## 2. Fragen

Stell **genau eine Frage pro Nachricht**, jeweils mit einem Vorschlag, und warte auf die Antwort, bevor du die nächste stellst. Mehrere Fragen auf einmal verwirren Anfänger: Sie beantworten nur die letzte. Das gilt für alle Rückfragen im Setup, auch für die Unterfragen unten und die Fragen zu vorhandenen Dateien.

1. **Name** des Projekts. Schlag daraus den Repo-Namen vor (Kleinbuchstaben, Bindestriche).
2. **Konto:** unter dem eigenen GitHub-Konto (`gh api user --jq .login`) oder einer Organisation (`gh api user/orgs --jq '.[].login'`).
3. **Vision** in ein bis drei Sätzen: Was entsteht, für wen, was macht es besonders?
4. **Projektart:** „Was entwickelst du? Spiel / Anderes“. Die Projektarten liegen unter `vorlagen/projektarten/`.
   - **Spiel:** Stell die Fragen aus der Spalte „Nur wenn“ der Bereiche-Tabelle (z. B. „Hat dein Spiel einen Online-Teil?“). Jeder Bereich mit Ja geht als `--ja <Bereich>` an das Vorlagen-Skript.
     Frag danach die **Engine:** „Mit welcher Engine entwickelst du? Godot / andere / weiß noch nicht“. Liegt im Ordner oder einem Unterordner schon eine `project.godot`, schlag Godot vor. Bei Godot geht `--engine godot` an das Vorlagen-Skript; das Projekt bekommt dann den Skill `godot-regeln` mit Regeln und Prüfliste für den Godot-Client. Bei „andere“ und „weiß noch nicht“ entfällt das Argument (Engine `keine`); die Regeln lassen sich später mit einem erneuten `/projekt-anlegen` nachholen.
   - **Anderes:** Keine Engine-Frage. Frag nacheinander
     - das Wort für die Menschen, die das Ergebnis benutzen (Standard „Nutzer“, z. B. „Kunde“ oder „Leser“),
     - ob es eine Spalte Assets für Bilder und Grafiken geben soll (ja/nein),
     - welche Bereiche das Board außer Spec und Entscheidung bekommt: je Bereich ein Name und wofür er steht (z. B. „Oberfläche – Seiten und Bedienung“). Schlag zwei bis vier passend zur Vision vor.

     Die Farben verteilt das Skript der Reihe nach; der Nutzer muss keine wählen.

Fass die Antworten zusammen und hol dir ein Ja, bevor du etwas anlegst.

## 3. Repo

Ist der Ordner noch kein Git-Repo: `git init -b main`. Dann `gh repo create <owner>/<repo> --private --source . --remote origin`.

**Bestehendes Repo:** Hat der Ordner schon einen Remote (`git remote get-url origin`) oder gibt es das Repo auf GitHub schon, frag, ob es verwendet werden soll, und nimm dann dessen `<owner>/<repo>`. In einem bestehenden Repo ändern die folgenden Schritte nichts Vorhandenes ohne Rückfrage; die Trockenläufe zeigen, was schon da ist.

## 4. Vorlagen

```
node <skill>/scripts/vorlagen.mjs --repo <owner>/<repo> --name "<Name>" --vision "<Vision>" --projektart spiel [--ja Server] [--engine godot] --dry-run
```

Bei Anderes statt `--ja`: `--projektart anderes --nutzerbegriff <Wort> --assets ja|nein --bereich "<Name>::<Wofür>"` je Bereich. Das Skript legt Ordner und Dateien an (CLAUDE.md, README.md, GLOSSARY.md, `.gitignore` mit `inbox/`, `docs/`, Spec-Issue-Vorlage) und schreibt `docs/agents/prozess.md`. Die letzte Zeile nennt die Argumente für das Board-Skript.

Vorhandene Dateien lässt das Skript stehen und nennt sie im Trockenlauf als „vorhanden“ (in eine vorhandene `.gitignore` kommt nur `inbox/` dazu). Frag für jede vorhandene Datei, was passieren soll, und erklär kurz, wofür die Vorlage da ist:
- **lassen** (Standard): nichts weiter.
- **ergänzen:** Die Vorlage kommt unten an die Datei; sinnvoll für `CLAUDE.md`, damit der Verweis auf den Prozess dazukommt. Argument `--ergaenzen <Datei>`.
- **ersetzen:** Die Vorlage ersetzt die Datei. Argument `--ueberschreiben <Datei>`.

Ohne Ja zu ergänzen oder ersetzen bleibt die Datei unverändert. Zeig den Trockenlauf mit den gewählten Argumenten noch einmal, bevor du startest.

## 5. Labels

```
node <skill>/scripts/labels.mjs --repo <owner>/<repo> --dry-run
```

Listet der Trockenlauf GitHub-Standard-Labels, frag, ob sie entfernt werden sollen; nur bei Ja kommt `--remove-defaults` dazu. Will der Trockenlauf vorhandene Labels mit gleichem Namen ändern (Farbe, Beschreibung), frag vorher; ohne Ja überspring den Lauf und sag dem Nutzer, welche Labels vom Prozess abweichen. Eigene Labels des Projekts bleiben immer unberührt.

## 6. Board

Die Argumente aus der letzten Zeile des Vorlagen-Skripts:

```
node <skill>/scripts/board.mjs --repo <owner>/<repo> --assets ja --bereich "…" … --dry-run
```

Ist mit dem Repo schon ein Board verknüpft, hält das Skript an und nennt es. Frag, ob trotzdem ein neues Board entstehen soll; nur bei Ja mit `--neues-board` starten. Sonst überspring den Schritt, und die IDs in `docs/agents/issue-tracker.md` trägst du mit dem Nutzer von Hand ein (`gh project field-list <nr> --owner <owner> --format json`).

Das Skript kopiert das Vorlage-Board, verknüpft es mit dem Repo, setzt Spalten und Bereiche und schreibt die IDs in `docs/agents/issue-tracker.md`. Spalten und Bereiche, die es dabei entfernt, entfernt es nur auf der frischen Kopie; ein vorhandenes Board fasst es nicht an. Meldet es eine ausgeschaltete Automatik, gib dem Nutzer den Link und bitte ihn, sie einzuschalten.

## 7. Skills

```
node <skill>/scripts/skills.mjs --dry-run
```

Installiert die Skills als Kopie nach `.claude/skills/` (`--copy`) und schreibt `skills-lock.json`. Die Engine liest das Skript aus `docs/agents/prozess.md`; bei Godot kommt `godot-regeln` dazu. Skills, die `skills-lock.json` schon nennt, installiert es nicht erneut; stehen sie dort noch nicht als Kopie, stellt es sie um (siehe „Skills auf Kopie umstellen“).

## 8. Abschluss

1. `git add -A`, Commit „Projekt angelegt“, `git push -u origin main`.
2. Prüf, dass `docs/agents/` die vier Dateien `issue-tracker.md`, `triage-labels.md`, `domain.md` und `prozess.md` enthält und `issue-tracker.md` den Abschnitt Projektwerte hat.
3. Zeig dem Nutzer Repo- und Board-Link und erklär den nächsten Schritt in einem Satz: Claude Code neu starten, damit die Skills geladen werden, dann die erste Idee mit `/spec-idee` festhalten. Dateien wie Konzeptbilder oder Notizen kann er jederzeit in `inbox/` legen.

## Bestehendes Projekt

Ein erneuter Lauf ergänzt nur, was seit dem Setup dazugekommen ist: die Engine und die Ablage der Skills als Kopie. Sonst ändert er nichts. Soll das Board ein neues Bereich-Set bekommen, gilt stattdessen „Bereiche umziehen“.

Prüf zuerst die Ablage: Fehlt in `skills-lock.json` bei einem Skill `"installMode": "copy"` oder nennt `git ls-files .agents` etwas, schlag dem Nutzer „Skills auf Kopie umstellen“ vor und führ es nach seinem Ja aus, bevor du mit der Engine weitermachst.

1. Lies `docs/agents/prozess.md`. Steht dort schon eine Zeile `- **Engine:** …`, ist für die Engine nichts zu tun; sag das dem Nutzer und hör auf.
2. Bei Projektart Spiel stell die Engine-Frage wie in Schritt 2 (mit Vorschlag Godot bei vorhandener `project.godot`). Bei Projektart Anderes fragst du nicht.
3. Leg einen Branch an (Skill `prozess`, „Ticket umsetzen“).
4. Vorlagen-Skript nur mit der Engine, erst trocken:
   ```
   node <skill>/scripts/vorlagen.mjs [--engine godot] --dry-run
   ```
   Es ergänzt die Zeile Engine in `prozess.md` und bei Godot die Zeile zu `godot-regeln` unter „Arbeitsregeln“ in `CLAUDE.md`. Andere Argumente lehnt es hier ab.
5. `node <skill>/scripts/skills.mjs --dry-run`: Es installiert nur fehlende Skills, also bei Godot `godot-regeln`.
6. Commit „Engine im Setup ergänzt“, PR öffnen und dem Nutzer zum Mergen geben. Danach Claude Code neu starten, damit der neue Skill geladen wird.

## Skills auf Kopie umstellen

Für Projekte, deren Skills noch auf `.agents/skills/` verlinkt sind (Junctions unter `.claude/skills/`, `.agents/` im Repo), oder wenn ein Branch-Wechsel unter Windows „unable to create file .claude/skills/…“ meldet. Danach liegt jeder Skill einmal im Repo, unter `.claude/skills/`.

1. Leg einen Branch an (Skill `prozess`, „Ticket umsetzen“).
2. `node <skill>/scripts/skills.mjs --dry-run`, dann ohne `--dry-run`. Es setzt in `skills-lock.json` bei jedem Skill `"installMode": "copy"` und stellt alle mit `npx skills install --force` auf demselben Stand als Kopie wieder her.
3. `.agents/` in die `.gitignore` (Block wie in der Vorlage) und, falls `git ls-files .agents` etwas nennt, `git rm -r --cached --quiet .agents`. Der Ordner bleibt lokal liegen; `npx skills update` legt dort eine zweite Kopie ab.
4. Prüf: `git ls-files .agents` ist leer, unter `.claude/skills/` liegt keine Verlinkung mehr (Windows: `cmd /c dir .claude\skills` zeigt kein `<JUNCTION>`).
5. Commit „Skills als Kopie“, PR öffnen und dem Nutzer zum Mergen geben. Nach dem Merge prüft ein Wechsel auf `main` und zurück, dass Git keine Fehler mehr meldet.

## Bereiche umziehen

Nur wenn der Nutzer ein bestehendes Board auf ein neues Bereich-Set umstellen will (z. B. nach einer neuen Projektart). Das Skript legt die neuen Bereiche an, setzt jede Karte um und **entfernt danach die alten Bereiche endgültig**.

1. Board-Nummer und Besitzer stehen in `docs/agents/issue-tracker.md` unter Projektwerte. Leg einen Branch an (Skill `prozess`, „Ticket umsetzen“), denn danach ändern sich die Options-IDs dort.
2. Frag das neue Set (wie in Schritt 2 unter Anderes) und für jeden alten Bereich, der darin fehlt, wohin seine Karten sollen. Spec und Entscheidung bleiben immer.
3. Erst trocken:
   ```
   node <skill>/scripts/bereich-umzug.mjs --owner <Konto> --board <Nummer> --bereich "<Name>::<Wofür>" … --zuordnung "<Alt>=<Neu>" … --dry-run
   ```
   Der Trockenlauf listet jede Karte mit altem und neuem Bereich. Zeig ihn dem Nutzer.
4. Sag dem Nutzer vor dem echten Lauf ausdrücklich:
   - Die alten Bereiche entfallen endgültig; zurückholen lassen sie sich nicht.
   - **Archivierte Karten** sieht das Skript nicht (GitHub liefert sie nicht aus). Sie behalten keinen Bereich, der entfällt. Soll eine ihn behalten, holt der Nutzer sie vorher aus dem Archiv und der Trockenlauf läuft erneut.
5. Den echten Lauf (ohne `--dry-run`) startest du erst nach einem ausdrücklichen Ja zu genau diesem Trockenlauf.
6. Trag die neuen Options-IDs des Felds Bereich in `docs/agents/issue-tracker.md` ein (`gh project field-list <nr> --owner <owner> --format json`), passe die Bereiche in `docs/agents/prozess.md` an, Commit und PR.
