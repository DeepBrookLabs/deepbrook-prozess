// Meldet Paket-Skills des Projekts, die hinter main des Pakets liegen.
// Aufruf im Projekt-Root: node <Skill-Ordner>/paket-stand.mjs [skills-lock.json]
// Ein GraphQL-Aufruf; Fehler ergeben eine Hinweiszeile, Exit-Code immer 0.
import { readFileSync, realpathSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PACKAGE = 'DeepBrookLabs/deepbrook-prozess';

// locks: { skill: lockCommit }, history: Commit-OIDs auf main (neueste zuerst),
// prs: [{ number, title, mergeCommit, files }]. Ergebnis: fehlende PRs, neueste zuerst.
export function findMissing(locks, history, prs) {
  const pos = new Map(history.map((oid, i) => [oid, i]));
  const missing = [];
  for (const pr of prs) {
    const prPos = pos.get(pr.mergeCommit);
    if (prPos === undefined) continue;
    const skills = Object.entries(locks)
      .filter(([skill, lock]) => {
        const lockPos = pos.get(lock) ?? Infinity;
        return prPos < lockPos && pr.files.some((f) => f.startsWith(`skills/${skill}/`));
      })
      .map(([skill]) => skill)
      .sort();
    if (skills.length) missing.push({ number: pr.number, title: pr.title, skills, prPos });
  }
  return missing.sort((a, b) => a.prPos - b.prPos).map(({ prPos, ...pr }) => pr);
}

const QUERY = `query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    ref(qualifiedName: "refs/heads/main") { target { ... on Commit {
      history(first: 100) { nodes { oid } } } } }
    pullRequests(states: MERGED, first: 30, orderBy: { field: CREATED_AT, direction: DESC }) {
      nodes { number title mergeCommit { oid } files(first: 100) { nodes { path } } } }
  }
}`;

function main() {
  const lockFile = process.argv[2] ?? 'skills-lock.json';
  let locks;
  try {
    const all = JSON.parse(readFileSync(lockFile, 'utf8')).skills ?? {};
    locks = Object.fromEntries(
      Object.entries(all).filter(([, v]) => v.source === PACKAGE).map(([k, v]) => [k, v.commit]),
    );
  } catch (e) {
    console.log(`Paket-Stand: ${lockFile} nicht lesbar, Prüfung übersprungen.`);
    return;
  }
  if (!Object.keys(locks).length) {
    console.log('Paket-Stand: keine Skills aus ' + PACKAGE + ' installiert.');
    return;
  }
  let repo;
  try {
    const [owner, name] = PACKAGE.split('/');
    const out = execFileSync(
      'gh',
      ['api', 'graphql', '-f', `query=${QUERY}`, '-F', `owner=${owner}`, '-F', `name=${name}`],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );
    repo = JSON.parse(out).data.repository;
  } catch (e) {
    console.log('Paket-Stand: GitHub nicht erreichbar, Prüfung übersprungen.');
    return;
  }
  const history = repo.ref.target.history.nodes.map((n) => n.oid);
  const prs = repo.pullRequests.nodes.map((p) => ({
    number: p.number,
    title: p.title,
    mergeCommit: p.mergeCommit?.oid,
    files: p.files.nodes.map((f) => f.path),
  }));
  const missing = findMissing(locks, history, prs);
  if (!missing.length) {
    console.log('Paket-Stand: Paket-Skills aktuell.');
    return;
  }
  console.log(`Paket-Stand: veraltet, es fehlen ${missing.length} Paket-PR(s):`);
  for (const pr of missing) {
    console.log(`- ${PACKAGE}#${pr.number} ${pr.title} (${pr.skills.join(', ')})`);
  }
  console.log('Vorschlag: npx skills update, als eigener kleiner PR.');
}

// Pfade aufgelöst vergleichen: .claude/skills/ ist oft eine Junction auf .agents/skills/.
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) main();
