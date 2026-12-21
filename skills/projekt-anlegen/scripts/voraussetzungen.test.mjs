// node --test skills/projekt-anlegen/scripts/voraussetzungen.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseScopes, assess } from './voraussetzungen.mjs';

const loggedIn = `github.com
  ✓ Logged in to github.com account octo (keyring)
  - Active account: true
  - Token scopes: 'gist', 'project', 'read:org', 'repo'
`;

const allOk = {
  git: { out: 'git version 2.45.0' },
  node: { out: 'v22.1.0' },
  gh: { out: 'gh version 2.60.0' },
  auth: { out: loggedIn },
};

test('Scopes aus gh auth status', () => {
  assert.deepEqual(parseScopes(loggedIn), ['gist', 'project', 'read:org', 'repo']);
  assert.deepEqual(parseScopes('You are not logged into any GitHub hosts.'), []);
});

test('Alles da: keine offenen Schritte', () => {
  const r = assess(allOk, 'win32');
  assert.equal(r.ok, true);
  assert.deepEqual(r.items.map((i) => [i.name, i.ok]), [['Git', true], ['Node.js', true], ['GitHub CLI (gh)', true], ['GitHub-Anmeldung', true]]);
});

test('gh nicht angemeldet: Anmeldung als Schritt, nichts installieren', () => {
  const r = assess({ ...allOk, auth: { error: true, out: 'You are not logged into any GitHub hosts. To log in, run: gh auth login' } }, 'win32');
  assert.equal(r.ok, false);
  const auth = r.items.find((i) => i.name === 'GitHub-Anmeldung');
  assert.equal(auth.ok, false);
  assert.equal(auth.befehl, 'gh auth login');
  assert.equal(auth.install, false);
  assert.match(auth.hinweis, /GitHub-Konto/);
});

test('Fehlender project-Scope: Anmeldung erweitern', () => {
  const r = assess({ ...allOk, auth: { out: loggedIn.replace("'project', ", '') } }, 'darwin');
  const auth = r.items.find((i) => i.name === 'GitHub-Anmeldung');
  assert.equal(auth.ok, false);
  assert.equal(auth.befehl, 'gh auth refresh -s project');
});

test('Fehlende Programme: Installationsbefehl je Betriebssystem, als Installation markiert', () => {
  const missing = { ...allOk, git: { error: true }, gh: { error: true }, auth: { error: true } };
  const win = assess(missing, 'win32').items;
  assert.equal(win.find((i) => i.name === 'Git').befehl, 'winget install --id Git.Git -e');
  assert.equal(win.find((i) => i.name === 'Git').install, true);
  assert.equal(win.find((i) => i.name === 'GitHub CLI (gh)').befehl, 'winget install --id GitHub.cli -e');
  const mac = assess(missing, 'darwin').items;
  assert.equal(mac.find((i) => i.name === 'Git').befehl, 'brew install git');
  // Ohne gh kann die Anmeldung erst danach geprüft werden.
  assert.match(win.find((i) => i.name === 'GitHub-Anmeldung').hinweis, /nach der Installation/);
});

test('Zu altes Node.js', () => {
  const r = assess({ ...allOk, node: { out: 'v16.20.0' } }, 'linux');
  const node = r.items.find((i) => i.name === 'Node.js');
  assert.equal(node.ok, false);
  assert.match(node.hinweis, /18/);
});

test('Linux mit apt: Installationsbefehle für Git, Node.js und gh', () => {
  const missing = { git: { error: true }, node: { error: true }, gh: { error: true }, auth: { error: true } };
  const items = assess(missing, 'linux', true).items;
  assert.equal(items.find((i) => i.name === 'Git').befehl, 'sudo apt install -y git');
  assert.match(items.find((i) => i.name === 'Node.js').befehl, /nodesource.*apt install -y nodejs/);
  const gh = items.find((i) => i.name === 'GitHub CLI (gh)');
  assert.match(gh.befehl, /cli\.github\.com\/packages.*apt install -y gh/);
  assert.equal(gh.install, true);
});

test('Linux ohne apt: nur Download-Link, kein Befehl', () => {
  const missing = { ...allOk, git: { error: true } };
  const git = assess(missing, 'linux', false).items.find((i) => i.name === 'Git');
  assert.equal(git.befehl, undefined);
  assert.match(git.hinweis, /git-scm\.com/);
});

test('apt-Befehle gelten nur unter Linux', () => {
  const git = assess({ ...allOk, git: { error: true } }, 'darwin', true).items.find((i) => i.name === 'Git');
  assert.equal(git.befehl, 'brew install git');
});

test('Zu altes Node.js unter Linux mit apt nennt einen Befehl', () => {
  const node = assess({ ...allOk, node: { out: 'v16.20.0' } }, 'linux', true).items.find((i) => i.name === 'Node.js');
  assert.equal(node.ok, false);
  assert.match(node.befehl, /apt install -y nodejs/);
});
