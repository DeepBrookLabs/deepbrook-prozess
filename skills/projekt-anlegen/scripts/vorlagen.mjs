#!/usr/bin/env node
// Kopiert die Projektvorlagen in einen Projektordner und schreibt docs/agents/prozess.md.
//
//   node vorlagen.mjs --repo <owner>/<repo> --name <Name> --vision <Text> --projektart spiel [--ja <Bereich> …]
//                     [--ueberschreiben <Datei> …] [--ergaenzen <Datei> …] [--dir <Projektordner>] [--dry-run]
//   node vorlagen.mjs … --projektart anderes --nutzerbegriff <Wort> --assets ja|nein --bereich <Bereich> […]
//   node vorlagen.mjs [--engine godot|keine] [--dir <Projektordner>] [--dry-run]   (bestehendes Projekt)
//
// --projektart    Datei unter vorlagen/projektarten/ (ohne .md) oder „anderes“
// --ja            Bereich der Projektart, dessen Frage („Nur wenn“) der Nutzer mit Ja beantwortet hat
// --engine       godot oder keine (Standard), nur bei Projektart Spiel; bei godot kommt der Skill godot-regeln dazu
// --nutzerbegriff, --assets, --bereich  nur bei „anderes“; --bereich wie bei board.mjs ("Name:FARBE:Wofür")
// --ueberschreiben  vorhandene Datei (Pfad im Projekt, z. B. README.md) durch die Vorlage ersetzen;
//                  nur nach Zustimmung des Nutzers
// --ergaenzen     Vorlage unten an eine vorhandene Datei anhängen (z. B. CLAUDE.md); nur nach Zustimmung
// --dir           Projektordner, Standard: aktueller Ordner
// --dry-run       gibt nur aus, was passieren würde, und ändert nichts
//
// Vorhandene Dateien bleiben unverändert und werden als „vorhanden“ gemeldet, außer sie stehen bei
// --ueberschreiben oder --ergaenzen; nur in eine vorhandene .gitignore werden inbox/ und .agents/ immer ergänzt. Am Ende stehen die Argumente für board.mjs.
//
// Bestehendes Projekt (docs/agents/prozess.md ist da): Der Lauf ergänzt nur die fehlende Engine-Zeile in
// prozess.md und bei Godot die Skill-Zeile in CLAUDE.md; sonst ändert er nichts. Dann sind nur --engine,
// --dir und --dry-run erlaubt.

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parseBereich, assignColors } from './board.mjs';
import { isMain } from './main.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const VORLAGEN = path.join(here, '..', 'vorlagen');
const PROJEKT = path.join(VORLAGEN, 'projekt');
const PROJEKTARTEN = path.join(VORLAGEN, 'projektarten');

const FIXED = [
  { name: 'Spec', description: 'Spec-Issue mit seinen Tickets als Sub-Issues' },
  { name: 'Entscheidung', description: 'ADR, Recherche' },
];
export const SKILL_ZEILE = '- Vor Arbeit am Godot-Client lade den Skill `godot-regeln`.';
const PROZESS_MD = path.join('docs', 'agents', 'prozess.md');
// Einträge, die jede .gitignore braucht, mit ihrem Block zum Anhängen. `npx skills update` legt neben
// .claude/skills/ eine zweite Kopie unter .agents/ an; sie bleibt lokal, damit jeder Skill einmal im Repo liegt.
const GITIGNORE = [
  { entry: 'inbox/', block: '# Ablage des Nutzers, siehe Skill prozess\ninbox/\n' },
  { entry: '.agents/', block: '# Zweite Kopie der Skills von `npx skills update`; im Repo gilt .claude/skills/\n.agents/\n' },
];

const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());

export function parseProjektart(md) {
  const value = (label) => md.match(new RegExp(`\\*\\*${label}:\\*\\*\\s*(.+)`))?.[1].trim();
  const section = md.split(/^## Bereiche\s*$/m)[1] ?? '';
  const rows = section.split('\n').filter((l) => l.trim().startsWith('|')).slice(2);
  return {
    nutzerbegriff: value('Nutzerbegriff'),
    assets: value('Assets-Spalte'),
    bereiche: rows.map((row) => {
      const [name, color, description, frage = ''] = cells(row);
      return { name, color, description, frage };
    }),
  };
}

export function projektarten() {
  return readdirSync(PROJEKTARTEN).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
}

export function loadProjektart(art) {
  const file = path.join(PROJEKTARTEN, `${art}.md`);
  if (!existsSync(file)) throw new Error(`Unbekannte Projektart „${art}“; vorhanden: ${projektarten().join(', ')} oder anderes`);
  return parseProjektart(readFileSync(file, 'utf8'));
}

// Bereiche ohne Frage immer, mit Frage nur, wenn der Nutzer sie mit Ja beantwortet hat.
export function selectBereiche(bereiche, ja) {
  const yes = new Set(ja.map((n) => n.toLowerCase()));
  for (const name of yes) {
    const b = bereiche.find((x) => x.name.toLowerCase() === name);
    if (!b) throw new Error(`--ja ${name}: diesen Bereich hat die Projektart nicht`);
    if (!b.frage) throw new Error(`--ja ${name}: der Bereich hat keine Frage, er ist immer dabei`);
  }
  return bereiche.filter((b) => !b.frage || yes.has(b.name.toLowerCase()));
}

// Eine Zeile, die nur aus einem leeren Platzhalter besteht, fällt ganz weg.
export const render = (text, values) => text
  .replace(/^\{\{(\w+)\}\}\r?\n/gm, (m, key) => (values[key] === '' ? '' : m))
  .replace(/\{\{(\w+)\}\}/g, (m, key) => (key in values ? values[key] : m));

// Engine aus --engine: Godot nur bei Projektart Spiel, sonst keine.
export function engineValue(projektart, engine) {
  if (engine === undefined || engine === 'keine') return 'keine';
  if (engine !== 'godot') throw new Error(`--engine erwartet godot oder keine, nicht „${engine}“`);
  if (projektart.toLowerCase() !== 'spiel') throw new Error('--engine godot gibt es nur bei Projektart Spiel');
  return 'Godot';
}

export const engineValues = (engine) => ({ engine, engineregeln: engine === 'Godot' ? SKILL_ZEILE : '' });

const readValue = (md, label) => md.match(new RegExp(`^- \\*\\*${label}:\\*\\*\\s*(.+?)\\s*$`, 'm'))?.[1];
export const readEngine = (prozess) => readValue(prozess, 'Engine');
export const readProjektart = (prozess) => readValue(prozess, 'Projektart');

const eolOf = (text) => (text.includes('\r\n') ? '\r\n' : '\n');

// Engine-Zeile unter die letzte Kopfzeile (- **…:** …) vor dem ersten Abschnitt; eine vorhandene bleibt.
export function addEngineLine(prozess, engine) {
  if (readEngine(prozess) !== undefined) return prozess;
  const eol = eolOf(prozess);
  const lines = prozess.split(/\r?\n/);
  const end = lines.findIndex((l, i) => i > 0 && l.startsWith('## '));
  const head = end === -1 ? lines : lines.slice(0, end);
  const last = head.findLastIndex((l) => /^- \*\*[^*]+:\*\*/.test(l));
  if (last === -1) throw new Error('prozess.md: keine Zeile wie „- **Projektart:** …“ gefunden');
  lines.splice(last + 1, 0, `- **Engine:** ${engine}`);
  return lines.join(eol);
}

// Skill-Zeile ans Ende der Liste unter „## Arbeitsregeln“, ohne diese Liste ans Dateiende; nur einmal.
export function addSkillLine(claude) {
  if (claude.includes('`godot-regeln`')) return claude;
  const eol = eolOf(claude);
  const lines = claude.split(/\r?\n/);
  const start = lines.findIndex((l) => /^## Arbeitsregeln\s*$/.test(l));
  if (start !== -1) {
    let end = lines.findIndex((l, i) => i > start && l.startsWith('## '));
    if (end === -1) end = lines.length;
    const last = lines.slice(0, end).findLastIndex((l, i) => i > start && l.startsWith('- '));
    if (last !== -1) {
      lines.splice(last + 1, 0, SKILL_ZEILE);
      return lines.join(eol);
    }
  }
  return `${claude.replace(/\s*$/, '')}${eol}${eol}${SKILL_ZEILE}${eol}`;
}

// Bestehendes Projekt: neue Texte nur für Dateien, die sich ändern (sonst undefined).
export function planNachtrag({ prozess, claude }, engineArg) {
  const vorhanden = readEngine(prozess);
  const engine = engineValue(readProjektart(prozess) ?? '', engineArg);
  if (vorhanden !== undefined && vorhanden !== engine) {
    throw new Error(`In prozess.md steht schon Engine ${vorhanden}; ändere die Zeile von Hand, wenn sie nicht stimmt`);
  }
  const neuProzess = addEngineLine(prozess, engine);
  const neuClaude = engine === 'Godot' && claude !== undefined ? addSkillLine(claude) : claude;
  return {
    engine,
    prozess: neuProzess === prozess ? undefined : neuProzess,
    claude: neuClaude === claude ? undefined : neuClaude,
  };
}

// Dateien mit Punkt am Anfang liegen in der Vorlage ohne, damit Installationswerkzeuge sie nicht verschlucken.
export function targetPath(rel) {
  const parts = rel.split('/');
  if (parts[0] === 'gitignore' || parts[0] === 'github') parts[0] = `.${parts[0]}`;
  return path.join(...parts);
}

export function listVorlagen(dir = PROJEKT, prefix = '') {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    return e.isDirectory() ? listVorlagen(path.join(dir, e.name), rel) : [rel];
  }).sort();
}

const ignores = (text, entry) => {
  const name = entry.replace(/\/$/, '');
  return text.split(/\r?\n/).some((l) => l.trim().replace(/^\//, '').replace(/\/$/, '') === name);
};

export function missingGitignore(text) {
  return GITIGNORE.filter((g) => !ignores(text, g.entry)).map((g) => g.entry);
}

export function mergeGitignore(text) {
  const missing = GITIGNORE.filter((g) => !ignores(text, g.entry));
  if (!missing.length) return text;
  return `${text.replace(/\s*$/, '')}\n\n${missing.map((g) => g.block).join('\n')}`;
}

// readExisting(dest) liefert den Inhalt einer vorhandenen Datei oder undefined.
// ueberschreiben/ergaenzen: Zielpfade vorhandener Dateien, für die der Nutzer zugestimmt hat.
export function planFiles(files, readExisting, { ueberschreiben = [], ergaenzen = [] } = {}) {
  const norm = (p) => p.replace(/\\/g, '/').replace(/^\.\//, '');
  const over = new Set(ueberschreiben.map(norm));
  const add = new Set(ergaenzen.map(norm));
  const plan = files.map((src) => {
    const dest = targetPath(src);
    const key = dest.split(path.sep).join('/');
    const existing = readExisting(dest);
    if (over.has(key) && add.has(key)) throw new Error(`${key}: entweder überschreiben oder ergänzen, nicht beides`);
    if ((over.has(key) || add.has(key)) && existing === undefined) throw new Error(`${key} ist nicht vorhanden, die Datei wird ohnehin angelegt`);
    let action = existing === undefined ? 'anlegen' : 'vorhanden';
    if (over.has(key)) action = 'überschreiben';
    else if (add.has(key)) action = 'ergänzen';
    else if (src === 'gitignore' && existing !== undefined && missingGitignore(existing).length) action = 'ergänzen';
    return { src, dest, action };
  });
  const known = new Set(plan.map((f) => f.dest.split(path.sep).join('/')));
  for (const p of [...over, ...add]) if (!known.has(p)) throw new Error(`${p}: dafür gibt es keine Vorlage`);
  return plan;
}

export function bereicheTable(bereiche) {
  return [...FIXED, ...bereiche].map((b) => `| ${b.name} | ${b.description || ''} |`).join('\n');
}

export function boardArgs({ repo, assets, bereiche }) {
  return ['--repo', repo, '--assets', assets, ...bereiche.flatMap((b) => {
    const spec = [b.name, b.color || '', b.description || ''].join(':').replace(/:+$/, '');
    return ['--bereich', spec];
  })];
}

export function applyPlan(plan, { dir, read, values }) {
  for (const f of plan) {
    const dest = path.join(dir, f.dest);
    if (f.action === 'vorhanden') continue;
    mkdirSync(path.dirname(dest), { recursive: true });
    let text = render(read(f.src), values);
    if (f.action === 'ergänzen') {
      const before = readFileSync(dest, 'utf8');
      text = f.src === 'gitignore' ? mergeGitignore(before) : `${before.replace(/\s*$/, '')}\n\n${text}`;
    }
    writeFileSync(dest, text);
  }
  mkdirSync(path.join(dir, 'inbox'), { recursive: true });
}

function parseArgs(argv) {
  const opts = { dir: process.cwd(), dryRun: false, ja: [], bereiche: [], ueberschreiben: [], ergaenzen: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${a} braucht einen Wert`);
      return v;
    };
    if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--repo') opts.repo = next();
    else if (a === '--name') opts.name = next();
    else if (a === '--vision') opts.vision = next();
    else if (a === '--projektart') opts.projektart = next().toLowerCase();
    else if (a === '--ja') opts.ja.push(next());
    else if (a === '--engine') opts.engineArg = next().toLowerCase();
    else if (a === '--nutzerbegriff') opts.nutzerbegriff = next();
    else if (a === '--assets') opts.assets = next();
    else if (a === '--bereich') opts.bereiche.push(parseBereich(next()));
    else if (a === '--ueberschreiben') opts.ueberschreiben.push(next());
    else if (a === '--ergaenzen') opts.ergaenzen.push(next());
    else if (a === '--dir') opts.dir = path.resolve(next());
    else throw new Error(`Unbekanntes Argument ${a}`);
  }
  if (existsSync(path.join(opts.dir, PROZESS_MD))) {
    const extra = argv.filter((a) => a.startsWith('--') && !['--engine', '--dir', '--dry-run'].includes(a));
    if (extra.length) throw new Error(`Das Projekt ist schon eingerichtet (docs/agents/prozess.md); erlaubt sind nur --engine, --dir und --dry-run, nicht ${extra.join(', ')}`);
    opts.nachtrag = true;
    return opts;
  }
  for (const k of ['repo', 'name', 'vision', 'projektart']) if (!opts[k]) throw new Error(`--${k} fehlt`);
  if (!/^[\w.-]+\/[\w.-]+$/.test(opts.repo)) throw new Error(`--repo erwartet <owner>/<repo>, nicht „${opts.repo}“`);

  if (opts.projektart === 'anderes') {
    if (!opts.nutzerbegriff) throw new Error('--nutzerbegriff fehlt (bei Projektart anderes)');
    if (!opts.bereiche.length) throw new Error('--bereich fehlt (bei Projektart anderes mindestens einer)');
    opts.label = 'Anderes';
    opts.bereiche = assignColors(opts.bereiche);
  } else {
    if (opts.nutzerbegriff || opts.bereiche.length) throw new Error('--nutzerbegriff und --bereich nur bei Projektart anderes');
    const art = loadProjektart(opts.projektart);
    opts.label = opts.projektart[0].toUpperCase() + opts.projektart.slice(1);
    opts.nutzerbegriff = art.nutzerbegriff;
    opts.assets ??= art.assets;
    opts.bereiche = selectBereiche(art.bereiche, opts.ja);
  }
  if (!['ja', 'nein'].includes(opts.assets)) throw new Error('--assets erwartet ja oder nein');
  opts.engine = engineValue(opts.projektart, opts.engineArg);
  return opts;
}

const quote = (s) => (/^[\w./:-]+$/.test(s) ? s : `"${s.replace(/(["\\$`])/g, '\\$1')}"`);

function nachtrag(opts) {
  const read = (rel) => {
    const p = path.join(opts.dir, rel);
    return existsSync(p) ? readFileSync(p, 'utf8') : undefined;
  };
  const plan = planNachtrag({ prozess: read(PROZESS_MD), claude: read('CLAUDE.md') }, opts.engineArg);
  const dry = opts.dryRun;
  console.log(`${dry ? 'Trockenlauf' : 'Lauf'} in ${opts.dir} (Projekt schon eingerichtet, nur Engine ergänzen)`);
  console.log(`- Engine ${plan.engine}`);
  const files = [[PROZESS_MD, plan.prozess, 'Engine-Zeile'], ['CLAUDE.md', plan.claude, 'Skill-Zeile godot-regeln']];
  for (const [rel, text, what] of files) {
    const name = rel.split(path.sep).join('/');
    if (text === undefined) console.log(`- ${name}: unverändert`);
    else {
      console.log(`- ${name}: ${what} ${dry ? 'würde ergänzt' : 'ergänzt'}`);
      if (!dry) writeFileSync(path.join(opts.dir, rel), text);
    }
  }
  if (plan.engine === 'Godot' && read('CLAUDE.md') === undefined) console.log('- CLAUDE.md fehlt: die Skill-Zeile konnte nicht ergänzt werden');
  console.log('');
  console.log('Weiter mit: node skills.mjs');
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
  if (opts.nachtrag) return nachtrag(opts);
  const values = {
    name: opts.name,
    vision: opts.vision,
    repo: opts.repo,
    datum: new Date().toISOString().slice(0, 10),
    projektart: opts.label,
    nutzerbegriff: opts.nutzerbegriff,
    assets: opts.assets,
    bereiche: bereicheTable(opts.bereiche),
    ...engineValues(opts.engine),
  };
  const readExisting = (dest) => {
    const p = path.join(opts.dir, dest);
    return existsSync(p) ? readFileSync(p, 'utf8') : undefined;
  };
  const plan = planFiles(listVorlagen(), readExisting, opts);

  console.log(`${opts.dryRun ? 'Trockenlauf' : 'Lauf'} in ${opts.dir}`);
  console.log(`- Projektart ${opts.label}, Nutzerbegriff ${opts.nutzerbegriff}, Assets-Spalte ${opts.assets}, Engine ${opts.engine}`);
  console.log(`- Bereiche: ${['Spec', 'Entscheidung', ...opts.bereiche.map((b) => b.name)].join(', ')}`);
  const dry = opts.dryRun;
  const verb = (f) => ({
    anlegen: dry ? 'würde anlegen' : 'angelegt',
    ergänzen: f.src === 'gitignore' ? `${missingGitignore(readExisting(f.dest) ?? '').join(' und ')} ${dry ? 'würde ergänzt' : 'ergänzt'}` : (dry ? 'würde Vorlage unten anhängen' : 'Vorlage unten angehängt'),
    überschreiben: dry ? 'würde durch die Vorlage ersetzen' : 'durch die Vorlage ersetzt',
    vorhanden: 'vorhanden, unverändert',
  })[f.action];
  for (const f of plan) console.log(`- ${f.dest.split(path.sep).join('/')}: ${verb(f)}`);
  const kept = plan.filter((f) => f.action === 'vorhanden').map((f) => f.dest.split(path.sep).join('/'));
  if (kept.length) console.log(`Vorhanden: ${kept.join(', ')}. Ändern nur nach Rückfrage mit --ueberschreiben oder --ergaenzen <Datei>.`);
  if (!opts.dryRun) applyPlan(plan, { dir: opts.dir, read: (src) => readFileSync(path.join(PROJEKT, src), 'utf8'), values });

  console.log('');
  console.log(`Weiter mit: node board.mjs ${boardArgs(opts).map(quote).join(' ')}`);
}

if (isMain(import.meta.url)) {
  try {
    main();
  } catch (e) {
    console.error(e.message || String(e));
    process.exit(1);
  }
}
