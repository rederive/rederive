// SIR review for pull requests: the plain-English diff (./explain.mjs) of every changed .sir file, posted as ONE sticky PR
// comment (edited on each push) plus inline notes on the changed lines of tested parts. Runs in GitHub Actions on
// `pull_request` with `pull-requests: write`; reads the base and head versions through git, never the network.
// Nothing here writes to a .sir file: the review is a view of the contract, never part of it (a byte added to a primary
// would stale every binding).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, basename, posix } from 'node:path';
import { explain, explainDiff, oracleDiff } from './explain.mjs';
import { bindingOf } from './analyze.mjs';
import { vectorSetSha } from '../sir/canon.mjs';
// the review's pure parts live in ./review-parts.mjs, so a build can swap each for its verified copy (rederive/sir-review
// builds from the selfhost-verified bundle); they are re-exported here unchanged
import { hunkLines, gitLine, spans, escapeProperty, escapeData, annotations, summary } from './review-parts.mjs';
export { hunkLines, gitLine, spans, escapeProperty, escapeData, annotations, summary };
// what each part of the review says is decided by held words; review() reads git, hands them the facts and puts their
// answers in order
import { familyFile } from '../words/shared/familyFile.mjs';
import { fingerprintStands } from '../words/review/fingerprintStands.mjs';
import { newContractTests } from '../words/review/newContractTests.mjs';
import { bindingCheckLine } from '../words/review/bindingCheckLine.mjs';
import { bindingsCell } from '../words/review/bindingsCell.mjs';
import { staleLangs } from '../words/review/staleLangs.mjs';
import { answersRewritten } from '../words/review/answersRewritten.mjs';
import { anchorSource } from '../words/review/anchorSource.mjs';
import { rewrittenStopText } from '../words/review/rewrittenStopText.mjs';
import { oracleUnreadableText } from '../words/review/oracleUnreadableText.mjs';
import { testsChanged } from '../words/review/testsChanged.mjs';
import { staleNotice } from '../words/review/staleNotice.mjs';
import { htmlEscape } from '../words/review/htmlEscape.mjs';
import { diffHtml } from '../words/review/diffHtml.mjs';
import { changeRow } from '../words/review/changeRow.mjs';
import { rewrittenTestLines } from '../words/review/rewrittenTestLines.mjs';
import { testFileLines } from '../words/review/testFileLines.mjs';
import { addedRemovedTestLines } from '../words/review/addedRemovedTestLines.mjs';
import { testsSection } from '../words/review/testsSection.mjs';
import { firstChangedLine } from '../words/review/firstChangedLine.mjs';
import { testedChangeNote } from '../words/review/testedChangeNote.mjs';
import { unitReport } from '../words/review/unitReport.mjs';
import { testsDelta } from '../words/review/testsDelta.mjs';
import { unitTestsCell } from '../words/review/unitTestsCell.mjs';
import { rewrittenAnswerNote } from '../words/review/rewrittenAnswerNote.mjs';
import { langFileReport } from '../words/review/langFileReport.mjs';
import { reviewHeadline } from '../words/review/reviewHeadline.mjs';
import { newContractPart } from '../words/review/newContractPart.mjs';
import { contractFindings } from '../words/review/contractFindings.mjs';
import { changedSirSplit } from '../words/review/changedSirSplit.mjs';
import { reviewExitCode } from '../words/review/reviewExitCode.mjs';
import { reviewRunLine } from '../words/review/reviewRunLine.mjs';
import { contractReviewSteps } from '../words/review/contractReviewSteps.mjs';
import { reviewRunSteps } from '../words/review/reviewRunSteps.mjs';

export const MARKER = '<!-- sir-review -->';
const NOTE = '<!-- sir-review:inline -->';
const ICON = { stop: '🛑 **Stop.**', note: '⚠️ **Heads up.**', ok: '✅' };
const git = (args) => { try { return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
const at = (sha, path) => git(['show', `${sha}:${path}`]);
const esc = htmlEscape;
const chip = (checked) => (checked ? '🧪 tested' : '📝 note · not tested');
const textOf = (v) => (typeof v === 'string' ? v : null);   // a value read from a file, when it is a text
const plain = (s) => s.replace(/<[^>]+>/g, '');
const anchorOf = (t) => t.match(/^ANCHOR\s+(.*)$/m)?.[1] ?? null;
const escCase = (x) => ({ name: x.name, hidden: x.hidden, input: esc(x.input), to: esc(x.to) });

// the RIGHT-side lines a PR changed in one file (GitHub accepts inline comments only on lines inside the diff), ascending
const changedLines = (base, head, path) => hunkLines(git(['diff', '-U0', base, head, '--', path]) ?? '');
// the language files beside one contract at a commit, with how each is bound to it (none: the file is not there)
const boundLangs = (head, path, unit, after) => (git(['ls-tree', '--name-only', head, dirname(path) + '/']) ?? '').split('\n')
  .map((f) => ({ name: basename(f), fam: familyFile(basename(f)) })).filter((x) => x.fam && x.fam.unit === unit)
  .map((x) => { const t = at(head, posix.join(dirname(path), x.name)); return { lang: x.fam.lang, status: t === null ? null : bindingOf(t, after).status }; });

// a contract that is new in the PR: where its tests came from, whether they still hash, and its language files' bindings
function newContract({ head, path, unit, root, after, bound }) {
  const rel = after.match(/^ORACLE\b.*?->\s*(\S+)/m)?.[1]; const declared = after.match(/^ORACLE\b.*?CANONICAL-SHA256\s+([0-9a-f]{64})/m)?.[1];
  let o = null; try { o = rel ? JSON.parse(at(head, posix.join(root, rel)) ?? 'null') : null; } catch {}
  let vs = null; try { vs = o ? vectorSetSha(o) : null; } catch {}
  const anchor = after.match(/^ANCHOR\s+(\S+(?:\s+\S+)?)/m)?.[1];
  const matches = fingerprintStands(vs, textOf(o?.canonicalSha256), textOf(declared));
  const tests = newContractTests(matches
    ? { found: true, matches, total: o.frozen.length + o.heldout.length, hidden: o.heldout.length, anchor: o.anchor ? esc(o.anchor) : null, source: o.anchor ? anchorSource(o.anchor) : null }
    : { found: Boolean(o), matches, total: 0, hidden: 0, anchor: null, source: null });
  const checks = [tests.line, ...bound.map((l) => bindingCheckLine(l.lang, l.status))];
  return newContractPart({ unit, path, anchor: anchor ? esc(anchor) : null, checks, testsCell: tests.cell, bindingsCell: bindingsCell(bound), reading: readable(explain(after)) });
}
// the lines of the Tests part of one changed contract, from what changed in its test file
const testLines = (od) => [
  ...rewrittenTestLines(od.rewritten.map((x) => ({ name: x.name, hidden: x.hidden, input: esc(x.input), from: esc(x.from), to: esc(x.to) })), od.inputsChanged.map((x) => ({ name: x.name, hidden: x.hidden, from: esc(x.from), to: esc(x.to) }))),
  ...testFileLines(od.otherChanged.map((x) => ({ name: esc(x.name), keys: x.keys.map(esc) })), od.fileChanged.map(esc), od.reordered, od.moved),
  ...addedRemovedTestLines(od.added.map(escCase), od.removed.map(escCase))];

/** Review one PR → { body (the sticky comment), inline: [{ path, line, body }] (PR line notes), findings: [{ level, path,
 *  line?, title, message }] (check annotations: error = a Stop), units: [{ unit, path, status, change, tests, bindings,
 *  citations }] (the per-contract report), stops }. */
export function review({ base, head, files = null }) {
  const changed = files ?? (git(['diff', '--name-only', '--diff-filter=AMDR', base, head, '--', '*.sir', '**/oracles/*.json']) ?? '').split('\n').filter(Boolean);
  const { primaries, langOnly } = reviewed(changed, head);
  const said = { blocks: [], inline: [], findings: [], units: [], stops: 0 }; const oracleNotes = [];
  const take = (part) => { said.stops += part.stops; said.findings.push(...part.findings); said.inline.push(...part.inline); said.units.push(part.unit); said.blocks.push(part.block); };
  for (const path of primaries) { const part = contractPart(base, head, path); take(part); oracleNotes.push(...part.oracleNotes); }
  for (const note of oracleNotes) rewrittenNotes(base, head, note, said);
  for (const f of langOnly) take(langFilePart(head, f));
  const body = `${MARKER}\n## SIR review\n${reviewHeadline(said.stops, changed.length)}\n\n${said.blocks.join('\n\n---\n\n')}\n\n<sub>Generated from the .sir files by rederive (no AI): every line is the contract's own text or a fixed phrase. 🧪 tested = held by the hidden tests · 📝 note = prose nobody grades.</sub>`;
  return { body, inline: said.inline, findings: said.findings, units: said.units, stops: said.stops };
}
// what a PR's changed files ask the review to read: the contracts (a changed oracle brings its contract in), and the language
// files whose contract did not change with them
function reviewed(changed, head) {
  const sirChanged = changed.filter((f) => f.endsWith('.sir')); const primaries = new Set();
  for (const f of changed.filter((x) => x.endsWith('.json'))) { const root = dirname(dirname(f)); const unit = basename(f).split('.')[0]; const p = posix.join(root, 'sir', `${unit}.sir`); if (at(head, p) !== null) primaries.add(p); }
  const split = changedSirSplit(sirChanged.map((f) => { const m = familyFile(basename(f)); return { path: f, primary: m ? posix.join(dirname(f), `${m.unit}.sir`) : null }; }));
  for (const p of split.primaries) primaries.add(p);
  return { primaries, langOnly: split.langOnly };
}
const partOf = (unit, block, more = {}) => ({ stops: 0, findings: [], inline: [], oracleNotes: [], unit, block, ...more });
// one contract of the PR: removed, new, or changed
function contractPart(base, head, path) {
  const before = at(base, path), after = at(head, path); const unit = basename(path, '.sir'); const root = basename(dirname(path)) === 'sir' ? dirname(dirname(path)) : dirname(path);
  if (after === null) return partOf({ unit, path, status: 'pass', change: 'contract removed', tests: '–', bindings: '–', citations: '–' }, `### \`${path}\` · removed\nThe contract for \`${unit}\` is deleted in this PR.`);
  const bound = boundLangs(head, path, unit, after);
  if (before === null) { const n = newContract({ head, path, unit, root, after, bound }); return partOf(n.unit, n.block, { stops: n.stops, findings: n.findings }); }
  return changedContract({ base, head, path, unit, root, before, after, bound });
}
// a contract the PR changed: what changed in it and in its tests, the Stops, and a note on each changed tested part
function changedContract({ base, head, path, unit, root, before, after, bound }) {
  const findings = [], inline = [], oracleNotes = [];
  const oracleRel = after.match(/^ORACLE\b.*?->\s*(\S+)/m)?.[1]; const op = oracleRel ? posix.join(root, oracleRel) : null;
  const oracleChanged = op ? at(base, op) !== at(head, op) : null;
  const stale = staleLangs(bound);
  const d = explainDiff(before, after, { oracleChanged, langs: stale });   // only the files this PR left bound to the old version
  const od = oracleChanged ? oracleDiff(at(base, op) ?? '', at(head, op) ?? '') : null;
  const tally = od ? { state: od.after, rewritten: od.rewritten.length, delta: testsDelta(od.added.length, od.removed.length) } : null;
  const rewrote = answersRewritten(tally?.rewritten ?? 0, /^FIDELITY\s+package\b/m.test(before), anchorOf(before), anchorOf(after)); const src = anchorSource(anchorOf(after));
  const steps = {
    stopRewritten: () => { d.warnings.unshift({ level: 'stop', text: rewrittenStopText(od.rewritten.length, od.rewritten.filter((x) => x.hidden).length, src), kind: 'rewritten' }); },
    stopUnreadable: () => { d.warnings.unshift({ level: 'stop', kind: 'oracle-unreadable', text: oracleUnreadableText(op, od.after) }); findings.push({ level: 'error', path: op, title: `${unit}: test file unreadable`, message: d.warnings[0].text }); },
    formattingOnly: () => partOf({ unit, path, status: 'pass', change: 'formatting only', tests: '✓ unchanged', bindings: '✓', citations: '✓' }, `### \`${path}\`\nFormatting only: nothing a reader or a test can see changed.`, { findings }),
    noteRewritten: () => { oracleNotes.push([op, od.rewritten, src]); },
    full: () => {
      const warn = d.warnings.map((w) => `> ${ICON[w.level]} ${esc(w.text)}`).join('\n>\n');
      const shown = d.changes.map((c) => ({ ...c, html: c.diff ? diffHtml(c.diff) : esc(c.text) }));
      const rows = shown.map((c) => changeRow({ label: esc(c.label), kind: c.kind, chip: chip(c.checked), isDiff: Boolean(c.diff), shown: c.html, why: c.whyDiff ? diffHtml(c.whyDiff) : null })).join('\n\n');
      const block = `### \`${path}\` · unit \`${d.unit}\`\n${warn}${staleNotice(stale)}\n\n${rows}${testsSection(od ? op : null, od ? testLines(od) : [])}\n\n<details><summary>Read the whole contract in plain English (after this PR)</summary>\n\n${readable(explain(after))}\n</details>`;
      // inline notes: each changed TESTED part, on the first line of it this PR touched
      const lines = changedLines(base, head, path), sp = spans(after); const testsMoved = oracleChanged !== false;
      const e = explain(after); const gl = gitLine(after); const lineOf = new Map(e.sections.flatMap((s) => s.items.map((it) => [`${s.title}|${it.id}`, gl(it.line)])));
      for (const c of shown.filter((x) => x.checked && x.kind !== 'removed')) {
        const start = lineOf.get(`${c.section}|${c.id}`); if (!start) continue;
        const line = firstChangedLine(start, sp.get(start) ?? start, lines); if (!line) continue;
        const note = testedChangeNote({ unit, label: c.label, labelHtml: esc(c.label), chip: chip(true), path, line, testsMoved, shown: c.html, stale, message: plain(c.diff ? c.diff.filter((p) => p.op !== '-').map((p) => p.text).join('') : c.text) });
        inline.push({ path, line, body: `${NOTE}\n${note.body}` }); findings.push(note.finding);
      }
      findings.push(...contractFindings({ unit, path, firstLine: inline[0]?.line ?? null, citations: d.warnings.filter((x) => x.kind === 'citation').map((w) => w.text), stale }));
      const tested = d.changes.filter((c) => c.checked);
      const row = { unit, path, ...unitReport({ stopped: d.warnings.some((w) => w.level === 'stop'), tested: tested.map((c) => c.label), changes: d.changes.length, tests: unitTestsCell(tally, tested.length > 0), stale, contradicted: d.warnings.some((w) => w.kind === 'citation') }) };
      return partOf(row, block, { stops: d.warnings.filter((w) => w.level === 'stop').length, findings, inline, oracleNotes });
    },
  };
  const moved = Boolean(od && testsChanged([od.added.length, od.removed.length, od.rewritten.length, od.inputsChanged.length, od.moved.length, od.otherChanged.length, od.fileChanged.length], od.reordered, od.after));
  return contractReviewSteps(rewrote, od ? od.after : null, d.changes.length, moved).map((step) => steps[step]()).at(-1);
}
// the notes on the lines of an oracle file where answers captured from a package were rewritten
function rewrittenNotes(base, head, [op, cases, src], said) {
  const lines = changedLines(base, head, op); const fileLines = (at(head, op) ?? '').split('\n');
  for (const x of cases) { const at0 = fileLines.findIndex((l) => l.includes(`"name": "${x.name}"`)); if (at0 < 0) continue;
    const line = firstChangedLine(at0 + 1, Math.min(fileLines.length, at0 + 60), lines); if (!line) continue;
    const note = rewrittenAnswerNote({ name: x.name, hidden: x.hidden, input: x.input, from: x.from, to: x.to, inputHtml: esc(x.input), fromHtml: esc(x.from), toHtml: esc(x.to), source: src, path: op, line });
    said.findings.push(note.finding); said.inline.push({ path: op, line, body: `${NOTE}\n${note.body}` }); }
}
// a language file the PR changed without its contract
function langFilePart(head, f) {
  const t = at(head, f), m = familyFile(basename(f)); const p = at(head, posix.join(dirname(f), `${m.unit}.sir`));
  const rep = langFileReport(m.unit, f, m.lang, t === null ? null : p === null ? 'no-primary' : bindingOf(t, p).status);
  return partOf(rep.row, rep.block, rep.finding ? { stops: 1, findings: [rep.finding] } : {});
}
function readable(e) {
  return [e.summary.map((s) => `- ${esc(s)}`).join('\n'), ...e.sections.map((s) => `**${esc(s.title)}** · ${chip(s.checked)}\n${s.items.map((it) => `- ${it.label ? `*${esc(it.label)}:* ` : ''}${esc(it.text)}${it.why.length ? ` <sub>(why: ${esc(it.why.join('; '))})</sub>` : ''}`).join('\n')}`)].join('\n\n');
}

// ---- GitHub: the sticky comment and the inline notes (replaced on every run, so a push never stacks duplicates) --------
async function gh(method, url, body) {
  const r = await fetch(`https://api.github.com${url}`, { method, headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(`${method} ${url}: ${r.status} ${await r.text()}`); return r.status === 204 ? null : r.json();
}
const all = async (url) => { const out = []; for (let p = 1; ; p++) { const page = await gh('GET', `${url}${url.includes('?') ? '&' : '?'}per_page=100&page=${p}`); out.push(...page); if (page.length < 100) return out; } };
/** The GitHub Action: comment, line notes, annotations, the job summary; → the exit code (1 = a Stop, unless failOn is 'never'). */
export async function run({ failOn = 'stop', comment = true, notes = true } = {}) {
  const ev = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')); const pr = ev.pull_request; const repo = process.env.GITHUB_REPOSITORY;
  if (!pr) { console.log('sir-review: not a pull_request event; nothing to review'); return 0; }
  const r = review({ base: pr.base.sha, head: pr.head.sha }); const { body, inline } = r; const seen = { mine: null };
  const steps = {
    annotate: () => { console.log(annotations(r.findings)); },
    summary: () => { writeFileSync(process.env.GITHUB_STEP_SUMMARY, summary(r), { flag: 'a' }); },
    comment: async () => { seen.mine = (await all(`/repos/${repo}/issues/${pr.number}/comments`)).find((c) => c.body?.startsWith(MARKER));
      if (seen.mine) await gh('PATCH', `/repos/${repo}/issues/comments/${seen.mine.id}`, { body }); else await gh('POST', `/repos/${repo}/issues/${pr.number}/comments`, { body }); },
    clearNotes: async () => { for (const c of (await all(`/repos/${repo}/pulls/${pr.number}/comments`)).filter((c) => c.body?.startsWith(NOTE))) await gh('DELETE', `/repos/${repo}/pulls/comments/${c.id}`); },
    postNotes: async () => { await gh('POST', `/repos/${repo}/pulls/${pr.number}/reviews`, { commit_id: pr.head.sha, event: 'COMMENT', comments: inline.map((c) => ({ path: c.path, line: c.line, side: 'RIGHT', body: c.body })) }); },
    say: () => { console.log(reviewRunLine(Boolean(seen.mine), Boolean(notes), inline.length, r.stops)); },
    exit: () => reviewExitCode(r.stops, failOn),
  };
  let code; for (const step of reviewRunSteps({ findings: r.findings.length, summaryPath: process.env.GITHUB_STEP_SUMMARY ?? null, comment: Boolean(comment), notes: Boolean(notes), inline: inline.length })) code = await steps[step]();
  return code;
}
