// node --test skills/projekt-anlegen/scripts/vorlagen.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseProjektart,
  loadProjektart,
  selectBereiche,
  render,
  targetPath,
  planFiles,
  mergeGitignore,
  missingGitignore,
  bereicheTable,
  boardArgs,
  applyPlan,
  engineValue,
  engineValues,
  readEngine,
  readProjektart,
  addEngineLine,
  addSkillLine,
  planNachtrag,
  SKILL_ZEILE,
} from './vorlagen.mjs';

const spiel = `# Projektart Spiel

- **Nutzerbegriff:** Spieler
- **Assets-Spalte:** ja

## Bereiche

| Bereich | Farbe | Wofür | Nur wenn |
|---|---|---|---|
| Gameplay | GREEN | Spielregeln, Balance | |
| Server | PURPLE | Backend | Hat dein Spiel einen Online-Teil? |
`;

test('Projektart: Werte und Bereiche mit Frage', () => {
  const art = parseProjektart(spiel);
  assert.equal(art.nutzerbegriff, 'Spieler');
  assert.equal(art.assets, 'ja');
  assert.deepEqual(art.bereiche, [
    { name: 'Gameplay', color: 'GREEN', description: 'Spielregeln, Balance', frage: '' },
    { name: 'Server', color: 'PURPLE', description: 'Backend', frage: 'Hat dein Spiel einen Online-Teil?' },
  ]);
});

test('Projektart Spiel aus dem Paket hat das Spiel-Set der Spec', () => {
  const art = loadProjektart('spiel');
  assert.deepEqual(art.bereiche.map((b) => `${b.name}:${b.color}`), [
    'Gameplay:GREEN', 'Oberfläche:BLUE', 'Grafik:ORANGE', 'Audio:ORANGE', 'Inhalte:RED', 'Technik:GRAY', 'Server:PURPLE',
  ]);
  assert.equal(art.bereiche.find((b) => b.name === 'Server').frage, 'Hat dein Spiel einen Online-Teil?');
});

test('Unbekannte Projektart nennt die vorhandenen', () => {
  assert.throws(() => loadProjektart('web'), /spiel/);
});

test('Bereiche mit Frage nur bei Ja', () => {
  const art = parseProjektart(spiel);
  assert.deepEqual(selectBereiche(art.bereiche, []).map((b) => b.name), ['Gameplay']);
  assert.deepEqual(selectBereiche(art.bereiche, ['server']).map((b) => b.name), ['Gameplay', 'Server']);
  assert.throws(() => selectBereiche(art.bereiche, ['Gameplay']), /keine Frage/);
});

test('Platzhalter werden ersetzt, unbekannte bleiben stehen', () => {
  assert.equal(render('{{name}} und {{name}}, {{x}}', { name: 'A' }), 'A und A, {{x}}');
});

test('Zielpfade: gitignore und github bekommen den Punkt', () => {
  assert.equal(targetPath('gitignore'), '.gitignore');
  assert.equal(targetPath('github/ISSUE_TEMPLATE/spec.md'), path.join('.github', 'ISSUE_TEMPLATE', 'spec.md'));
  assert.equal(targetPath('docs/specs/README.md'), path.join('docs', 'specs', 'README.md'));
});

test('Dateiplan: vorhandene Dateien bleiben, .gitignore wird ergänzt', () => {
  const files = ['CLAUDE.md', 'README.md', 'gitignore'];
  const existing = { 'CLAUDE.md': '# alt', '.gitignore': 'node_modules/\n' };
  const plan = planFiles(files, (p) => existing[p.split(path.sep).join('/')]);
  assert.deepEqual(plan.map((f) => [f.dest, f.action]), [
    ['CLAUDE.md', 'vorhanden'],
    ['README.md', 'anlegen'],
    ['.gitignore', 'ergänzen'],
  ]);
});

test('Dateiplan: .gitignore mit inbox/ und .agents/ bleibt, ohne .agents/ wird sie ergänzt', () => {
  assert.equal(planFiles(['gitignore'], () => 'inbox/\n.agents/\n')[0].action, 'vorhanden');
  assert.equal(planFiles(['gitignore'], () => 'inbox/\n')[0].action, 'ergänzen');
});

const INBOX = '# Ablage des Nutzers, siehe Skill prozess\ninbox/\n';
const AGENTS = '# Zweite Kopie der Skills von `npx skills update`; im Repo gilt .claude/skills/\n.agents/\n';

test('.gitignore ergänzen hängt inbox/ und .agents/ an, was fehlt', () => {
  assert.equal(mergeGitignore('node_modules/'), `node_modules/\n\n${INBOX}\n${AGENTS}`);
  assert.equal(mergeGitignore('a\ninbox/\n'), `a\ninbox/\n\n${AGENTS}`);
  assert.equal(mergeGitignore('a\n/inbox\n.agents\n'), 'a\n/inbox\n.agents\n');
  assert.equal(mergeGitignore('a\n/.agents/\n'), `a\n/.agents/\n\n${INBOX}`);
});

test('missingGitignore nennt die fehlenden Einträge', () => {
  assert.deepEqual(missingGitignore('x\n'), ['inbox/', '.agents/']);
  assert.deepEqual(missingGitignore('inbox/\r\n.agents/\r\n'), []);
});

test('Vorlage .gitignore enthält inbox/ und .agents/', () => {
  const vorlage = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'vorlagen', 'projekt', 'gitignore'), 'utf8');
  assert.deepEqual(missingGitignore(vorlage), []);
});

test('Bereiche-Tabelle beginnt mit Spec und Entscheidung', () => {
  const rows = bereicheTable([{ name: 'Gameplay', description: 'Regeln' }]);
  assert.equal(rows, [
    '| Spec | Spec-Issue mit seinen Tickets als Sub-Issues |',
    '| Entscheidung | ADR, Recherche |',
    '| Gameplay | Regeln |',
  ].join('\n'));
});

test('Board-Argumente für board.mjs', () => {
  const args = boardArgs({ repo: 'o/r', assets: 'ja', bereiche: [
    { name: 'Gameplay', color: 'GREEN', description: 'Regeln, Balance' },
    { name: 'Eigenes', color: '', description: '' },
  ] });
  assert.deepEqual(args, ['--repo', 'o/r', '--assets', 'ja', '--bereich', 'Gameplay:GREEN:Regeln, Balance', '--bereich', 'Eigenes']);
});

test('Lauf schreibt die Dateien mit Werten und lässt vorhandene stehen', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'vorlagen-'));
  writeFileSync(path.join(dir, 'CLAUDE.md'), '# alt');
  const plan = planFiles(['CLAUDE.md', 'docs/agents/prozess.md', 'gitignore', 'github/ISSUE_TEMPLATE/spec.md'],
    (p) => (existsSync(path.join(dir, p)) ? readFileSync(path.join(dir, p), 'utf8') : undefined));
  const sources = {
    'CLAUDE.md': 'neu {{name}}',
    'docs/agents/prozess.md': 'Begriff {{nutzerbegriff}}\n{{bereiche}}',
    gitignore: 'inbox/\n',
    'github/ISSUE_TEMPLATE/spec.md': 'Repo {{repo}}',
  };
  applyPlan(plan, { dir, read: (src) => sources[src], values: { name: 'X', nutzerbegriff: 'Spieler', bereiche: '| a | b |', repo: 'o/r' } });
  assert.equal(readFileSync(path.join(dir, 'CLAUDE.md'), 'utf8'), '# alt');
  assert.equal(readFileSync(path.join(dir, 'docs/agents/prozess.md'), 'utf8'), 'Begriff Spieler\n| a | b |');
  assert.equal(readFileSync(path.join(dir, '.gitignore'), 'utf8'), 'inbox/\n');
  assert.equal(readFileSync(path.join(dir, '.github/ISSUE_TEMPLATE/spec.md'), 'utf8'), 'Repo o/r');
  assert.ok(existsSync(path.join(dir, 'inbox')));
});

test('Dateiplan: vorhandene Dateien nur mit Zustimmung überschreiben oder ergänzen', () => {
  const existing = { 'CLAUDE.md': '# alt', 'README.md': '# Readme', 'GLOSSARY.md': '# G' };
  const plan = planFiles(['CLAUDE.md', 'GLOSSARY.md', 'README.md'], (p) => existing[p],
    { ueberschreiben: ['README.md'], ergaenzen: ['CLAUDE.md'] });
  assert.deepEqual(plan.map((f) => [f.dest, f.action]), [
    ['CLAUDE.md', 'ergänzen'],
    ['GLOSSARY.md', 'vorhanden'],
    ['README.md', 'überschreiben'],
  ]);
});

test('Dateiplan: Zustimmung nur für vorhandene Vorlagen-Dateien', () => {
  const read = (p) => (p === 'CLAUDE.md' ? '# alt' : undefined);
  assert.throws(() => planFiles(['CLAUDE.md', 'README.md'], read, { ueberschreiben: ['README.md'] }), /README\.md.*nicht vorhanden/);
  assert.throws(() => planFiles(['CLAUDE.md'], read, { ergaenzen: ['foo.md'] }), /foo\.md.*keine Vorlage/);
  assert.throws(() => planFiles(['CLAUDE.md'], read, { ergaenzen: ['CLAUDE.md'], ueberschreiben: ['CLAUDE.md'] }), /CLAUDE\.md.*beides/);
});

test('Lauf überschreibt und ergänzt nur die freigegebenen Dateien', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'vorlagen-'));
  writeFileSync(path.join(dir, 'CLAUDE.md'), '# alt\n');
  writeFileSync(path.join(dir, 'README.md'), '# Readme alt');
  writeFileSync(path.join(dir, 'GLOSSARY.md'), '# G alt');
  const read = (p) => (existsSync(path.join(dir, p)) ? readFileSync(path.join(dir, p), 'utf8') : undefined);
  const plan = planFiles(['CLAUDE.md', 'GLOSSARY.md', 'README.md'], read, { ueberschreiben: ['README.md'], ergaenzen: ['CLAUDE.md'] });
  const sources = { 'CLAUDE.md': '# Prozess {{name}}\n', 'README.md': '# {{name}}', 'GLOSSARY.md': '# neu' };
  applyPlan(plan, { dir, read: (src) => sources[src], values: { name: 'X' } });
  assert.equal(read('CLAUDE.md'), '# alt\n\n# Prozess X\n');
  assert.equal(read('README.md'), '# X');
  assert.equal(read('GLOSSARY.md'), '# G alt');
});

test('Engine: Godot nur bei Spiel mit --engine godot, sonst keine', () => {
  assert.equal(engineValue('spiel', 'godot'), 'Godot');
  assert.equal(engineValue('spiel', undefined), 'keine');
  assert.equal(engineValue('spiel', 'keine'), 'keine');
  assert.equal(engineValue('anderes', undefined), 'keine');
  assert.throws(() => engineValue('anderes', 'godot'), /nur bei Projektart Spiel/);
  assert.throws(() => engineValue('spiel', 'unity'), /godot oder keine/);
});

test('Leere Platzhalterzeile fällt beim Rendern weg', () => {
  assert.equal(render('a\n{{x}}\nb', { x: '' }), 'a\nb');
  assert.equal(render('a\n{{x}}\nb', { x: 'y' }), 'a\ny\nb');
});

const paketVorlage = (src) => readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'vorlagen', 'projekt', src), 'utf8');

test('Vorlagen mit Engine Godot: Engine-Zeile und Skill-Zeile in CLAUDE.md', () => {
  const values = { ...engineValues('Godot'), name: 'X', vision: 'V', repo: 'o/r', projektart: 'Spiel', nutzerbegriff: 'Spieler', assets: 'ja', bereiche: '' };
  assert.match(render(paketVorlage('docs/agents/prozess.md'), values), /^- \*\*Engine:\*\* Godot$/m);
  const claude = render(paketVorlage('CLAUDE.md'), values);
  assert.ok(claude.includes(SKILL_ZEILE));
  assert.doesNotMatch(claude, /\{\{/);
});

test('Vorlagen ohne Engine: keine und keine Skill-Zeile', () => {
  const values = { ...engineValues('keine'), projektart: 'Anderes', nutzerbegriff: 'Nutzer', assets: 'nein', bereiche: '' };
  assert.match(render(paketVorlage('docs/agents/prozess.md'), values), /^- \*\*Engine:\*\* keine$/m);
  const claude = render(paketVorlage('CLAUDE.md'), values);
  assert.ok(!claude.includes('godot-regeln'));
  assert.doesNotMatch(claude, /\n\n\n/);
});

const prozessAlt = '# Prozess\n\n- **Projektart:** Spiel\n- **Nutzerbegriff:** Spieler\n- **Assets-Spalte:** ja\n\n## Bereiche\n';
const claudeAlt = '# X\n\n## Arbeitsregeln\n\n- Regel eins.\n- Regel zwei.\n\n## Agent skills\n';

test('Engine und Projektart aus prozess.md lesen', () => {
  assert.equal(readEngine(prozessAlt), undefined);
  assert.equal(readEngine(addEngineLine(prozessAlt, 'Godot')), 'Godot');
  assert.equal(readProjektart(prozessAlt), 'Spiel');
});

test('Engine-Zeile kommt unter die Assets-Spalte, vorhandene bleibt', () => {
  const neu = addEngineLine(prozessAlt, 'Godot');
  assert.equal(neu, prozessAlt.replace('- **Assets-Spalte:** ja\n', '- **Assets-Spalte:** ja\n- **Engine:** Godot\n'));
  assert.equal(addEngineLine(neu, 'keine'), neu);
});

test('Skill-Zeile kommt ans Ende der Arbeitsregeln, nur einmal', () => {
  const neu = addSkillLine(claudeAlt);
  assert.equal(neu, claudeAlt.replace('- Regel zwei.\n', `- Regel zwei.\n${SKILL_ZEILE}\n`));
  assert.equal(addSkillLine(neu), neu);
  assert.equal(addSkillLine('# Ohne Regeln\n'), `# Ohne Regeln\n\n${SKILL_ZEILE}\n`);
});

test('Nachtrag im bestehenden Projekt: nur Engine-Zeile und Skill-Zeile', () => {
  assert.deepEqual(planNachtrag({ prozess: prozessAlt, claude: claudeAlt }, 'godot'), {
    engine: 'Godot',
    prozess: addEngineLine(prozessAlt, 'Godot'),
    claude: addSkillLine(claudeAlt),
  });
  const ohne = planNachtrag({ prozess: prozessAlt, claude: claudeAlt }, undefined);
  assert.equal(ohne.prozess, addEngineLine(prozessAlt, 'keine'));
  assert.equal(ohne.claude, undefined);
  const fertig = planNachtrag({ prozess: addEngineLine(prozessAlt, 'Godot'), claude: addSkillLine(claudeAlt) }, 'godot');
  assert.deepEqual(fertig, { engine: 'Godot', prozess: undefined, claude: undefined });
  assert.throws(() => planNachtrag({ prozess: prozessAlt.replace('Spiel', 'Anderes'), claude: claudeAlt }, 'godot'), /nur bei Projektart Spiel/);
  assert.throws(() => planNachtrag({ prozess: addEngineLine(prozessAlt, 'keine'), claude: claudeAlt }, 'godot'), /steht schon/);
});

test('Nachtrag behält Windows-Zeilenenden', () => {
  const crlf = (t) => t.replace(/\n/g, '\r\n');
  assert.equal(addEngineLine(crlf(prozessAlt), 'Godot'), crlf(addEngineLine(prozessAlt, 'Godot')));
  assert.equal(addSkillLine(crlf(claudeAlt)), crlf(addSkillLine(claudeAlt)));
  assert.equal(addSkillLine(crlf('# Ohne Regeln\n')), crlf(`# Ohne Regeln\n\n${SKILL_ZEILE}\n`));
});
