#!/usr/bin/env node
// Installiert die Skills des Prozesses ins Projekt (.claude/skills/, Stand in skills-lock.json).
//
//   node skills.mjs [--dir <Projektordner>] [--dry-run]
//
// --dir       Projektordner, Standard: aktueller Ordner
// --dry-run   gibt nur die Befehle aus und ändert nichts
//
// Welche Skills aus welcher Quelle kommen, steht in skills.json. Quellen mit "ref" werden auf diesen
// Commit gepinnt; die Skills des Pakets kommen vom main und folgen per `npx skills update`.
// "engineSkills" einer Quelle kommen nur dazu, wenn docs/agents/prozess.md diese Engine nennt.
// Skills, die skills-lock.json schon nennt, werden nicht erneut installiert; ein bestehendes Projekt
// bekommt so nur, was fehlt.
//
// Alle Skills liegen als Kopie in .claude/skills/ (`--copy`, in skills-lock.json "installMode": "copy").
// Ohne diesen Eintrag macht `npx skills update` aus einem Skill eine Verlinkung auf .agents/skills/;
// unter Windows mit core.symlinks=false scheitert dann der Branch-Wechsel. Ältere Installationen stellt
// das Skript um: installMode in der Lock-Datei setzen, dann `npx skills install --force` (gleicher Stand).

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readEngine } from './vorlagen.mjs';
import { isMain } from './main.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

export function loadConfig() {
  return JSON.parse(readFileSync(path.join(here, 'skills.json'), 'utf8'));
}

// Argumente für npx, ein Aufruf je Quelle mit fehlenden Skills.
export function installCommands(config, { engine, installed = [] } = {}) {
  const have = new Set(installed);
  return config.sources.flatMap(({ source, ref, skills, engineSkills = {} }) => {
    const missing = [...skills, ...(engineSkills[engine] ?? [])].filter((s) => !have.has(s));
    if (!missing.length) return [];
    return [[
      '-y', 'skills', 'add', ref ? `${source}#${ref}` : source,
      ...missing.flatMap((s) => ['--skill', s]),
      '-a', 'claude-code', '--copy', '-y',
    ]];
  });
}

// Setzt installMode "copy" bei allen Skills der Lock-Datei; changed nennt die umgestellten.
export function toCopyMode(lock) {
  const changed = [];
  const skills = Object.fromEntries(Object.entries(lock.skills ?? {}).map(([name, s]) => {
    if (s.installMode === 'copy') return [name, s];
    changed.push(name);
    return [name, { ...s, installMode: 'copy' }];
  }));
  return { lock: { ...lock, skills }, changed };
}

const RESTORE = ['-y', 'skills', 'install', '--force', '-a', 'claude-code'];

// npx ist unter Windows eine .cmd-Datei und braucht dort die Shell; die Argumente enthalten keine Leerzeichen.
const npx = (args, dir) => execFileSync('npx', args, { cwd: dir, stdio: ['ignore', 'ignore', 'inherit'], shell: process.platform === 'win32' });

const readIf = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : undefined);

function main() {
  const argv = process.argv.slice(2);
  let dir = process.cwd();
  let dryRun = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--dry-run') dryRun = true;
    else if (argv[i] === '--dir' && argv[i + 1]) dir = path.resolve(argv[++i]);
    else {
      console.error(`Unbekanntes Argument ${argv[i]}`);
      process.exit(2);
    }
  }
  const prozess = readIf(path.join(dir, 'docs', 'agents', 'prozess.md'));
  const engine = prozess === undefined ? undefined : readEngine(prozess);
  const lockFile = path.join(dir, 'skills-lock.json');
  const lockText = readIf(lockFile);
  const lock = lockText === undefined ? { skills: {} } : JSON.parse(lockText);
  const installed = Object.keys(lock.skills ?? {});
  console.log(`${dryRun ? 'Trockenlauf' : 'Lauf'} in ${dir}, Engine ${engine ?? 'keine'}`);
  if (installed.length) console.log(`- schon installiert: ${installed.length} Skills, nur fehlende kommen dazu`);
  const copy = toCopyMode(lock);
  if (copy.changed.length) {
    console.log(`- auf Kopie umstellen: ${copy.changed.join(', ')}`);
    console.log(`- npx ${RESTORE.join(' ')}`);
    if (!dryRun) {
      writeFileSync(lockFile, `${JSON.stringify(copy.lock, null, 2)}\n`);
      npx(RESTORE, dir);
    }
  }
  const cmds = installCommands(loadConfig(), { engine, installed });
  if (!cmds.length) console.log('- nichts zu installieren');
  for (const args of cmds) {
    console.log(`- npx ${args.join(' ')}`);
    if (!dryRun) npx(args, dir);
  }
  if (!dryRun) {
    const done = JSON.parse(readFileSync(lockFile, 'utf8'));
    console.log(`Installiert: ${Object.keys(done.skills).sort().join(', ')}`);
  }
}

if (isMain(import.meta.url)) {
  try {
    main();
  } catch (e) {
    console.error((e.stderr || e.message || String(e)).toString().trim());
    process.exit(1);
  }
}
