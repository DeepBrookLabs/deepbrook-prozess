# Projektkonfiguration

Die Projektwerte liegen als Markdown unter `docs/agents/`. `/projekt-anlegen` schreibt sie, die Skills lesen sie. Kein Skill trägt eigene Projektwerte; fehlt ein Wert, frag den Nutzer und trag ihn in die passende Datei ein.

| Datei | Inhalt |
|---|---|
| `issue-tracker.md` | GitHub-Befehle (Konvention von Matt Pocock) und am Ende der Abschnitt **Projektwerte** |
| `triage-labels.md` | Übersetzung der Triage-Rollen in die Label-Namen des Repos |
| `domain.md` | wo Glossar und ADRs liegen |
| `prozess.md` | Projektart, Nutzerbegriff, Assets-Spalte, Engine, Bereiche |

## Abschnitt Projektwerte in `issue-tracker.md`

```markdown
## Projektwerte

- **Repo:** `<owner>/<repo>`
- **Board:** Nummer `<n>`, Besitzer `<owner>`, <URL>
- **Board-ID:** `PVT_…`
- **Feld Status:** `PVTSSF_…`. Optionen: Specs `<id>`, Backlog `<id>`, Assets `<id>` (nur mit Assets-Spalte), Bereit `<id>`, In Arbeit `<id>`, Review `<id>`, Erledigt `<id>`
- **Feld Bereich:** `PVTSSF_…`. Optionen: <Bereich> `<id>`, … (dieselben Namen wie in `prozess.md`)
```

Befehle mit diesen Werten:

- Aufs Board legen: `gh project item-add <n> --owner <owner> --url <issue-url>`
- Item-ID eines Issues: `gh api graphql -f query='{repository(owner:"<owner>",name:"<repo>"){issue(number:<nr>){projectItems(first:5){nodes{id project{number}}}}}}' --jq '.data.repository.issue.projectItems.nodes[] | select(.project.number == <n>) | .id'`
- Status und Item-ID aller offenen Issues in **einer** Abfrage (für nachrückende Tickets, Karten in einer Spalte, Asset-Prüfung): `gh api graphql -f query='{repository(owner:"<owner>",name:"<repo>"){issues(states:OPEN,first:100){nodes{number title projectItems(first:5){nodes{id project{number} fieldValueByName(name:"Status"){... on ProjectV2ItemFieldSingleSelectValue{name}}}}}}}}' --jq '.data.repository.issues.nodes[] | {number, title, item: (.projectItems.nodes[] | select(.project.number == <n>))}'`. Statusnamen können ein Emoji-Präfix tragen, filtere mit `endswith("Review")`. Offene Spec-PRs analog über `pullRequests(states:OPEN)`.
- `gh project item-list` lädt das ganze Board samt Erledigt-Spalte und filtert erst danach; nimm es nur, wenn wirklich das ganze Board gebraucht wird (siehe Skill `prozess`, „Sparsame Ausgaben“).
- Offene Blocker eines Issues über REST zählen, das schont das GraphQL-Kontingent: `gh api repos/<owner>/<repo>/issues/<nr> --jq .issue_dependencies_summary.blocked_by`
- Status oder Bereich setzen: `gh project item-edit --project-id <Board-ID> --id <item-id> --field-id <Feld> --single-select-option-id <option-id>`
- Schlägt ein Aufruf mit einer ID fehl: `gh project field-list <n> --owner <owner> --format json` und die Projektwerte berichtigen.

## `prozess.md`

```markdown
# Prozess

- **Projektart:** Spiel | Anderes
- **Nutzerbegriff:** <Nutzer | Spieler | …>
- **Assets-Spalte:** ja | nein
- **Engine:** Godot | keine
- **Version:** <Datei>   (optional)

## Bereiche

| Bereich | Wofür |
|---|---|
| Spec | Spec-Issue mit seinen Tickets als Sub-Issues |
| Entscheidung | ADR, Recherche |
| … | … |

## Projektregeln

Optional: Regeln, die nur in diesem Projekt gelten und den Prozess-Skill ergänzen.
```

- Der **Nutzerbegriff** ist das Wort für die Menschen, die das Ergebnis benutzen (Standard „Nutzer“, bei Spielen „Spieler“). `/spec-idee` fragt damit nach dem Ziel der Idee.
- Die **Engine** bestimmt die Engine-Regeln des Projekts: Bei `Godot` ist der Skill `godot-regeln` installiert, CLAUDE.md lässt ihn vor Arbeit am Godot-Client laden, und vor jedem PR wird seine Prüfliste abgehakt (Skill `prozess`, „Ticket umsetzen“). `keine` steht bei Projektart Anderes und bei Spielen ohne Godot. Fehlt die Zeile (Projekt von vor der Engine-Frage), ergänzt sie ein erneuter Lauf von `/projekt-anlegen`.
- Die optionale Zeile **Version** nennt die Datei, in der das Projekt seine Version nach SemVer führt (z. B. `package.json`, `project.godot`). Der Ort ist Sache des Projekts. Steht sie da, erhöht die Abnahme einer Spec dort MINOR (PATCH auf 0; Skill `spec`). Fehlt die Zeile, führt das Projekt keine Version im Prozess und die Abnahme ändert daran nichts.
- Die **Bereiche** Spec und Entscheidung gibt es in jedem Projekt; die übrigen bringt die Projektart mit.
