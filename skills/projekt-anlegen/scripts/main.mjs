// Start-Check der Skripte: läuft das Modul als Skript (node x.mjs) oder wird es nur importiert (Tests)?
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Vergleicht beide Pfade nach Auflösen aller Links. `npx skills add -g` legt den Skill als Link an
// (~/.claude/skills/… → ~/.agents/skills/…); Node liefert für import.meta.url den echten Pfad,
// process.argv[1] aber den Pfad über den Link.
export function isMain(metaUrl, argv1 = process.argv[1]) {
  if (!argv1) return false;
  try {
    return realpathSync.native(argv1) === realpathSync.native(fileURLToPath(metaUrl));
  } catch {
    return false;
  }
}
