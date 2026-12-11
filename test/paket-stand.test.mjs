import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findMissing } from '../skills/spec/paket-stand.mjs';

// main, neuester Commit zuerst
const history = ['m4', 'f4', 'm3', 'f3', 'm2', 'f2', 'm1'];
const prs = [
  { number: 4, title: 'Spec schärfen', mergeCommit: 'm4', files: ['skills/spec/SKILL.md'] },
  { number: 3, title: 'Nur README', mergeCommit: 'm3', files: ['README.md'] },
  { number: 2, title: 'Ticket und Spec', mergeCommit: 'm2', files: ['skills/ticket/SKILL.md', 'skills/spec/SKILL.md'] },
];

test('aktuelle Skills melden nichts', () => {
  assert.deepEqual(findMissing({ spec: 'm4', ticket: 'm2' }, history, prs), []);
});

test('PR nach dem Lock-Commit, der den Skill-Ordner ändert, fehlt', () => {
  assert.deepEqual(findMissing({ spec: 'm2', ticket: 'm2' }, history, prs), [
    { number: 4, title: 'Spec schärfen', skills: ['spec'] },
  ]);
});

test('PR ohne Skill-Dateien zählt nicht', () => {
  assert.deepEqual(findMissing({ ticket: 'm1' }, history, prs), [
    { number: 2, title: 'Ticket und Spec', skills: ['ticket'] },
  ]);
});

test('ein PR für mehrere Skills erscheint einmal mit allen Skills', () => {
  assert.deepEqual(findMissing({ spec: 'm1', ticket: 'm1' }, history, prs), [
    { number: 4, title: 'Spec schärfen', skills: ['spec'] },
    { number: 2, title: 'Ticket und Spec', skills: ['spec', 'ticket'] },
  ]);
});

test('Lock-Commit außerhalb des Fensters: alle passenden PRs im Fenster fehlen', () => {
  assert.deepEqual(findMissing({ ticket: 'alt' }, history, prs), [
    { number: 2, title: 'Ticket und Spec', skills: ['ticket'] },
  ]);
});

test('Skill-Name ist Präfix eines anderen: kein Fehltreffer', () => {
  const p = [{ number: 5, title: 'spec-idee', mergeCommit: 'm4', files: ['skills/spec-idee/SKILL.md'] }];
  assert.deepEqual(findMissing({ spec: 'm3' }, history, p), []);
});

test('Aufruf über Junction oder Symlink führt das Skript aus', async () => {
  const { mkdtempSync, symlinkSync, rmSync } = await import('node:fs');
  const { execFileSync } = await import('node:child_process');
  const { tmpdir } = await import('node:os');
  const { join, dirname } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const skillDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'skills', 'spec');
  const tmp = mkdtempSync(join(tmpdir(), 'paket-stand-'));
  try {
    const link = join(tmp, 'spec');
    symlinkSync(skillDir, link, 'junction');
    const out = execFileSync(process.execPath, [join(link, 'paket-stand.mjs'), join(tmp, 'fehlt.json')], { encoding: 'utf8' });
    assert.match(out, /nicht lesbar/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
