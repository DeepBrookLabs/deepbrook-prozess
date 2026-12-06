---
name: godot-regeln
description: Pflichtregeln und Prüfliste für Godot-Clients. Use when writing or changing Godot scenes or GDScript, or before opening a PR that touches the Godot client.
---

Engine-Regeln für Godot 4. Sie halten die Oberfläche im Editor sichtbar und änderbar: Der Entwickler öffnet jede Ansicht in Godot, stimmt sie dort ab und ändert einen Stil an einer Stelle. Die sechs Pflichtpunkte sind zugleich die **Prüfliste** für den PR.

## Pflichtpunkte

### 1. Festes Layout in `.tscn`

Rahmen, Kopf, Reiter, Formulare, Knöpfe und Platzhalter für Listen stehen in der Szene. Im Code bleibt nur Prozedurales: Geometrie, Shader, Effekte, Figuren, alles, was sich im Editor nicht sinnvoll zeichnen lässt.

```gdscript
# Falsch: Aufbau im Skript, im Editor bleibt ein leerer Rahmen
func _ready() -> void:
	var save := Button.new()
	save.text = "Speichern"
	$Box.add_child(save)
```

```
# Richtig: der Knopf steht in der Szene, das Skript verbindet nur
[node name="SaveButton" type="Button" parent="Box"]
unique_name_in_owner = true
text = "Speichern"
```

### 2. Wechselnde Einträge als eigene kleine Szene

Eine Zeile, Karte oder Zelle, die mehrfach vorkommt, ist eine eigene Szene. Der Screen instanziiert sie per `PackedScene`, hängt sie in den Baum und füllt sie danach über ein typisiertes `bind` oder `update`. Ein Tipp auf den Eintrag kommt als Signal zurück; die Eintragsszene kennt nur ihre eigenen Daten.

```gdscript
# Falsch: der Screen baut jede Zeile aus Einzelteilen
for item in items:
	var row := HBoxContainer.new()
	var label := Label.new()
	label.text = item.name
	row.add_child(label)
	%List.add_child(row)
```

```gdscript
# Richtig: item_row.gd
class_name ItemRow extends PanelContainer
signal opened(id: int)
var _id: int

func bind(id: int, title: String) -> void:
	_id = id
	%Title.text = title

func _on_pressed() -> void:
	opened.emit(_id)

# im Screen
const ITEM_ROW: PackedScene = preload("res://scenes/inventory/item_row.tscn")
var row: ItemRow = ITEM_ROW.instantiate()
%List.add_child(row)
row.bind(item.id, item.name)
row.opened.connect(_on_item_opened)
```

### 3. Stile aus dem Theme

Wiederkehrende Stile für Knöpfe, Texte und Karten sind Theme-Varianten (`theme_type_variation`). Je nach Zustand wechselt das Skript nur die Variante.

**Erster Screen:** Leg ein Projekt-Theme an (eine `.tres` mit `Theme`) und setz es in `project.godot` als Standard-Theme (`gui/theme/custom`); alle Varianten kommen dort hinein.

```gdscript
# Falsch: Farbe als Konstante und Override im Skript
const WARN_COLOR := Color(0.9, 0.3, 0.2)
%Status.add_theme_color_override("font_color", WARN_COLOR)
```

```gdscript
# Richtig: Varianten "StatusLabel" und "StatusLabelWarn" im Theme
%Status.theme_type_variation = &"StatusLabelWarn" if is_low else &"StatusLabel"
```

### 4. Screen-Skript koordiniert

Feste Teilansichten (Detail, Formular, Dialog) sind Instanzen in der Screen-Szene. Das Screen-Skript lädt Daten, füllt die Ansichten über ihre Methoden, schaltet sie per `visible` um und reagiert auf ihre Signale. Aufbau und Darstellungsdetails gehören in die Teilansichten.

```gdscript
# Falsch: der Screen erzeugt das Detail selbst und setzt dessen Felder einzeln
var detail := preload("res://scenes/inventory/item_detail.tscn").instantiate()
add_child(detail)
detail.get_node("Name").text = item.name
detail.get_node("Weight").text = str(item.weight)
```

```gdscript
# Richtig: ItemDetail ist eine Instanz in der Screen-Szene
func _on_item_opened(id: int) -> void:
	%ItemDetail.open(_items[id])
	%ItemDetail.visible = true
```

### 5. Gemeinsame Hilfen statt Kopie

Lade- und Fehlerlogik, Darstellungshilfen (Zeit, Zahlen, Einheiten) und Konstanten stehen an einer Stelle, die alle Screens nutzen. Regeln, die der Server entscheidet, fragt der Client ab oder bekommt sie mitgeliefert, statt sie nachzubauen.

```gdscript
# Falsch: jeder Screen formatiert selbst und rechnet die Serverregel nach
%Time.text = "%02d:%02d" % [mins / 60, mins % 60]
var can_build := wood >= 5 and workers >= 2
```

```gdscript
# Richtig: eine Hilfe für alle, die Erlaubnis kommt vom Server
%Time.text = Format.clock(mins)
var can_build: bool = project.buildable
```

### 6. Live-Updates verwenden Knoten wieder

Kommen neue Daten, füllt der Screen die vorhandenen Einträge neu und passt nur ihre Anzahl an. Eingaben, Fokus und Scrollposition bleiben dabei erhalten.

```gdscript
# Falsch: alles weg und neu, Scrollposition und Eingaben gehen verloren
for child in %List.get_children():
	child.queue_free()
for item in items:
	_add_row(item)
```

```gdscript
# Richtig: vorhandene Zeilen neu füllen, nur fehlende anlegen oder überzählige entfernen
while %List.get_child_count() < items.size():
	_add_row()
while %List.get_child_count() > items.size():
	var last := %List.get_child(-1)
	%List.remove_child(last)
	last.queue_free()
for i in items.size():
	(%List.get_child(i) as ItemRow).bind(items[i].id, items[i].name)
```

## Grundregeln

Sie gelten immer und haben keinen eigenen Prüfpunkt.

- **GDScript-Styleguide mit statischen Typen:** Variablen, Parameter und Rückgaben sind typisiert.
  ```gdscript
  # Falsch
  func damage(amount):
  	var left = hp - amount
  # Richtig
  func damage(amount: int) -> int:
  	var left: int = hp - amount
  ```
- **Knotenzugriff über eindeutige Namen:** Knoten, die ein Skript anspricht, tragen `unique_name_in_owner` und werden als `%Name` geholt, damit ein Umbau der Szene die Pfade nicht bricht.
  ```gdscript
  # Falsch
  $Margin/VBox/Header/Title.text = title
  # Richtig
  %Title.text = title
  ```
- **Autoloads nur für globale Dienste:** Sound, Spielstand oder ein Signal-Bus dürfen Autoloads sein; der Zustand eines einzelnen Screens bleibt im Screen. Jeder Autoload steht mit seinem Zweck in einer kurzen Liste der Projektdoku.
  ```gdscript
  # Falsch: Autoload "InventoryState" hält die Auswahl eines Screens
  InventoryState.selected_id = id
  # Richtig: der Screen hält seine Auswahl selbst, der Autoload ist ein Dienst
  _selected_id = id
  Sound.play(&"click")
  ```
- **Bausteine als Szenen:** Wiederkehrende Bausteine (Knöpfe, Karten, Zeilen) sind Szenen mit Theme-Varianten. Eine UI-Fabrik im Code, die sie per Hilfsfunktion zusammenbaut, widerspricht Punkt 1: Was sie baut, bleibt im Editor unsichtbar.
  ```gdscript
  # Falsch
  var card := UiFactory.make_card(title, icon)
  # Richtig
  var card: InfoCard = INFO_CARD.instantiate()
  ```

## Prüfliste im PR

Geh vor dem PR jeden Pflichtpunkt an der Änderung durch und übernimm die Liste in den PR-Text. Jeder Punkt endet in einem von drei Zuständen:

- **erfüllt:** abgehakt.
- **nicht betroffen:** die Änderung berührt den Punkt nicht; abgehakt mit Zusatz „nicht betroffen“.
- **Ausnahme:** der Punkt ist bewusst verletzt; abgehakt mit einem Satz Begründung (z. B. „Punkt 1: Kartengitter prozedural, weil die Felder aus Serverdaten berechnet werden“).

Ein verletzter Punkt ohne Begründung bleibt offen, und der PR ist nicht fertig.

```markdown
## Prüfliste Godot-Regeln

- [x] 1. Festes Layout in `.tscn`
- [x] 2. Wechselnde Einträge als eigene Szene
- [x] 3. Stile aus dem Theme
- [x] 4. Screen-Skript koordiniert
- [x] 5. Gemeinsame Hilfen statt Kopie: nicht betroffen
- [x] 6. Live-Updates verwenden Knoten wieder: Ausnahme, weil …
```

## Godot-Dokumentation

- [GDScript style guide](https://docs.godotengine.org/en/stable/tutorials/scripting/gdscript/gdscript_styleguide.html)
- [Static typing in GDScript](https://docs.godotengine.org/en/stable/tutorials/scripting/gdscript/static_typing.html)
- [Project organization](https://docs.godotengine.org/en/stable/tutorials/best_practices/project_organization.html)
- [Scene organization](https://docs.godotengine.org/en/stable/tutorials/best_practices/scene_organization.html)
- [Resources](https://docs.godotengine.org/en/stable/tutorials/scripting/resources.html)
- [GUI theme type variations](https://docs.godotengine.org/en/stable/tutorials/ui/gui_theme_type_variations.html)
