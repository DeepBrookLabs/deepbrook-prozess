// node --test skills/projekt-anlegen/scripts/skills.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig, installCommands, toCopyMode } from './skills.mjs';


test('Konfiguration: 12 Skills von Matt fest gepinnt, fünf aus dem Paket', () => {
  const [matt, paket] = loadConfig().sources;
  assert.equal(matt.source, 'mattpocock/skills');
  assert.match(matt.ref, /^[0-9a-f]{40}$/);
  assert.equal(matt.skills.length, 12);
  for (const s of ['grill-with-docs', 'to-spec', 'to-tickets', 'setup-matt-pocock-skills']) assert.ok(!matt.skills.includes(s), s);
  assert.equal(paket.source, 'DeepBrookLabs/deepbrook-prozess');
  assert.deepEqual(paket.skills, ['prozess', 'spec', 'spec-idee', 'ticket', 'to-tickets']);
  assert.deepEqual(paket.engineSkills, { Godot: ['godot-regeln'] });
});

test('Ein Aufruf je Quelle, mit ref nur wo gepinnt', () => {
  const cmds = installCommands({ sources: [
    { source: 'a/b', ref: 'abc', skills: ['x', 'y'] },
    { source: 'c/d', skills: ['z'] },
  ] });
  assert.deepEqual(cmds, [
    ['-y', 'skills', 'add', 'a/b#abc', '--skill', 'x', '--skill', 'y', '-a', 'claude-code', '--copy', '-y'],
    ['-y', 'skills', 'add', 'c/d', '--skill', 'z', '-a', 'claude-code', '--copy', '-y'],
  ]);
});

const paketConfig = { sources: [
  { source: 'a/b', ref: 'abc', skills: ['x'] },
  { source: 'c/d', skills: ['z'], engineSkills: { Godot: ['godot-regeln'] } },
] };

test('godot-regeln nur bei Engine Godot', () => {
  assert.deepEqual(installCommands(paketConfig, { engine: 'Godot' })[1],
    ['-y', 'skills', 'add', 'c/d', '--skill', 'z', '--skill', 'godot-regeln', '-a', 'claude-code', '--copy', '-y']);
  for (const engine of ['keine', undefined]) {
    assert.ok(!installCommands(paketConfig, { engine }).flat().includes('godot-regeln'), String(engine));
  }
});

test('Bestehendes Projekt: nur fehlende Skills, Quellen ohne fehlende entfallen', () => {
  assert.deepEqual(installCommands(paketConfig, { engine: 'Godot', installed: ['x', 'z'] }), [
    ['-y', 'skills', 'add', 'c/d', '--skill', 'godot-regeln', '-a', 'claude-code', '--copy', '-y'],
  ]);
  assert.deepEqual(installCommands(paketConfig, { engine: 'Godot', installed: ['x', 'z', 'godot-regeln'] }), []);
});

test('Bestehende Installation: Skills ohne installMode copy werden umgestellt', () => {
  const lock = { version: 2, skills: {
    a: { source: 's', commit: '1' },
    b: { source: 's', commit: '1', installMode: 'copy' },
    c: { source: 't', commit: '2', ref: '2' },
  } };
  const { lock: neu, changed } = toCopyMode(lock);
  assert.deepEqual(changed, ['a', 'c']);
  for (const s of Object.values(neu.skills)) assert.equal(s.installMode, 'copy');
  assert.equal(neu.skills.c.ref, '2');
  assert.equal(lock.skills.a.installMode, undefined, 'Eingabe bleibt unverändert');
  assert.deepEqual(toCopyMode(neu).changed, []);
});
