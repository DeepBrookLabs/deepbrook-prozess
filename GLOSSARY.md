# Glossar

Begriffe des Entwicklungsprozesses, den dieses Paket liefert. Die Begriffe eines Projekts selbst (Spielwelt, Fachsprache) stehen im Glossar des Projekts.

**Projektart**
Die Art dessen, was ein Projekt entwickelt (zum Start nur *Spiel*; sonst *Anderes*). Eine Projektart ist eine Datei unter `skills/projekt-anlegen/vorlagen/projektarten/` und bündelt Bereiche, Assets-Spalte und Nutzerbegriff.
_Vermeiden:_ Projekttyp, Template

**Bereich**
Ein Feld auf dem Kanban-Board, das den Schwerpunkt eines Issues zeigt (z. B. Gameplay, Oberfläche, Technik). *Spec* und *Entscheidung* gibt es in jedem Projekt, die übrigen bringt die Projektart mit.
_Vermeiden:_ Kategorie, Komponente

**Inbox**
Der git-ignorierte Ordner `inbox/`, in den der Nutzer Dateien (Konzeptbilder, Notizen, PDFs) legt. Der Agent greift sie beim Arbeiten auf und verschiebt sie an ihren festen Ort im Repo, sobald sie in eine Spec oder ein Ticket eingehen.
_Vermeiden:_ Ablage, Eingangsordner

**Spec-Idee**
Eine noch nicht gegrillte Idee für eine Spec: ein Spec-Issue mit Label `ready-to-grill` in der Spalte Specs, angelegt per `/spec-idee`.
_Vermeiden:_ Feature-Wunsch, Vorschlag

**Projektkonfiguration**
Die Markdown-Dateien unter `docs/agents/` mit den Werten eines Projekts (Repo, Board- und Feld-IDs, Labels, Bereiche, Nutzerbegriff). `/projekt-anlegen` schreibt sie, die Skills lesen sie.
_Vermeiden:_ Settings, Config

**Nutzerbegriff**
Das Wort, mit dem ein Projekt die Menschen bezeichnet, die das Ergebnis benutzen (Standard „Nutzer“, bei Spielen „Spieler“). `/spec-idee` fragt damit nach dem Ziel einer Idee.
_Vermeiden:_ Zielgruppe, Persona

**Engine**
Der Wert in `prozess.md` (`Godot` oder `keine`), der bestimmt, welche Engine-Regeln ein Projekt hat.
_Vermeiden:_ Framework, Plattform

**Prüfungsart**
Wie ein Abnahmekriterium geprüft wird: *automatisierter Test*, *Agentenprüfung* (der Agent prüft selbst und belegt es, z. B. CI-Lauf, API, Logs, Browser) oder *Prüfung von Hand* (nur, wenn ein Mensch handeln, urteilen oder auf etwas zugreifen muss, das der Agent nicht erreicht). Steht in der Testnaht jedes AK; Regeln im Skill `prozess`, Abschnitt „Prüfungsarten“.
_Vermeiden:_ manueller Test, Handtest (für Agentenprüfungen)

**Engine-Regeln**
Ein Skill mit Pflichtregeln und Prüfliste für eine Engine, z. B. `godot-regeln`. Der Agent lädt ihn vor Arbeit am Client und hakt die Prüfliste vor dem PR im PR-Text ab. Weitere Engines kämen als eigener Skill dazu.
_Vermeiden:_ Styleguide, Coding-Standards
