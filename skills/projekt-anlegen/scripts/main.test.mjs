import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { isMain } from './main.mjs';

const scripts = path.dirname(fileURLToPath(import.meta.url));
const skill = path.dirname(scripts);

// Wie `npx skills add -g`: der Skill-Ordner ist ein Link auf den echten Ordner (unter Windows eine Junction).
function withLinkedSkill(fn) {
  const tmp = mkdtempSync(path.join(tmpdir(), 'projekt-anlegen-link-'));
  const link = path.join(tmp, 'projekt-anlegen');
  symlinkSync(skill, link, 'junction');
  try {
    return fn(path.join(link, 'scripts'), tmp);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

// Ein harmloser Aufruf je Skript, der in jedem Fall etwas ausgibt; ohne main() bliebe die Ausgabe leer.
const AUFRUFE = [
  ['bereich-umzug.mjs'],
  ['board.mjs'],
  ['labels.mjs'],
  ['skills.mjs', '--dry-run', '--dir', '{tmp}'],
  ['voraussetzungen.mjs'],
  ['vorlagen.mjs', '--dry-run', '--dir', '{tmp}'],
];

function run(dir, [script, ...args], tmp) {
  const r = spawnSync(process.execPath, [path.join(dir, script), ...args.map((a) => a.replace('{tmp}', tmp))], {
    cwd: tmp,
    encoding: 'utf8',
  });
  return (r.stdout + r.stderr).trim();
}

for (const aufruf of AUFRUFE) {
  test(`${aufruf[0]} läuft über einen Link auf den Skill-Ordner`, () => {
    withLinkedSkill((dir, tmp) => assert.notEqual(run(dir, aufruf, tmp), ''));
  });

  test(`${aufruf[0]} läuft über den echten Pfad`, () => {
    withLinkedSkill((_, tmp) => assert.notEqual(run(scripts, aufruf, tmp), ''));
  });
}

test('isMain: gleicher Pfad über Link und echt', () => {
  withLinkedSkill((dir) => {
    const url = pathToFileURL(path.join(scripts, 'labels.mjs')).href;
    assert.equal(isMain(url, path.join(dir, 'labels.mjs')), true);
    assert.equal(isMain(url, path.join(scripts, 'labels.mjs')), true);
  });
});

test('isMain: beim Import aus einem anderen Skript nicht', () => {
  const url = pathToFileURL(path.join(scripts, 'labels.mjs')).href;
  assert.equal(isMain(url, fileURLToPath(import.meta.url)), false);
  assert.equal(isMain(url, undefined), false);
  assert.equal(isMain(url, path.join(scripts, 'gibt-es-nicht.mjs')), false);
});
