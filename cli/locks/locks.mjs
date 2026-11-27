// rdv lock — the front door (SIR v0.6 work). Plain-words commands over the same judge:
//   lock        "this works; stop anything from changing what it does"
//   locks       "does everything locked still do what it did?"
//   relock      show, then record, a change the person asked for
//   lock-add    more recorded answers for an existing lock
//   strength    how many deliberate breaks would the lock catch
//   receipt     what is held, by what, and what nobody is vouching for
//   dictionary  every word the project already has
// It adds no judge of its own: encoding, grading, validation and the plain-English reading are this repo's modules (one
// judge). A lock is an ordinary SIR v0.5 unit directory (.rederive/units/<unit>/{sir,oracle,oracles}) plus lock.json, so
// sir-factory can upgrade it to a verified unit later. Every line a person reads is fixed text keyed to a fact.
// words: accepting, grading, files
import { keptThisRun } from '../words/shared/keptThisRun.mjs';
import { unitNames } from '../words/lock/unitNames.mjs';
import { notYetText } from '../words/status/notYetText.mjs';
import { earnedDeclaration } from '../words/accept/earnedDeclaration.mjs';
import { evidenceLines } from '../words/accept/evidenceLines.mjs';
import { pageWordOrder } from '../words/accept/pageWordOrder.mjs';
import { keptRulingsName } from '../words/accept/keptRulingsName.mjs';
import { rulingsSummary } from '../words/accept/rulingsSummary.mjs';
import { pageRoute } from '../words/accept/pageRoute.mjs';
import { rulingsPostOk } from '../words/accept/rulingsPostOk.mjs';
import { openCommand } from '../words/accept/openCommand.mjs';
import { heldOutTurn } from '../words/replay/heldOutTurn.mjs';
import { heldOutNote } from '../words/replay/heldOutNote.mjs';
import { passSurvived } from '../words/status/passSurvived.mjs';
import { tamperedWhy } from '../words/answers/tamperedWhy.mjs';
import { domainLine } from '../words/receipt/domainLine.mjs';
import { specifierParts } from '../words/lock/specifierParts.mjs';
import { savedAnswerOk } from '../words/shared/savedAnswerOk.mjs';
import { sourceChoice } from '../words/lock/sourceChoice.mjs';
import { batchCite } from '../words/lock/batchCite.mjs';
import { anchorRowsOk } from '../words/lock/anchorRowsOk.mjs';
import { forgetReasonOk } from '../words/lock/forgetReasonOk.mjs';
import { shapeWatch } from '../words/glue/shapeWatch.mjs';
import { readFileSync, renameSync, writeFileSync as writeFileNow, mkdirSync, existsSync, readdirSync, realpathSync, rmSync as rmNow, copyFileSync as copyFileNow, mkdtempSync, symlinkSync, statSync, writeSync , utimesSync } from 'node:fs';
// Every file this module writes, copies or removes is counted, so that what was seen of the project's files earlier in a run is
// looked at again after rdv itself has changed one (a build installs code, then asks whether the word still gives its answers).
let WRITES = 0;
const writeFileSync = (...a) => { WRITES++; filesWritten(); return writeFileNow(...a); };
const copyFileSync = (...a) => { WRITES++; filesWritten(); return copyFileNow(...a); };
const rmSync = (...a) => { WRITES++; filesWritten(); return rmNow(...a); };
import { join, resolve, relative, dirname, extname, basename, sep, posix } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync, execFile, spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { registerHooks, stripTypeScriptTypes, createRequire } from 'node:module';
import { parse as parseJs } from 'acorn';
import { parseTypeDecl, typeText, sigText as printSig, parseSig, encode, encodeJsNative, escapeMarkers, vectorSetSha, canonicalString, display, decode as decodeTagged, ENCODING } from '../sir/canon.mjs';
import { encodeLegacy, decodeLegacy } from '../sir/legacy.mjs';
import { gradeArtifact } from '../lang/grade.mjs';
import { nativeCaller } from '../lang/native.mjs';
import { withOutside, standInSource, evenSql } from '../outside/standin.mjs';
import * as SQL from '../outside/sql.mjs';
import * as API from '../outside/api.mjs';
import { fileFacts, projectReach, reachWords, isStrong, STRONG } from './reach.mjs';
import { readDenials, standing as standingDenials, denialRefusal, checkDenials, editBreaks, howChecked, denialLines } from './denials.mjs';
import { extensionCases, gradeExtension } from '../lang/extension.mjs';
import { validate, DEBT_CODES } from '../sir/validate.mjs';
import { explain } from '../lsp/explain.mjs';
import { DIRECTIVES, canonicalSha } from '../sir/sir-parse.mjs';
import { modeFor, sessionBrief, verifierFor } from './config.mjs';
import { cmdConfig, attestWhyNot, hardenTurnedOff, hardenSwitches, settingNow, effortRaw, CONFIG_USAGE, startLine, namedOnLine, roleNote, briefSettings } from './settings.mjs';
const roleNoteText = (root, role) => roleNote(root, role).map((l) => `\n${l}`).join('');   // the agent a role is started as, where the project names one (rdv config agents)
import { projectLogic, projectShape, unmeasuredFiles, shapeIn, functionText, filesWritten } from './glue.mjs';
import { isGo, goFunction } from '../lang/go-held.mjs';
import { isDart, dartFunction, dartRoom, dartRoomFunction, dartSigAt, dartEnumsAt } from '../lang/dart-held.mjs';
import { enumDeclaration } from '../words/defs/enumDeclaration.mjs';
import { keptIsCurrent } from '../words/shared/keptIsCurrent.mjs';
import { retirePassPoints } from '../words/lock/retirePassPoints.mjs';
import { settledDigest } from '../words/challenge/settledDigest.mjs';
import { pointsToAdd } from '../words/settle/pointsToAdd.mjs';
import { effortFor } from '../words/harden/effortFor.mjs';
import { hardenPlan } from '../words/harden/hardenPlan.mjs';
import { hardenRestarts } from '../words/harden/hardenRestarts.mjs';
import { askNext } from '../words/harden/askNext.mjs';
import { effortSetting } from '../words/harden/effortSetting.mjs';
import { hardenWaiting } from '../words/harden/hardenWaiting.mjs';
import { hardenStepThen } from '../words/harden/hardenStepThen.mjs';
import { hardenAgents } from '../words/harden/hardenAgents.mjs';
import { hardenKept } from '../words/harden/hardenKept.mjs';
import { hardenCommand } from '../words/harden/hardenCommand.mjs';
import { hardenStartText } from '../words/harden/hardenStartText.mjs';
import { relockNotRecorded } from '../words/lock/relockNotRecorded.mjs';
import { relockRulesRefusal } from '../words/lock/relockRulesRefusal.mjs';
import { rulesUnmoved } from '../words/lock/rulesUnmoved.mjs';
import { auditGradeRefusal } from '../words/audit/auditGradeRefusal.mjs';
import { auditDiffRefusal } from '../words/audit/auditDiffRefusal.mjs';
import { auditPlan } from '../words/audit/auditPlan.mjs';
import { diffLineOf } from '../words/audit/diffLineOf.mjs';
import { diffUnder } from '../words/audit/diffUnder.mjs';
import { diffCase } from '../words/audit/diffCase.mjs';
import { diffCaseTaken } from '../words/audit/diffCaseTaken.mjs';
import { buildWhereRefusal } from '../words/builds/buildWhereRefusal.mjs';
import { buildRulesRefusal } from '../words/builds/buildRulesRefusal.mjs';
import { buildPlan } from '../words/builds/buildPlan.mjs';
import { buildAnswersRefusal } from '../words/builds/buildAnswersRefusal.mjs';
import { challengeRefusal } from '../words/challenge/challengeRefusal.mjs';
import { challengePlan } from '../words/challenge/challengePlan.mjs';
import { challengeAfter } from '../words/challenge/challengeAfter.mjs';
import { rulesChange } from '../words/lock/rulesChange.mjs';
import { attachNext } from '../words/lock/attachNext.mjs';
import { forgetOutcome } from '../words/lock/forgetOutcome.mjs';
import { rulesWrittenText } from '../words/lock/rulesWrittenText.mjs';
import { sigRefitRefusal } from '../words/lock/sigRefitRefusal.mjs';
import { replayLine } from '../words/replay/replayLine.mjs';
import { replayChangedLines } from '../words/replay/replayChangedLines.mjs';
import { replayClosing } from '../words/replay/replayClosing.mjs';
import { remoteSendable } from '../words/replay/remoteSendable.mjs';
import { bundleVerdict } from '../words/replay/bundleVerdict.mjs';
import { replayBatches } from '../words/replay/replayBatches.mjs';
import { replayVerifier } from '../words/replay/replayVerifier.mjs';
import { replayPlan } from '../words/replay/replayPlan.mjs';
import { shapeNotice } from '../words/hook/shapeNotice.mjs';
import { sessionStartText } from '../words/hook/sessionStartText.mjs';
import { hookFileKind } from '../words/hook/hookFileKind.mjs';
import { hookLockSays } from '../words/hook/hookLockSays.mjs';
import { dupeNotice } from '../words/hook/dupeNotice.mjs';
import { buildsMode } from '../words/hook/buildsMode.mjs';
import { hookOffSource } from '../words/hook/hookOffSource.mjs';
import { hookEventSteps } from '../words/hook/hookEventSteps.mjs';
import { hookEditSteps } from '../words/hook/hookEditSteps.mjs';
import { sourceLang } from '../words/lock/sourceLang.mjs';
import { lockFlagsRefusal } from '../words/lock/lockFlagsRefusal.mjs';
import { lockPlan } from '../words/lock/lockPlan.mjs';
import { inputsCite } from '../words/lock/inputsCite.mjs';
import { lockNames } from '../words/lock/lockNames.mjs';
import { hostFits } from '../words/lock/hostFits.mjs';
import { argCountRefusal } from '../words/answers/argCountRefusal.mjs';
import { captureInputNext } from '../words/answers/captureInputNext.mjs';
import { captureFormNext } from '../words/answers/captureFormNext.mjs';
import { oneAnswerRefusal } from '../words/answers/oneAnswerRefusal.mjs';
import { asideWhy } from '../words/answers/asideWhy.mjs';
import { countOption } from '../words/builds/countOption.mjs';
import { briefText } from '../words/receipt/briefText.mjs';
import { builderQuestion } from '../words/builds/builderQuestion.mjs';
import { builderLine } from '../words/builds/builderLine.mjs';
import { buildersUnsure } from '../words/builds/buildersUnsure.mjs';
import { oneLine } from '../words/contract/oneLine.mjs';
import { toolEnvelope as toolEnvelopeOf } from '../words/contract/toolEnvelope.mjs';
import { anchorLine as anchorLineOf } from '../words/contract/anchorLine.mjs';
import { unitNotes } from '../words/contract/unitNotes.mjs';
import { questionLine } from '../words/challenge/questionLine.mjs';
import { sigRefusal } from '../words/lock/sigRefusal.mjs';
import { alreadyLocked } from '../words/lock/alreadyLocked.mjs';
import { passHeader } from '../words/challenge/passHeader.mjs';
import { buildAfter } from '../words/builds/buildAfter.mjs';
import { builderNext } from '../words/builds/builderNext.mjs';
import { installRefusal } from '../words/builds/installRefusal.mjs';
import { settleBy } from '../words/settle/settleBy.mjs';
import { settleAnswer } from '../words/settle/settleAnswer.mjs';
import { settleRecorded } from '../words/settle/settleRecorded.mjs';
import { draftContract } from '../words/contract/draftContract.mjs';
import { operatorBreaks } from '../words/strength/operatorBreaks.mjs';
import { literalBreaks } from '../words/strength/literalBreaks.mjs';
import { effortAsked } from '../words/harden/effortAsked.mjs';
import { stateArgRefusal } from '../words/answers/stateArgRefusal.mjs';
import { slowSays } from '../words/challenge/slowSays.mjs';
import { savedAnswerStands } from '../words/shared/savedAnswerStands.mjs';
import { wordCode } from './wordCode.mjs';
import { acceptRulings } from '../words/accept/acceptRulings.mjs';
import { acceptPageHtml } from './accept-page.mjs';
import { createServer } from 'node:http';
import { typeValues } from '../words/answers/typeValues.mjs';
import { cartesian } from '../words/answers/cartesian.mjs';
import { goModuleAt, sweepGo } from '../lang/go-sweep.mjs';
import { loadDriver, allDrivers, portLanguages, addDriver, removeDriver, HOST_LANGUAGES } from '../lang/drivers.mjs';
import { hiddenCases } from './replay.mjs';
import { moveWords } from './move.mjs';
import { earlierAddresses } from '../words/replay/earlierAddresses.mjs';
import { randomBytes } from 'node:crypto';
// the words: each decides one thing, has a contract and recorded answers (.rederive/units), and is called from the glue below
import { standingOf } from '../words/status/standingOf.mjs';
import { meetsStanding } from '../words/status/meetsStanding.mjs';
import { heldBackByDigest } from '../words/answers/heldBackByDigest.mjs';
import { snakeName } from '../words/shared/snakeName.mjs';
import { wordKey } from '../words/hook/wordKey.mjs';
import { sourceClass } from '../words/lock/sourceClass.mjs';
const SOURCE_CLASS_NAMES = ['anchor', 'reference', 'construction', 'ruling', 'derived', 'self'].filter((n) => sourceClass(n));   // the names the word knows, for a message; the word's file holds the word and nothing else
import { pointsTally } from '../words/settle/pointsTally.mjs';
import { pointsLine as pointsLineOf } from '../words/settle/pointsLine.mjs';
import { blocksOf as blocksOfText } from '../words/contract/blocksOf.mjs';
import { rulesDoc } from '../words/contract/rulesDoc.mjs';
import { stampContract } from '../words/contract/stampContract.mjs';
import { digestText } from '../words/contract/digestText.mjs';
import { receiptHead } from '../words/receipt/receiptHead.mjs';
import { strengthLines } from '../words/strength/strengthLines.mjs';
import { receiptTail } from '../words/receipt/receiptTail.mjs';
import { stopText as stopTextOf } from '../words/receipt/stopText.mjs';
import { exactLock } from '../words/lock/exactLock.mjs';
import { hostOnly } from '../words/lock/hostOnly.mjs';
import { defsOf } from '../words/defs/defsOf.mjs';
import { typeWords } from '../words/receipt/typeWords.mjs';
import { receiptShape } from '../words/receipt/receiptShape.mjs';
import { receiptRules } from '../words/receipt/receiptRules.mjs';
import { heldByLine } from '../words/receipt/heldByLine.mjs';
import { receiptEvidence } from '../words/receipt/receiptEvidence.mjs';
// words: status, defs, ports, receipts
import { modeLine } from '../words/status/modeLine.mjs'; import { heldLine } from '../words/status/heldLine.mjs'; import { typeStopText } from '../words/status/typeStopText.mjs'; import { strengthCell } from '../words/strength/strengthCell.mjs'; import { statusRow } from '../words/status/statusRow.mjs'; import { standingCounts } from '../words/status/standingCounts.mjs'; import { readyText } from '../words/status/readyText.mjs'; import { debtSummary } from '../words/status/debtSummary.mjs'; import { shapeLine } from '../words/status/shapeLine.mjs'; import { underHolds } from '../words/status/underHolds.mjs';
import { strengthReport } from '../words/strength/strengthReport.mjs'; import { pointText } from '../words/settle/pointText.mjs'; import { dictionaryLine } from '../words/receipt/dictionaryLine.mjs'; import { locksRow } from '../words/status/locksRow.mjs'; import { locksTally } from '../words/status/locksTally.mjs'; import { defKindText } from '../words/defs/defKindText.mjs'; import { defUsersLine } from '../words/defs/defUsersLine.mjs';
import { citeCounts } from '../words/defs/citeCounts.mjs';
import { assembleStart } from '../words/port/assembleStart.mjs'; import { assembleChecked } from '../words/port/assembleChecked.mjs'; import { assembleWhyLeft } from '../words/port/assembleWhyLeft.mjs'; import { assemblePlan } from '../words/port/assemblePlan.mjs';
import { quorum } from '../verdict.mts'; import { portStart } from '../words/port/portStart.mjs'; import { portReady } from '../words/port/portReady.mjs'; import { portStage } from '../words/port/portStage.mjs'; import { portGradeStart } from '../words/port/portGradeStart.mjs'; import { portGradeReport } from '../words/port/portGradeReport.mjs'; import { portBuildFault } from '../words/port/portBuildFault.mjs';
import { stampPlan } from '../words/defs/stampPlan.mjs'; import { syncPlan } from '../words/defs/syncPlan.mjs'; import { defLineKind } from '../words/defs/defLineKind.mjs'; import { restamped } from '../words/defs/restamped.mjs'; import { syncedLines } from '../words/defs/syncedLines.mjs';
import { pointsListed } from '../words/settle/pointsListed.mjs'; import { dictionaryBody } from '../words/receipt/dictionaryBody.mjs'; import { questionsPlan } from '../words/settle/questionsPlan.mjs'; import { strengthStart } from '../words/strength/strengthStart.mjs'; import { strengthSaid } from '../words/strength/strengthSaid.mjs'; import { driverPlan } from '../words/drivers/driverPlan.mjs';
import { gluePlan } from '../words/glue/gluePlan.mjs'; import { shapePlan } from '../words/glue/shapePlan.mjs';
import { defsStart } from '../words/defs/defsStart.mjs'; import { defsReport } from '../words/defs/defsReport.mjs'; import { defsFailed } from '../words/defs/defsFailed.mjs'; import { defSourceLine } from '../words/defs/defSourceLine.mjs';
import { examplesChosen } from '../words/builds/examplesChosen.mjs';
import { locksStart } from '../words/status/locksStart.mjs'; import { locksPlan } from '../words/status/locksPlan.mjs'; import { statusStart } from '../words/status/statusStart.mjs'; import { statusReport } from '../words/status/statusReport.mjs';
import { shapeSummary } from '../words/glue/shapeSummary.mjs'; import { shapeRow } from '../words/glue/shapeRow.mjs'; import { moreNote } from '../words/glue/moreNote.mjs'; import { glueRow } from '../words/glue/glueRow.mjs'; import { flutterNote } from '../words/glue/flutterNote.mjs'; import { examplesNote } from '../words/builds/examplesNote.mjs';
import { portRefusal } from '../words/port/portRefusal.mjs'; import { portLangFile } from '../words/port/portLangFile.mjs'; import { portBuilderLine } from '../words/port/portBuilderLine.mjs'; import { portVerdict } from '../words/port/portVerdict.mjs'; import { driverRow } from '../words/drivers/driverRow.mjs'; import { driverAdded } from '../words/drivers/driverAdded.mjs'; import { citedPackageName } from '../words/defs/citedPackageName.mjs'; import { citedDocument } from '../words/defs/citedDocument.mjs'; import { importsOf } from '../words/shared/importsOf.mjs'; import { compositionRefusal } from '../words/builds/compositionRefusal.mjs'; import { composedCodeDebt } from '../words/builds/composedCodeDebt.mjs'; import { assembleLeft } from '../words/port/assembleLeft.mjs';
// words: second pass
import { builderBrief } from '../words/builds/builderBrief.mjs'; import { readerBrief } from '../words/audit/readerBrief.mjs';
import { caseVerdict } from '../words/audit/caseVerdict.mjs'; import { otherCaseVerdict } from '../words/audit/otherCaseVerdict.mjs';
import { fromRefusal } from '../words/lock/fromRefusal.mjs'; import { lockAnswersRefusal } from '../words/lock/lockAnswersRefusal.mjs';
import { answersAlike } from '../words/audit/answersAlike.mjs'; import { buildsCaseVerdict } from '../words/audit/buildsCaseVerdict.mjs'; import { auditBuildsLine } from '../words/audit/auditBuildsLine.mjs';

const sha = (s) => createHash('sha256').update(s).digest('hex');
// one spelling per path: a project reached through a symlink (macOS /var -> /private/var, a linked folder) must never store
// its files as ../.. climbs out of the root
const real = (p) => { const abs = resolve(p); try { return realpathSync(abs); } catch { try { return join(realpathSync(dirname(abs)), abs.slice(dirname(abs).length + 1)); } catch { return abs; } } };
const die = (msg, code = 2) => { console.error(msg); process.exit(code); };
const snake = snakeName;
const today = () => new Date().toISOString().slice(0, 10);
// A function that reads the clock has no stable answers on the wall clock, so it is run on a FROZEN one (SIR §20: time is an
// injected boundary). CLOCK is the instant it is held at; CLOCK_2 is a second, unrelated instant used only to find out
// whether the clock is read at all.
const CLOCK = Date.UTC(2026, 0, 1, 0, 0, 0), CLOCK_2 = CLOCK + 403 * 86_400_000 + 7 * 3_600_000 + 13 * 60_000 + 7_531;
const frozenDate = (Real, ms) => class Frozen extends Real { constructor(...a) { if (a.length) super(...a); else super(ms); } static now() { return ms; } };
function withClock(ms, f) {
  const Real = globalThis.Date;
  globalThis.Date = frozenDate(Real, ms); try { return f(); } finally { globalThis.Date = Real; }
}
/** The same for work that is waited on: the clock stays frozen, nothing it prints is shown and it cannot end rdv, until it settles.
 *  rdv runs one call at a time, so nothing else sees the frozen clock meanwhile. */
async function whileFrozen(ms, f) {
  const Real = globalThis.Date, exit = process.exit, out = process.stdout.write, err = process.stderr.write; const loud = Boolean(process.env.RDV_LOUD);
  globalThis.Date = frozenDate(Real, ms); process.exit = exitRefused('while it is waited on'); if (!loud) { process.stdout.write = () => true; process.stderr.write = () => true; }
  try { return await f(); } finally { globalThis.Date = Real; process.exit = exit; process.stdout.write = out; process.stderr.write = err; }
}

// ---- loading the person's code the way their bundler would. Node alone refuses two things nearly every app relies on:
// an alias such as "@/lib/x" (tsconfig "paths") and an import with no file extension. Both are resolved here, only after
// Node's own resolution has failed, so nothing that already works changes.
const TRY_EXT = ['.ts', '.tsx', '.mts', '.js', '.mjs', '.jsx', '/index.ts', '/index.tsx', '/index.js'];
const tsconfigCache = new Map();
function aliasesFor(dir) {
  for (let d = dir; ; d = dirname(d)) {
    if (tsconfigCache.has(d)) return tsconfigCache.get(d);
    const f = join(d, 'tsconfig.json');
    if (existsSync(f)) { let out = [];
      try { const json = JSON.parse(readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1'));
        const co = json.compilerOptions ?? {}; const base = resolve(d, co.baseUrl ?? '.');
        out = Object.entries(co.paths ?? {}).map(([k, v]) => ({ prefix: k.replace(/\*$/, ''), wild: k.endsWith('*'), targets: v.map((t) => resolve(base, t.replace(/\*$/, ''))) }));
      } catch { /* an unreadable tsconfig gives no aliases */ }
      tsconfigCache.set(d, out); return out; }
    if (dirname(d) === d) return [];
  }
}
const firstExisting = (base) => { if (existsSync(base) && !/[\\/]$/.test(base) && extname(base)) return base; for (const e of TRY_EXT) if (existsSync(base + e)) return base + e; return tsBehindJs(base); };
// TypeScript written for Node's own module rules imports "./x.js" where the file on disk is x.ts: the name is the one the compiled
// file will have. The person's compiler follows it; so does this.
const JS_IS = { js: ['.ts', '.tsx'], jsx: ['.tsx'], mjs: ['.mts'], cjs: ['.cts'] };
const tsBehindJs = (p) => { const m = /\.(js|jsx|mjs|cjs)$/.exec(p); if (!m) return null; const stem = p.slice(0, -m[0].length); for (const e of JS_IS[m[1]]) if (existsSync(stem + e)) return stem + e; return null; };
let started = false;
function start() {   // only when a lock command runs: nothing here touches the rest of rdv
  if (started) return; started = true;
  if (typeof registerHooks !== 'function' || typeof stripTypeScriptTypes !== 'function') die(`This needs Node 22.15 or later (this is ${process.version}). Only rdv setup, init, doctor, check, guard and audit work on older versions (Node 18.20 and later).`);
  process.env.TZ = 'UTC';   // answers that depend on the local zone are recorded in one fixed zone, like the frozen clock
  startLoading();
  // The person's file runs in this process. Something it starts when it is loaded (a connection to a database that is not there) can
  // fail later, in the background, with nothing of rdv's on the stack: that is said in words, with what to do, not as Node's crash.
  process.on('uncaughtException', (e) => { if (String(e?.stack ?? '').includes('cli/locks/locks.mjs') || String(e?.stack ?? '').includes('dist/cli.cjs')) throw e;
    process.stderr.write(`\nSomething a loaded file started failed in the background: ${String(e?.message ?? e).split('\n')[0]}\nIf the file (or one it imports) connects to a database or a service when it is loaded, name that module so it is stood in for: rdv lock <file> <function> --inputs <file> --outside ./path/to/that/module\n`); process.exit(1); });
  // A WORD WHOSE OUTSIDE IS STOOD IN FOR is loaded under a tag (?rdvout=N). Whatever that load imports from the project carries the
  // tag on, so the stand-in reaches a database module however deep it is imported, and only for this word: another word that
  // imports the same module for real, checked in the same run, still gets the real one.
  registerHooks({ resolve(specifier, context, nextResolve) {
    const tag = /[?&]rdvout=(\d+)/.exec(context.parentURL ?? '')?.[1]; if (tag === undefined) return plainResolve(specifier, context, nextResolve);
    const set = OUT_SETS[Number(tag)]; const pkg = [...set.packages.keys()].find((p) => specifier === p || specifier.startsWith(p + '/'));
    if (pkg) return { url: 'data:text/javascript,' + encodeURIComponent(standInSource(pkg, set.packages.get(pkg))), shortCircuit: true };
    const r = plainResolve(specifier, context, nextResolve); const bare = r.url.split('?')[0];
    if (set.files.has(bare)) return { url: 'data:text/javascript,' + encodeURIComponent(standInSource(basename(fileURLToPath(bare)).replace(/\.[^.]+$/, ''), set.files.get(bare))), shortCircuit: true };
    if (bare.startsWith('file:') && !bare.includes('/node_modules/') && !/[?&]rdvout=/.test(r.url)) return { ...r, url: r.url + (r.url.includes('?') ? '&' : '?') + `rdvout=${tag}` };
    return r;
  } });
}
const OUT_SETS = []; const OUT_TAGS = new Map(); const OUTSIDE_NEW = new Map();
/** The names a file exports, read from its text: the file is the outside, so it is never loaded to find out. */
function exportNamesOf(file) {
  let js; try { js = sourceJs(file); } catch { return []; } const names = new Set();
  try { for (const node of parseJs(js, { ecmaVersion: 'latest', sourceType: 'module' }).body) { if (node.type !== 'ExportNamedDeclaration') continue;
    if (node.declaration?.id?.name) names.add(node.declaration.id.name); for (const d of node.declaration?.declarations ?? []) if (d.id?.name) names.add(d.id.name);
    for (const sp of node.specifiers ?? []) names.add(sp.exported.name ?? sp.exported.value); } } catch { /* not a module: read as CommonJS below */ }
  for (const m of js.matchAll(/(?:^|[^.\w])exports\.([A-Za-z_$][\w$]*)\s*=/g)) names.add(m[1]);
  const whole = /module\.exports\s*=\s*\{([^}]*)\}/.exec(js); if (whole) for (const part of whole[1].split(',')) { const k = /^\s*([A-Za-z_$][\w$]*)/.exec(part)?.[1]; if (k) names.add(k); }
  return [...names];
}
/** What a word's outside is, ready for a load: the tag its load carries and the global names stood in for. null when it has none.
 *  A name is a file of the project (as written, from the project's root), the global fetch, or else a package. */
async function outsideFor(root, lock) {
  const obs = observedOf(root, lock.unit); const specs = OUTSIDE_NEW.get(lock.unit) ?? obs.outside; if (!specs.length) return null; const extra = OUTSIDE_EXTRA.get(lock.unit) ?? obs;
  const key = root + '\n' + specs.join('\n') + '\n' + JSON.stringify(extra.sql ?? null); if (OUT_TAGS.has(key)) return OUT_TAGS.get(key);
  const set = { files: new Map(), packages: new Map() }; const globals = [];
  for (const spec of specs) { if (spec === 'fetch') { globals.push('fetch'); continue; }
    const file = firstExisting(resolve(root, spec)); if (file) { set.files.set(pathToFileURL(real(file)).href, exportNamesOf(file)); continue; }
    let names = []; try { const m = await import(pathToFileURL(createRequire(join(root, 'package.json')).resolve(spec)).href); names = Object.keys(m).filter((k) => k !== 'default'); if (m.default && typeof m.default === 'object') names.push(...Object.keys(m.default)); } catch { /* not installed, or not loadable: its default export alone is stood in for */ }
    set.packages.set(spec, [...new Set(names)]); }
  OUT_SETS.push(set); const out = { tag: OUT_SETS.length - 1, globals, engine: extra.sql ? sqlEngineFor(root, extra.sql) : null }; OUT_TAGS.set(key, out); return out;
}
// ---- A REAL ENGINE BEHIND THE STAND-IN. With a schema named, nobody writes the rows a query gives: each SQL statement the function
// sends is run on a real PostgreSQL, against a small state of the database enumerated from the schema (empty tables, one row, nulls
// in every column that allows them, duplicates, boundary values), in a transaction that is always rolled back. A statement sees
// what the statements before it in the same run did. What the engine answered is kept (.rederive/cache, never committed) under
// the engine's version, the schema, the state and the statement, so a check asks the engine only for a statement it has not seen.
const OUTSIDE_EXTRA = new Map();
const psqlArgv = () => { const c = process.env.RDV_PSQL; if (c) { try { const a = JSON.parse(c); if (Array.isArray(a)) return a.map(String); } catch { /* a command line */ } return c.split(/\s+/).filter(Boolean); } return process.env.RDV_PG ? ['psql', process.env.RDV_PG] : null; };
const ENGINE_HOW = 'Set RDV_PG to the URL of an EMPTY scratch PostgreSQL database the answers may be asked of (the same major version as production; it refuses a database that holds tables of its own, every run is rolled back and nothing is kept in it), or RDV_PSQL to the psql command to use.';
// One small file per answer, written whole and then moved into place. (It was one file for all of them, read and rewritten when a
// process ended: a lock measures its strength in several processes at once, each rewrote the file with what it knew, and answers were
// lost, so a later check with no engine met a statement "it had never run". Found on a clean Linux machine, one run in two.)
const sqlKeptDir = (root) => join(root, '.rederive', 'cache', 'sql-answers');
function sqlKeptRead(root, key) { try { return JSON.parse(readFileSync(join(sqlKeptDir(root), `${key}.json`), 'utf8')); } catch { return null; } }
function sqlKeptWrite(root, key, value) { try { const dir = sqlKeptDir(root); mkdirSync(dir, { recursive: true }); const ignore = join(root, '.rederive', 'cache', '.gitignore'); if (!existsSync(ignore)) writeFileNow(ignore, '*\n');
  const tmp = join(dir, `.${key}.${process.pid}.tmp`); writeFileNow(tmp, JSON.stringify(value)); renameSync(tmp, join(dir, `${key}.json`)); } catch { /* an answer that cannot be kept is only asked again */ } }
async function engineAnswer(root, cfg, ask) {
  const ddl = readFileSync(join(root, cfg.schema), 'utf8'); const key = sha(JSON.stringify([cfg.engine, sha(ddl), ask.state, ask.prelude.map((x) => [evenSql(x.query), x.params]), evenSql(ask.query), ask.params])); /* spacing outside quotes is not part of the question */ const was = sqlKeptRead(root, key); if (was) return was;
  const psql = psqlArgv(); if (!psql) throw Object.assign(new Error(`a statement it sends has not been run before and no engine is set. ${ENGINE_HOW}`), { code: 'ENGINE_NOT_SET' });
  let r; try { const a = await SQL.runQuery({ psql, ddl, ...ask }); r = { rows: a.rows ?? null, after: a.after ?? null, count: a.count ?? null }; }
  catch (e) { if (e?.setup) throw Object.assign(new Error(`this state of the database could not be set up: ${String(e.message).split('\n')[0]}`), { harness: true });
    if (e?.code === 'RDV_PUBLIC_NOT_EMPTY') throw Object.assign(new Error(`the database at RDV_PG is not empty: ${String(e.message).split('\n')[0]}. ${ENGINE_HOW}`), { refuse: true, code: e.code });
    // what the harness itself will not run (SQL it cannot read safely, a statement that left its transaction) is not an answer of the function: it is never kept, and the input is set aside with the reason
    if (/^(RDV_|ENGINE_)/.test(String(e?.code ?? '')) || typeof e?.code !== 'string') throw Object.assign(new Error(`the engine could not be asked this statement (${e?.code ?? 'no code'}): ${String(e?.message ?? e).split('\n')[0]}`), { harness: true, code: e?.code ?? 'ENGINE_FAILED' });
    r = { error: { code: e.code, message: String(e.message).split('\n')[0] } }; }
  sqlKeptWrite(root, key, r); return r;
}
/** For one run of the function: the thing that answers each SQL statement it sends, starting from one state of the database.
 *  Rows come back as the list of rows, or as { rows, rowCount } where the project's driver answers so (--sql-reply pg). */
const sqlEngineFor = (root, cfg) => (state) => { const prelude = []; return async (text, params) => {
  const r = await engineAnswer(root, cfg, { state, prelude: prelude.slice(), query: text, params });
  if (r.error) throw Object.assign(new Error(r.error.message), { code: r.error.code });   // a statement that failed changed nothing, so what follows it does not see it
  prelude.push({ query: text, params }); const rows = r.rows ?? []; return cfg.reply === 'pg' ? { rows, rowCount: r.count ?? rows.length } : rows; }; };
/** What --schema asks for, checked against a live engine. */
async function sqlFromFlags(root) {
  const file = firstExisting(resolve(opt('--schema'))); if (!file) die(`rdv lock --schema: there is no file at ${opt('--schema')}`);
  let schema; try { schema = SQL.parseSchema(readFileSync(file, 'utf8')); } catch (e) { die(`rdv lock --schema: ${opt('--schema')} could not be read as PostgreSQL table definitions: ${String(e.message).split('\n')[0]}`); }
  if (!schema.tables.length) die(`rdv lock --schema: ${opt('--schema')} declares no tables (CREATE TABLE ...).`);
  const tables = opt('--tables') ? opt('--tables').split(',').map((x) => x.trim()).filter(Boolean) : null; for (const t of tables ?? []) if (!schema.tables.some((x) => x.name === t)) die(`rdv lock --tables: the schema has no table ${t}. It has: ${schema.tables.map((x) => x.name).join(', ')}`);
  const psql = psqlArgv(); if (!psql) die(`rdv lock --schema: the rows a query gives are asked of a real PostgreSQL, and none is set. ${ENGINE_HOW}`, 1);
  let engine; try { engine = await SQL.engineVersion(psql); } catch (e) { die(`rdv lock --schema: the PostgreSQL at RDV_PG could not be reached (${String(e?.message ?? e).split('\n')[0]}). ${ENGINE_HOW}`, 1); }
  // the schema is tried once on the engine before anything is recorded: a database that is not empty, or a schema the engine will not take, is said now
  try { await SQL.runQuery({ psql, ddl: readFileSync(file, 'utf8'), query: 'select 1 as ok', state: {} }); } catch (e) { die(e?.code === 'RDV_PUBLIC_NOT_EMPTY' ? `rdv lock --schema: the database at RDV_PG is not empty (${String(e.message).split('\n')[0]}). ${ENGINE_HOW}` : `rdv lock --schema: ${opt('--schema')} could not be set up on the engine (${e?.code ?? 'no code'}): ${String(e?.message ?? e).split('\n')[0]}`, 1); }
  const reply = opt('--sql-reply') ?? 'rows'; if (!['rows', 'pg'].includes(reply)) die('rdv lock --sql-reply: rows (a query answers with the list of rows) or pg (it answers with { rows, rowCount }).');
  return { schema: './' + relative(root, real(file)).split(sep).join('/'), reply, engine, ...(tables ? { tables } : {}) };
}
// ---- A DOCUMENT BEHIND THE STAND-IN. With an OpenAPI document named, the replies an API call is given are enumerated from what the
// document says the operation can answer: every status, every optional key missing, every nullable field null. That is what the
// document SAYS, not evidence of what the service does; a real response that was captured is checked against the document first,
// and one that does not fit refuses the lock, because then the document is wrong. The document's fingerprint for this operation
// is kept: a new version that changes what the operation can answer stops every function recorded from the old one.
function apiFromFlags(root) {
  const which = opt('--operation'); if (!which) die('rdv lock --api: name the operation too: --operation <operationId> or --operation "GET /users/{id}"');
  const file = firstExisting(resolve(opt('--api'))); if (!file) die(`rdv lock --api: there is no file at ${opt('--api')}`);
  let spec, replies, print, notes = []; try { spec = API.readSpec(readFileSync(file, 'utf8'), opt('--api')); replies = API.enumerateReplies(spec, which); print = API.fingerprint(spec, which); notes = API.describe(spec, which).split('\n').filter((l) => /^\s*note: /.test(l)).map((l) => l.replace(/^\s*note: /, '')); } catch (e) { die(`rdv lock --api: ${String(e?.message ?? e)}`, 1); }
  // what the document says that no reply could be made for is said, not left out in silence: a status with no reply is a status this lock does not cover
  for (const n of notes) console.error(`rdv lock --api: not covered: ${n}`);
  let real = []; if (opt('--real')) { let given; try { given = JSON.parse(readFileSync(opt('--real'), 'utf8')); } catch (e) { die(`rdv lock --real: ${opt('--real')} is not JSON that can be read (${String(e.message).split('\n')[0]}). It is a list of real responses: [{ "status": 200, "json": { ... } }]`); }
    if (!Array.isArray(given)) die('rdv lock --real: a JSON list of real responses: [{ "status": 200, "json": { ... } }]');
    given.forEach((r, i) => { if (r === null || typeof r !== 'object' || Array.isArray(r) || !Number.isInteger(r.status) || r.status < 100 || r.status > 599) die(`rdv lock --real: response ${i + 1} in ${opt('--real')} has no status. Each is { "status": 200, "json": { ... } } (or "text", and "headers" if they were captured).`); });
    const wrong = given.flatMap((r, i) => API.checkReal(spec, which, r).map((p) => `    response ${i + 1} (status ${r?.status}): ${p.path}: ${p.problem}`));
    if (wrong.length) die(`A real response does not fit ${opt('--api')} for ${which}. The document is wrong or out of date for this operation, and replies enumerated from it would be too:\n${wrong.join('\n')}\nCorrect the document (or the capture) and lock again. Nothing was recorded.`, 1);
    real = given; }
  return { cfg: { spec: './' + relative(root, real_(file)).split(sep).join('/'), operation: which, fingerprint: print, documented: replies.filter((r) => r.documented).length, beyond: replies.filter((r) => !r.documented).length, real: real.length }, replies: [...replies.map((r) => r.reply), ...real] };
}
const real_ = (p) => real(p);
/** The rows of an inputs file, filled out from what stands behind the stand-in: a row with no state of the database gets every
 *  enumerated state, and a row with no reply for fetch gets every reply the document allows. One row in, many out. */
function expandOutsideRows(root, extra, rows, apiReplies = null) {
  if (!Array.isArray(rows)) return rows; let out = rows.map((r) => (Array.isArray(r) ? { args: r } : r)); if (out.some((r) => !r || !Array.isArray(r.args))) return rows;
  if (extra.sql) { const need = out.filter((r) => r.state === undefined).length; if (need) { const schema = SQL.parseSchema(readFileSync(join(root, extra.sql.schema), 'utf8'));
    const states = SQL.enumerateStates(schema, extra.sql.tables ?? schema.tables.map((t) => t.name), { cap: Math.max(6, Math.min(48, Math.floor(144 / need))) });
    out = out.flatMap((r) => (r.state !== undefined ? [r] : states.map((st) => ({ ...r, state: st.state })))); } }
  if (extra.api) { const replies = apiReplies ?? API.enumerateReplies(API.readSpec(readFileSync(join(root, extra.api.spec), 'utf8'), extra.api.spec), extra.api.operation).map((r) => r.reply);
    out = out.flatMap((r) => (r.outside?.fetch !== undefined ? [r] : replies.map((reply) => ({ ...r, outside: { ...(r.outside ?? {}), fetch: [reply] } })))); }
  return out;
}
/** --outside as it is kept: files from the project's root, written ./like/this; fetch and package names as they are. */
function outsideSpecs(root, text) { return String(text ?? '').split(',').map((x) => x.trim()).filter(Boolean).map((spec) => { if (spec === 'fetch') return spec; const file = firstExisting(resolve(spec)); return file ? './' + relative(root, real(file)).split(sep).join('/') : spec; }); }
/** The rows of an inputs file for a word with an outside: each is the arguments, or { args, outside } where outside maps what is
 *  called to the replies it gives in order. Every row becomes the arguments, filled out to the function's own count, and then the replies. */
function rowsWithReplies(rows, arity) {
  if (!Array.isArray(rows)) return rows; const argsOf = (r) => (Array.isArray(r) ? r : r && typeof r === 'object' && Array.isArray(r.args) ? r.args : null);
  const width = Math.max(arity, ...rows.map((r) => argsOf(r)?.length ?? 0));
  return rows.map((r) => { const a = argsOf(r); if (!a) return r; return [...a, ...Array.from({ length: width - a.length }, () => ({ __t: 'undef' })), Array.isArray(r) ? {} : { ...(r.outside ?? {}), ...(r.state !== undefined ? { $state: r.state } : {}) }]; });
}
function plainResolve(specifier, context, nextResolve) {
  try { return nextResolve(specifier, context); } catch (err) {
    if (!context.parentURL?.startsWith('file:')) throw err;
    const from = dirname(fileURLToPath(context.parentURL.split('?')[0])); /* a file path as this system writes it: on Windows a URL's pathname is /C:/…, which is no path there */ const { spec, query } = specifierParts(specifier);
    let hit = null;
    if (spec.startsWith('.') || spec.startsWith('/')) hit = firstExisting(resolve(from, spec));
    else for (const a of aliasesFor(from)) { if (a.wild ? spec.startsWith(a.prefix) : spec === a.prefix) { for (const t of a.targets) { hit = firstExisting(a.wild ? join(t, spec.slice(a.prefix.length)) : t); if (hit) break; } if (hit) break; } }
    if (!hit) throw err;
    return { url: pathToFileURL(hit).href + query, shortCircuit: true };
  }
}
function startLoading() {
  // A TypeScript file is turned into JavaScript here, on every Node, and handed on as the kind of module the person's own
  // tools take it for. Node strips types by itself from 22.18 on, but only the plainest ones: it refuses an enum, asks the other
  // file for a type that was imported without the word "type", and warns on every .ts file of a package that does not say its
  // kind. From 22.15 to 22.17 it refused TypeScript altogether (found on the stated minimum, in a container).
  registerHooks({ load(url, context, nextLoad) {
    const path = url.startsWith('file:') ? url.split('?')[0] : ''; const ext = /\.(ts|mts|cts|tsx|jsx|js)$/.exec(path)?.[1];
    if (!ext || path.includes('/node_modules/')) return nextLoad(url, context);
    const file = fileURLToPath(path);
    // a .js file is Node's own business, with one exception: an app that is bundled is often written as modules inside a package
    // marked commonjs, which its bundler accepts and Node alone refuses ("Cannot use import statement outside a module"); and in
    // a package that says nothing Node works it out but prints a warning over the receipt, once per file
    if (ext === 'js') { if (packageType(dirname(file)) === 'module') return nextLoad(url, context); const js = readFileSync(file, 'utf8');
      return WRITTEN_AS_MODULE.test(js) && !/\b(require\s*\(|module\.exports|exports\.[A-Za-z_$])/.test(js) ? { format: 'module', source: js, shortCircuit: true } : nextLoad(url, context); }
    const src = readFileSync(file, 'utf8');
    return { format: ext === 'tsx' || ext === 'jsx' ? 'module' : tsFormat(ext, src, dirname(file)), source: sourceJs(file, src), shortCircuit: true };
  } });
}
/** A source file as the JavaScript Node will run: itself, or with its types taken out. A file with JSX is refused. */
function sourceJs(file, src = readFileSync(file, 'utf8')) { if (/\.[jt]sx$/.test(file)) throw new Error(JSX_REFUSAL); return /\.[mc]?ts$/.test(file) ? tsToJs(src) : src; }
/** Types are blanked in place where that is all it takes, so every line keeps its number. An enum, a const enum, a namespace
 *  that holds values, a parameter property or `import x = require()` has to be rewritten into JavaScript. Node 22.15 to 25 do
 *  that when asked (mode 'transform'). Node 26 took that mode away and only blanks types, so there such a file cannot be run as
 *  it is written, and the refusal says so in plain words. rdv carries no TypeScript compiler of its own. */
function tsToJs(src) {
  let js; try { js = quietly(() => stripTypeScriptTypes(src, { mode: 'strip' })); } catch (plain) {
    try { js = quietly(() => stripTypeScriptTypes(src, { mode: 'transform' })); } catch (e) {
      if (e?.code === 'ERR_INVALID_ARG_VALUE') throw new Error(`${String(plain.message).replace(/ in strip-only mode$/, '')} by Node ${process.versions.node.split('.')[0]}: from Node 26 on, Node runs TypeScript only by removing its types, and this file has TypeScript that must be rewritten into JavaScript to run (an enum, a namespace that holds values, a parameter property, or import = require). Either lock it on Node 22.15 to 25, which still rewrite it, or lock the JavaScript your build makes from it.`);
      throw plain; } }
  return dropTypeImports(js);
}
/** An import that named only types is dropped, as the person's compiler drops it: left in, Node asks the other file for a value it
 *  never exported ("does not provide an export named Shape"). A name is kept if it appears anywhere else in what is left of the
 *  file outside a whole-line comment, so a name is only ever dropped when nothing can be using it. Lines keep their numbers. */
function dropTypeImports(js) {
  const found = [...js.matchAll(/^([ \t]*)import\s+(?:([A-Za-z_$][\w$]*)\s*,\s*)?\{([^}]*)\}\s*from\s*(['"][^'"\n]+['"])[ \t]*;?/gm)]; if (!found.length) return js;
  let out = js;
  for (const m of found) {
    const rest = (js.slice(0, m.index) + js.slice(m.index + m[0].length)).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const used = (name) => new RegExp(`(?<![\\w$])${name.replace(/\$/g, '\\$')}(?![\\w$])`).test(rest);
    const specs = m[3].split(',').map((x) => x.trim()).filter(Boolean); const kept = specs.filter((x) => used(x.split(/\s+as\s+/).pop().trim()));
    if (kept.length === specs.length) continue;
    const now = kept.length ? `${m[1]}import ${m[2] ? m[2] + ', ' : ''}{ ${kept.join(', ')} } from ${m[4]};` : m[2] ? `${m[1]}import ${m[2]} from ${m[4]};` : '';
    out = out.replace(m[0], () => now + '\n'.repeat(m[0].split('\n').length - 1));
  }
  return out;
}
// A FILE WITH JSX IS NOT READ. rederive is not for layout, and a component is barely testable as it is. What a component decides is a
// function in a plain file, locked there; the component is glue that calls it, and `rdv adapt` writes that glue. (For a day rdv
// borrowed the project's own compiler to reach a function inside such a file; typescript 7 no longer has the call that borrowed.)
const JSX_REFUSAL = 'it has JSX in it, and rederive does not read layout. Move what the function decides into a plain .ts or .js file and lock it there; the component calls it, and rdv adapt <name> --to react writes the hook';
const WRITTEN_AS_MODULE = /^\s*(import\s*[\w{*'"]|export\s)/m;
const packageTypes = new Map();
/** What the nearest package.json says its files are: 'module', 'commonjs', or null when it says nothing or there is none. */
function packageType(dir) { if (packageTypes.has(dir)) return packageTypes.get(dir); let type = null;
  for (let d = dir; ; d = dirname(d)) { const pj = join(d, 'package.json');
    if (existsSync(pj)) { try { const t = JSON.parse(readFileSync(pj, 'utf8')).type; if (t === 'module' || t === 'commonjs') type = t; } catch { /* unreadable: as if it said nothing */ } break; }
    if (dirname(d) === d) break; }
  packageTypes.set(dir, type); return type; }
function tsFormat(ext, src, dir) {
  if (ext !== 'ts') return ext === 'mts' ? 'module' : 'commonjs';
  if (WRITTEN_AS_MODULE.test(src)) return 'module';   // written as a module: a package marked commonjs has it compiled to that, and Node alone would refuse it
  return packageType(dir) ?? 'commonjs';
}

// ---- where things live: <repo>/.rederive/units/<unit>/{sir,oracle,oracles}/ + lock.json
function findRoot(from = process.cwd()) {
  from = real(from);
  for (let d = resolve(from); ; d = dirname(d)) {
    if (existsSync(join(d, '.rederive', 'units'))) return d;
    if (dirname(d) === d) break;
  }
  for (let d = resolve(from); ; d = dirname(d)) {   // no locks yet: the git root
    if (existsSync(join(d, '.git'))) return d;
    if (dirname(d) === d) break;
  }
  // No locks and no git: the nearest package.json, else where we stand. Without this a first `rdv lock src/a.js f` in a project
  // that is not a git repository put .rederive/ inside src/, and `rdv` run from the project then said nothing was locked.
  for (let d = resolve(from); ; d = dirname(d)) {
    if (existsSync(join(d, 'package.json'))) return d;
    if (dirname(d) === d) return resolve(from);
  }
}
const unitsDir = (root) => join(root, '.rederive', 'units');
const unitDir = (root, unit) => join(unitsDir(root), unit);
// THE UNITS OF A PROJECT, LISTED ONCE. Every question about where a word stands lists the units, and finding a word by its name read
// every lock: with 400 held functions that was most of the time of a run. The list and the names are worked out once and kept while
// rdv has written nothing (the word keptThisRun); any write of rdv's own makes the next question list them again.
const UNITS = { kept: null, list: [], names: null };
function unitsKept(root) { if (!keptThisRun(UNITS.kept, root, WRITES)) { UNITS.list = existsSync(unitsDir(root)) ? readdirSync(unitsDir(root)).filter((u) => existsSync(join(unitDir(root, u), 'lock.json'))).sort() : []; UNITS.names = null; UNITS.kept = { root, writes: WRITES }; } return UNITS; }
const listUnits = (root) => [...unitsKept(root).list];
// a lock is read as an exact record (the word exactLock) and written back as one: every field there, none said as none
// ONE READ OF EACH FILE IN A RUN. Working out where a word stands asks many small questions, and each used to open the lock file
// again, its own and those of the words it calls: 38,001 reads of 129 lock files, 2.8 GB parsed, for one `rdv status`. A file is now
// read and parsed once and kept for the run. Whether a kept copy is still the file on disk is the word keptIsCurrent; what the file
// system says of a file is read here, to the nanosecond. A lock rdv writes goes through writeLock, which forgets the kept copy, so a
// file system that keeps coarse times cannot hide a write of the same size. What is handed out is frozen all the way down, so that
// no caller can change what the next one is given.
const KEPT = new Map();   // path -> { seen: FileSeen, text, json }
const deepFreeze = (v) => { if (v !== null && typeof v === 'object' && !Object.isFrozen(v)) { Object.freeze(v); for (const k of Object.keys(v)) deepFreeze(v[k]); } return v; };
const fileSeen = (path) => { const st = statSync(path, { bigint: true }); return { modified: st.mtimeNs.toString(), size: Number(st.size) }; };
function keptFile(path) { const seen = fileSeen(path); const kept = KEPT.get(path) ?? null; if (keptIsCurrent(kept === null ? null : kept.seen, seen)) return kept;
  const fresh = { seen, text: readFileSync(path, 'utf8'), json: undefined }; KEPT.set(path, fresh); return fresh; }
/** A JSON file, read and parsed once in a run. What it answers is frozen: copy it before changing it. */
function readJson(path) { const k = keptFile(path); k.json ??= deepFreeze(JSON.parse(k.text)); return k.json; }
// AN ANSWER WORKED OUT ONCE. Some questions are asked of the same files again and again: is this contract valid (twice for each word,
// and again for each word that calls it), does this word still give its recorded answers (every run, though nothing has changed).
// Within a run an answer is kept with what the file system said of the files it was worked out from, and used again only while the
// word keptIsCurrent says they are what they were: every file, by name, size and the moment it was written. Frozen, as a kept file is.
const ANSWERS = new Map();   // question -> { seen: FileSeen, value }
// what is kept of many files is a fingerprint of what the file system said of each, not the list itself: the list of a whole project,
// kept beside every answer, had grown to 300 MB on disk for 400 words
const seenOf = (paths) => { const parts = []; for (const p of paths) { try { const st = statSync(p, { bigint: true }); if (!st.isDirectory()) parts.push(`${p}:${st.mtimeNs}:${st.size}`); } catch { parts.push(`${p}:gone`); } } return { modified: sha(parts.join('|')), size: parts.length }; };
const filesUnder = (d, depth = 0) => { let names = []; try { names = readdirSync(d).sort(); } catch { return []; } return names.flatMap((n) => { const p = join(d, n); let dir = false; try { dir = statSync(p).isDirectory(); } catch { return []; } return dir ? (depth < 2 ? filesUnder(p, depth + 1) : []) : [p]; }); };
function keptAnswer(question, seen, work) { const kept = ANSWERS.get(question) ?? null; if (keptIsCurrent(kept === null ? null : kept.seen, seen)) return kept.value;
  const value = deepFreeze(work()); ANSWERS.set(question, { seen, value }); return value; }
// BETWEEN RUNS, IN DEVELOPMENT. The same answers are also kept on disk (.rederive/cache/answers.json, never committed), so that a run
// which follows one where nothing changed works nothing out again. Whether a saved answer may be used is the word savedAnswerStands:
// never on a rescan, never when another rdv worked it out, never when it found something wrong, and only while the files look the
// same. Looking the same is the file system's word (size, and the moment written): a file put back with both unchanged is not seen.
// That is what a rescan is for (rdv --rescan, RDV_RESCAN=1, and always where CI is set): it works everything out from the files
// themselves, and is what a nightly run and the commit gate use. Kept only by a built rdv, which can say which rdv it is.
const rescanAsked = () => argv.includes('--rescan') || process.env.RDV_RESCAN === '1' || Boolean(process.env.CI);
const TOOL = (() => { try { const st = statSync(process.argv[1], { bigint: true }); return `rdv ${st.size}:${st.mtimeNs} node ${process.version} ${process.platform}`; } catch { return null; } })();
const keepsBetweenRuns = () => TOOL !== null && (/\.cjs$/.test(process.argv[1] ?? '') || process.env.RDV_KEEP === '1') && process.env.RDV_KEEP !== '0';
const SAVED = { root: null, answers: {}, dirty: false };
function savedAnswers(root) { if (SAVED.root === root) return SAVED.answers; SAVED.root = root; SAVED.dirty = false; const file = join(root, '.rederive', 'cache', 'answers.json');
  try { SAVED.answers = JSON.parse(readFileSync(file, 'utf8')); } catch { SAVED.answers = {}; }
  process.once('exit', () => { if (!SAVED.dirty) return; try { mkdirSync(dirname(file), { recursive: true }); writeFileSync(join(dirname(file), '.gitignore'), '*\n'); writeFileSync(file, JSON.stringify(SAVED.answers)); } catch { /* an answer that cannot be kept is worked out again next time */ } });
  return SAVED.answers; }
const savedOf = (root, question) => { const was = savedAnswers(root)[question]; return savedAnswerOk(was) ? was : null; };
const saveAnswer = (root, question, seen, clean, value) => { savedAnswers(root)[question] = { seen, tool: TOOL, clean, value }; SAVED.dirty = true; };
/** An answer from an earlier run when it may stand, else worked out now and saved. `clean` says whether an answer found nothing wrong. */
function savedOrWorked(root, question, seen, clean, work) { if (!keepsBetweenRuns()) return work(); const was = savedOf(root, question);
  if (savedAnswerStands(was === null ? null : { seen: was.seen, tool: was.tool, clean: was.clean }, seen, TOOL, rescanAsked())) return was.value;
  const value = work(); saveAnswer(root, question, seen, clean(value), value); return value; }
/** validate, of a unit's folder as it stands. It reads that folder and the contract of every other unit (a shared table), and nothing else on disk. */
// every unit's contract is looked at for each unit that is validated: what the file system says of them all is asked once, and again only after rdv has written
const CONTRACTS_SEEN = { kept: null, seen: null };
function contractsSeen(root) { if (!keptThisRun(CONTRACTS_SEEN.kept, root, WRITES)) { CONTRACTS_SEEN.seen = seenOf(listUnits(root).map((u) => join(unitDir(root, u), 'sir', `${u}.sir`))); CONTRACTS_SEEN.kept = { root, writes: WRITES }; } return CONTRACTS_SEEN.seen; }
const validateSeen = (root, dir) => { const mine = seenOf(filesUnder(dir)), all = contractsSeen(root); return { modified: `${mine.modified}|${all.modified}`, size: mine.size + all.size }; };
const advisoryEnv = () => (process.env.JEV_API_KEY || process.env.TYPESAFE_API_KEY || process.env.JEV_ENV_FILE ? 'keyed' : 'plain');
function validateKept(root, dir, opts) { const question = `validate ${dir} ${JSON.stringify(opts)} ${advisoryEnv()}`; const seen = validateSeen(root, dir);
  return keptAnswer(question, seen, () => savedOrWorked(root, question, seen, (v) => v.ok === true, () => JSON.parse(JSON.stringify(validate(dir, opts))))); }
/** wordCode, worked out once in a run for a source text and a name: it reads nothing but what it is handed, so the whole of what it is handed is the question. */
const CODE = new Map(); function wordCodeKept(text, name, ts) { const k = `${ts ? 't' : 'j'} ${name}`; let byText = CODE.get(k); if (!byText) CODE.set(k, byText = new Map()); if (!byText.has(text)) byText.set(text, wordCode(text, name, ts)); return byText.get(text); }
const lockPath = (root, unit) => join(unitDir(root, unit), 'lock.json');
const readLock = (root, unit) => exactLock(readJson(lockPath(root, unit)));
/** The one place a lock is written: the file, and the kept copy of it forgotten. */
function writeLock(root, unit, lock) { const path = lockPath(root, unit); writeFileSync(path, lockJson(lock)); KEPT.delete(path); }
const lockJson = (lock) => JSON.stringify(exactLock(lock), null, 1) + '\n';
const gitHead = (root) => { const r = spawnSync('git', ['-C', root, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }); return r.status === 0 ? r.stdout.trim() : null; };

// ---- the date seam. A lock records plain values, and real code passes dates around as objects (a JS Date, a dayjs or moment
// value). Rather than make the person wrap their function, the lock converts at the boundary, both ways, the same way at
// record time and at check time: a date object becomes a one-key marker holding its instant as ISO-8601 text, and a marker in
// an input becomes the real object again. The adapter knows nothing about the function (SIR §16: a seam only navigates and
// constructs). An instant is all that crosses: a dayjs value's locale or a moment's zone setting is not recorded.
const seamsUsed = new Set();
const isDateObj = (v) => Object.prototype.toString.call(v) === '[object Date]';
const isPlainObj = (v) => v !== null && typeof v === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(v));
const instant = (d) => (Number.isNaN(d.getTime()) ? 'invalid' : d.toISOString());
const DATE_KINDS = {   // marker key -> how to recognise one, and how to make one from the person's own copy of the library
  $date: { is: isDateObj, of: (v) => v, make: (d) => d },
  $dayjs: { is: (v) => v.$isDayjsObject === true || (isDateObj(v.$d) && typeof v.isValid === 'function' && typeof v.format === 'function'), of: (v) => v.toDate(), lib: 'dayjs', make: (d, lib) => lib(d) },
  $moment: { is: (v) => v._isAMomentObject === true, of: (v) => v.toDate(), lib: 'moment', make: (d, lib) => lib(d) },
};
function toPlain(v, depth = 0) {
  if (v === null || typeof v !== 'object' || depth > 200) return v;
  for (const [key, k] of Object.entries(DATE_KINDS)) if (k.is(v)) { seamsUsed.add(key.slice(1)); return { [key]: instant(k.of(v)) }; }
  if (Array.isArray(v)) return v.map((x) => toPlain(x, depth + 1));
  if (isPlainObj(v)) { const o = {}; for (const k of Object.keys(v)) Object.defineProperty(o, k, { value: toPlain(v[k], depth + 1), enumerable: true, writable: true, configurable: true }); return o; }
  return v;   // anything else is left as it is, so the lock can refuse it by name
}
function fromPlain(v, libs, depth = 0) {
  if (v === null || typeof v !== 'object' || depth > 200) return v;
  if (Array.isArray(v)) return v.map((x) => fromPlain(x, libs, depth + 1));
  if (!isPlainObj(v)) return v;
  const keys = Object.keys(v);
  if (keys.length === 1 && DATE_KINDS[keys[0]] && typeof v[keys[0]] === 'string') { const k = DATE_KINDS[keys[0]]; seamsUsed.add(keys[0].slice(1));
    const d = new Date(v[keys[0]] === 'invalid' ? NaN : v[keys[0]]); return k.make(d, k.lib ? libs(k.lib) : null); }
  const o = {}; for (const k of keys) Object.defineProperty(o, k, { value: fromPlain(v[k], libs, depth + 1), enumerable: true, writable: true, configurable: true }); return o;
}
// the library is the person's own copy, found from their source file, so the function receives the same kind of object it
// receives in the app
function seamed(fn, file) {
  const req = createRequire(pathToFileURL(file)); const cache = new Map();
  const libs = (name) => { if (!cache.has(name)) { let m; try { m = req(name); } catch { throw new Error(`an input uses a ${name} date, but ${name} is not installed where ${file} can load it`); } cache.set(name, m.default ?? m); } return cache.get(name); };
  const writeBack = (plain, real) => {   // the function worked on revived copies; what it did to them must show on the plain originals
    const now = toPlain(real);
    // a list is written back slot by slot: push() would turn a hole into a real undefined, and the function would then be seen
    // to have changed an argument it never touched (rederive's own escape_markers and wire_line were recorded as mutating)
    if (Array.isArray(plain) && Array.isArray(now)) { plain.length = now.length; for (let i = 0; i < now.length; i++) { if (i in now) plain[i] = now[i]; else delete plain[i]; } }
    else if (isPlainObj(plain) && isPlainObj(now)) { for (const k of Object.keys(plain)) delete plain[k]; for (const k of Object.keys(now)) Object.defineProperty(plain, k, { value: now[k], enumerable: true, writable: true, configurable: true }); }
  };
  return (...args) => { const real = args.map((a) => fromPlain(a, libs)); const back = () => args.forEach((a, i) => writeBack(a, real[i])); let later = false;
    try { const r = fn(...real); if (r && typeof r.then === 'function') { later = true; return r.then((v) => { back(); return toPlain(v); }, (e) => { back(); throw e; }); } return toPlain(r); } finally { if (!later) back(); } };
}

// ---- the real function, from the person's live source (never a copy)
/** A METHOD IS A FUNCTION OF THE OBJECT'S FIELDS. "Cart.total" names the method total of the exported class Cart. A static method is
 *  called as it is. Any other is called on an object of that class holding the fields given as the first input, and what the
 *  call leaves in those fields is written back to that input, so a method that changes its object is recorded as changing it. The
 *  class is how the functions are put together; that part is glue. */
function methodFn(mod, symbol) {
  const [cls, name, more] = symbol.split('.'); if (!name || more !== undefined) return undefined;
  const C = typeof mod[cls] === 'function' ? mod[cls] : typeof mod.default === 'function' && mod.default.name === cls ? mod.default : null; if (!C) return undefined;
  if (typeof C[name] === 'function') return C[name].bind(C);
  if (typeof C.prototype?.[name] !== 'function') return undefined;
  return (self, ...args) => {
    if (self === null || typeof self !== 'object' || Array.isArray(self)) throw new TypeError(`the first input of ${symbol} is the object's fields, as a plain object`);
    const o = Object.assign(Object.create(C.prototype), self); const back = () => { for (const k of Object.keys(self)) delete self[k]; Object.assign(self, o); }; let later = false;
    try { const r = o[name](...args); if (r && typeof r.then === 'function') { later = true; return r.then((v) => { back(); return v; }, (e) => { back(); throw e; }); } return r; } finally { if (!later) back(); }
  };
}
const exportedFn = (mod, symbol) => { if (symbol === 'default') return mod.default; if (typeof mod[symbol] === 'function') return mod[symbol]; if (symbol.includes('.')) return methodFn(mod, symbol); const d = mod.default;
  if (typeof d === 'function' && d.name === symbol) return d;   // export default function twice / module.exports = function twice
  return d && typeof d === 'object' && typeof d[symbol] === 'function' ? d[symbol].bind(d) : mod[symbol]; };
/** While f runs, ending the program is an error like any other: a function (or a file, when loaded) that calls process.exit would
 *  otherwise end rdv itself, with nothing said and nothing recorded. */
const exitRefused = (when) => (code) => { throw new Error(`it ends the program ${when} (process.exit(${code ?? ''}))`); };
function noExit(f, when) { const real = process.exit; process.exit = exitRefused(when); try { return f(); } finally { process.exit = real; } }
async function noExitWhile(f, when) { const real = process.exit; process.exit = exitRefused(when); try { return await f(); } finally { process.exit = real; } }
/** The person's function as rdv calls it: nothing it prints is shown, and it cannot end rdv. */
const called = (fn) => (...a) => hushed(() => noExit(() => fn(...a), 'when it is called'));
/** While f runs, what it prints goes nowhere: a function that logs would bury the receipt, and in a session fill the agent's reply.
 *  RDV_LOUD=1 lets it through. */
function hushed(f) { if (process.env.RDV_LOUD) return f(); const out = process.stdout.write, err = process.stderr.write; process.stdout.write = () => true; process.stderr.write = () => true;
  try { return f(); } finally { process.stdout.write = out; process.stderr.write = err; } }
async function loadFn(root, lock, sigText = null, first = false) {
  const file = join(root, lock.source);
  if (!existsSync(file)) throw new Error(`${lock.source} is gone`);
  // a word whose home is Go or Dart is run by a small program written or built beside the project (cli/lang/go-held.mjs, dart-held.mjs)
  if (isGo(lock.source) || isDart(lock.source)) { let sig = sigText; if (!sig) { try { sig = readJson(join(unitDir(root, lock.unit), 'oracles', `${lock.unit}.json`)).sig; } catch { throw new Error(`${lock.export} is a ${isGo(lock.source) ? 'Go' : 'Dart'} function and has no recorded signature to call it by`); } } return isGo(lock.source) ? goFunction(root, lock, sig) : dartFunction(root, lock, sig); }
  let mod;
  const out = await outsideFor(root, lock);
  try { mod = await noExitWhile(() => import(`${pathToFileURL(file).href}?v=${Date.now()}${out ? `&rdvout=${out.tag}` : ''}`), 'when it is loaded'); }
  catch (e) { throw new Error(`${lock.source} ${first ? 'does not load' : 'no longer loads'}: ${String(e?.message ?? e).split('\n')[0]}`); }
  const symbol = lock.symbol ?? lock.export;
  const fn = exportedFn(mod, symbol);
  if (typeof fn !== 'function' && first) { const has = Object.keys(mod).filter((k) => k !== 'default' && typeof mod[k] === 'function');
    throw new Error(`${lock.source} does not export a function named ${symbol}. ${has.length ? `It exports: ${has.join(', ')}` : 'It exports no functions'}${typeof mod.default === 'function' ? ' (and a default export, locked under the name default)' : ''}.${symbol.includes('.') ? ' A method is named Class.method, and its class has to be exported.' : ' A function has to be exported to be locked; a method of an exported class is named Class.method.'}`); }
  if (typeof fn !== 'function') throw new Error(`${lock.source} no longer exports a function named ${symbol}`);
  return seamed(out ? withOutside(fn, out.globals, out.engine) : fn, file);
}

// ---- capture: run the real function over the inputs and record what it does. Expected values are never typed by anyone.
// A lock has two names when the word and the function in the code are called differently: export is the word, symbol the function.
// A word RECORDED FROM A REFERENCE (rdv lock … --name) has both a symbol and a reference until it is built somewhere of its own;
// a word that names code already written here (rdv lock … --as) has a symbol and no reference, and is held like any other.
const recordedOnly = (lock) => lock.symbol !== null && lock.reference !== null;
const argTypeAt = (sig, j) => { const fixed = sig.args.filter((a) => !a.rest); return j < fixed.length ? fixed[j].type : sig.args.find((a) => a.rest)?.type ?? null; };
// ---- where an answer comes from. Every recorded answer carries a footnote, like a reference in a paper, and the footnotes
// are not equal. Three kinds are evidence from OUTSIDE the model: real answers someone supplies (an almanac page, last year's
// invoices), an existing implementation that was run, and a construction from the definition itself. The rest say only what
// someone decided or what code happens to do. A word judged only on the weak kinds is never called verified.
const inputsPath_ = (root, unit) => join(unitDir(root, unit), 'oracle', 'inputs.json');
function readBatches(root, unit) {
  const raw = JSON.parse(readFileSync(inputsPath_(root, unit), 'utf8')); if (raw && !Array.isArray(raw) && Array.isArray(raw.batches)) return raw.batches;
  const lock = readLock(root, unit);   // written before sources existed: one batch, of the kind the lock implies
  // (a word recorded from a reference keeps `reference` after it is built; inputs added after the build were counted, and are the code's own)
  const late = lock.verified?.addedSince ?? 0; const first = late ? raw.slice(0, raw.length - late) : raw; const strong = Boolean(lock.reference);
  return [{ id: 1, class: strong ? 'reference' : 'self', cite: strong ? lock.reference : `${lock.source} as it stood`, at: lock.lockedAt, inputs: first },
    ...(late ? [{ id: 2, class: 'self', cite: `${lock.source} as it stood`, at: lock.verified.at, afterBuild: true, inputs: raw.slice(raw.length - late) }] : [])];
}
const writeBatches = (root, unit, batches) => writeFileSync(inputsPath_(root, unit), JSON.stringify({ batches }) + '\n');
// the strongest source first, so an input given twice keeps its strongest footnote
function flatten(batches) {
  const inputs = [], tags = [], anchors = [], origin = [];
  for (const b of [...batches].sort((x, y) => sourceClass(y.class).rank - sourceClass(x.class).rank)) b.inputs.forEach((x, k) => { inputs.push(x); tags.push(b.id); anchors.push(b.anchors ? b.anchors[k] : undefined); origin.push({ id: b.id, k }); });
  return { inputs, tags, anchors, origin };
}
const sourceMeta = (batches) => batches.map(({ id, class: c, cite, at, afterBuild }) => ({ id, class: c, cite, at, ...(afterBuild ? { afterBuild: true } : {}) }));
function allCases(root, unit) {
  const dir = unitDir(root, unit); const o = readJson(join(dir, 'oracles', `${unit}.json`)); let x = { frozen: [], heldout: [] }; try { x = readJson(join(dir, 'oracles', `${unit}.js.json`)); } catch { /* none */ }
  return { visible: [...o.frozen, ...x.frozen], heldBack: [...o.heldout, ...x.heldout] };
}
// how many of its answers are outside evidence that no builder saw: held back at build time, or added after the build
// It is counted from what the lock says of its sources and build and from the unit's two files of recorded answers, and from nothing
// else: so the count is kept between runs for those facts while the two files look the same (never on a rescan), and a plain rdv
// does not read every word's recorded answers only to count them.
function outsideEvidence(root, lock) {
  try { const dir = unitDir(root, lock.unit); return savedOrWorked(root, `outside answers ${lock.unit} ${sha(JSON.stringify([lock.sources ?? null, lock.reference ?? null, lock.verified ?? null]))}`, seenOf([join(dir, 'oracles', `${lock.unit}.json`), join(dir, 'oracles', `${lock.unit}.js.json`)]), () => true, () => outsideEvidenceNow(root, lock)); } catch { return 0; } }
function outsideEvidenceNow(root, lock) {
  try { const src = new Map((lock.sources ?? []).map((m) => [m.id, m])); const { visible, heldBack } = allCases(root, lock.unit);
    // recorded before sources existed: a word built against a named reference was judged on that reference's held-back answers
    if (!lock.sources && ![...visible, ...heldBack].some((c) => c.fn !== undefined)) return lock.reference && lock.verified ? lock.verified.heldBack : 0;
    const strong = (c) => sourceClass(src.get(c.fn)?.class ?? '')?.outside; return heldBack.filter(strong).length + visible.filter((c) => strong(c) && src.get(c.fn)?.afterBuild).length; } catch { return 0; }
}
const written = (x) => { try { return JSON.stringify(encodeLegacy(x)); } catch { return null; } };
/** AN ERROR'S CODE IS PART OF WHAT A FUNCTION DOES; ITS WORDING IS NOT. The code is what the caller branches on: code, or else
 *  status, or else statusCode, when it is a text or a number. null when the error carries none. */
const codeOf = (e) => { if (e === null || typeof e !== 'object') return null; for (const k of ['code', 'status', 'statusCode']) { const c = e[k]; if (typeof c === 'string' || (typeof c === 'number' && Number.isFinite(c))) return c; } return null; };
const sayCode = (c) => (c === null ? 'an error with no code' : `an error with code ${JSON.stringify(c)}`);
/** A run whose answer is a promise, waited for: what it settles to is the answer, and a rejection is a throw. The clock is frozen
 *  again at once (nothing of the function has run in between) and stays so until it settles. A run that answered plainly is itself. */
async function settled(out, clock = CLOCK) {
  if (!out.async) return out; const p = out.promise; delete out.async; delete out.promise; out.wasAsync = true;
  await whileFrozen(clock, async () => { try { out.value = await p; } catch (e) { out.threw = String(e?.message ?? e); const code = codeOf(e); if (code !== null) out.code = code; } });
  out.changed = out.live.map((x, j) => written(x) !== out.before[j]); return out;
}
// ---- what the judge's form of an answer does not hold is kept beside it: that the function is async, and the code of each error
const observedPath = (root, unit) => join(unitDir(root, unit), 'oracle', 'observed.json');
function observedOf(root, unit) { try { const o = JSON.parse(readFileSync(observedPath(root, unit), 'utf8')); return { async: o.async === true, throws: Array.isArray(o.throws) ? o.throws : [], outside: Array.isArray(o.outside) ? o.outside : [], sql: o.sql ?? null, api: o.api ?? null }; } catch { return { async: false, throws: [], outside: [], sql: null, api: null }; } }
function writeObserved(root, unit, cap) { if (cap.throws === undefined) return; const p = observedPath(root, unit);
  const was = observedOf(root, unit); const outside = OUTSIDE_NEW.get(unit) ?? was.outside; const extra = OUTSIDE_EXTRA.get(unit) ?? was;
  if (!cap.async && !cap.throws.length && !outside.length) { rmSync(p, { force: true }); return; } writeFileSync(p, JSON.stringify({ async: cap.async, throws: cap.throws, ...(outside.length ? { outside } : {}), ...(extra.sql ? { sql: extra.sql } : {}), ...(extra.api ? { api: extra.api } : {}) }) + '\n'); }
/** The driver for a function whose answers are promises: nativeCaller, with each call waited for. */
const awaitingCaller = (fn, clock) => async (argsList, { state } = {}) => { const outs = [];
  const own = (v) => (v !== null && typeof v === 'object' && !Array.isArray(v) && Object.hasOwn(v, '__narrowed') ? { __t: 'obj', v } : v);
  for (const a of argsList) { const r = await settled(runOnce(fn, a, clock), clock);
    if ('threw' in r) { outs.push({ __threw: r.threw }); continue; }
    try { outs.push(state ? { result: escapeMarkers(r.value), post: escapeMarkers(r.live[state.index]) } : own(escapeMarkers(r.value))); } catch (e) { outs.push({ __narrowed: `result: ${e?.message ?? e}` }); } }
  return outs; };
function runOnce(fn, args, clock = CLOCK) {
  const live = decodeLegacy(encodeLegacy(args));   // a fresh copy per call: a mutating function never corrupts the next case
  const before = live.map(written);
  return withClock(clock, () => {
    let out;
    try { const r = called(fn)(...live); if (r && typeof r.then === 'function') { r.then(() => {}, () => {}); out = { async: true, promise: r }; } else out = { value: r }; }
    catch (e) { out = { threw: String(e?.message ?? e) }; const code = codeOf(e); if (code !== null) out.code = code; if (e?.harness === true) out.notHanded = true; if (e?.refuse === true) out.stops = true; }   // a harness that could not hand the input over, or could not be built, is not the function throwing
    out.live = live; out.before = before; out.changed = live.map((x, j) => written(x) !== before[j]);   // what the call did to its own arguments
    return out;
  });
}
const sameAnswer = (x, y) => { try { const k = (o) => JSON.stringify('threw' in o ? { threw: true, code: o.code ?? null } : { v: encodeLegacy(o.value), after: encodeLegacy(o.live) }); return k(x) === k(y); } catch { return true; } };
// the answer alone, whatever became of the arguments: for asking whether the same call, handed over in another order of keys, answers alike
const sameValue = (x, y) => { try { const k = (o) => JSON.stringify('threw' in o ? { threw: true } : { v: encodeLegacy(o.value) }); return k(x) === k(y); } catch { return true; } };
// two builds agree when the judge would call their answers the same: a map is its entries, whatever order its keys were written in
// (an attack on rederive's own lintLeak reported 122 splits that were one answer with the fields of each hit in another order)
const sameJudged = (x, y) => { try { const k = (o) => ('threw' in o ? '{"threw":true}' : sortedJson({ v: encodeLegacy(o.value), after: encodeLegacy(o.live) })); return k(x) === k(y); } catch { return true; } };
const oddKind = (v, depth = 0) => { if (v === null || typeof v !== 'object' || depth > 50) return typeof v === 'function' ? 'function' : null; if (v instanceof Map || v instanceof Set) { for (const x of v instanceof Map ? [...v.keys(), ...v.values()] : v) { const k = oddKind(x, depth + 1); if (k) return k; } return null; }
  if (!Array.isArray(v) && !isPlainObj(v) && !(v instanceof Uint8Array)) return v.constructor?.name || 'class'; for (const x of Array.isArray(v) ? v : Object.values(v)) { const k = oddKind(x, depth + 1); if (k) return k; } return null; };
const refusal = (msg) => Object.assign(new Error(msg), { refuse: true });
const sortedJson = (v) => JSON.stringify(v, (_, x) => (x !== null && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));
// A whole number too wide for JavaScript to hold exactly comes back from the neutral form as a big integer. It is the same
// argument, not a reserved shape: a word whose home is Dart or Go takes 64-bit integers, and its widest inputs are worth holding.
const wideInts = (x) => (typeof x === 'number' ? (Number.isInteger(x) && !Number.isSafeInteger(x) ? BigInt(x) : x) : Array.isArray(x) ? x.map(wideInts) : x && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, wideInts(v)])) : x);
// A FUNCTION WITH FEW POSSIBLE INPUTS. A function of a yes/no and an enum of three can be given six things and no more. Five recorded
// answers are asked of a lock so that a change is noticed; where every input there is has been recorded, nothing can change unnoticed,
// however few they are. Which values a type has is the word typeValues, and their combinations the word cartesian.
const DOMAIN_CAP = 64;
/** { all, missing } when everything a signature can be given is few enough to list: how many inputs there are, and which of them the
 *  recorded cases do not hold. null when the inputs cannot be listed. */
function domainOf(sig, cases) {
  const each = sig.args.map((a) => (a.rest ? null : typeValues(a.type, DOMAIN_CAP))); const whole = each.includes(null) ? null : cartesian(each, DOMAIN_CAP); if (whole === null) return null;
  const have = new Set(cases.map((c) => canonicalString(c.args)));
  return { all: whole.length, missing: whole.filter((row) => !have.has(canonicalString(row.map((v, i) => encode(v, sig.args[i].type))))) };
}
async function capture(fn, sig, inputs, tags = null, anchors = null) {
  let isAsync = false; const thrown = [];
  const shared = [], ext = [], aside = [], runs = [], anchorMisses = []; const seen = new Set(); const outsideWhy = new Map(); let clockSensitive = false; seamsUsed.clear();
  // WHAT IS DONE WITH EACH INPUT is the word captureInputNext, asked again after each run with what that run showed: set the input aside,
  // refuse the function, run it (once, again on a second clock, again with the clock frozen: different on a different clock is fine if it
  // is stable once the clock is frozen), or record it. The runs and the catch stay here; what they found goes to the word as facts.
  const nFixed = sig.args.filter((a) => !a.rest).length, hasRest = sig.args.some((a) => a.rest);
  for (const [i, raw] of inputs.entries()) {
    const name = `v${i}`; let args = null, unreadable = null, a = null;
    try { args = decodeLegacy(raw); } catch (e) { unreadable = String(e.message); }
    const known = { unreadable, count: argCountRefusal(hasRest, nFixed, sig.args.length, (args ?? []).length), ran: false, threw: null, stops: false, notHanded: false, async: false, same: null, frozen: null };   // the word argCountRefusal
    const RUN = { runFirst: async () => { a = await settled(runOnce(fn, args, CLOCK), CLOCK); if (a.wasAsync) isAsync = true; Object.assign(known, { ran: true, threw: a.threw ?? null, stops: a.stops === true, notHanded: a.notHanded === true, async: a.async === true }); },
      runSecond: async () => { known.same = sameAnswer(a, await settled(runOnce(fn, args, CLOCK_2), CLOCK_2)); }, runFrozen: async () => { known.frozen = sameAnswer(a, await settled(runOnce(fn, args, CLOCK), CLOCK)); } };
    let next = captureInputNext(known); while (RUN[next.step]) { await RUN[next.step](); next = captureInputNext(known); }
    const DONE = { aside: () => { aside.push({ name, why: next.why }); }, refuse: () => { throw refusal(next.why); }, record: () => { if (next.clock) clockSensitive = true; runs.push({ name, args, a, i }); } };
    DONE[next.step]();
  }
  // Does it change one of its arguments in place? Then the return value alone says little (often nothing at all), and the
  // lock records both the return value and what that argument looks like afterwards (SIR §11, KIND STATE: {result, post}).
  const changed = new Set(); for (const r of runs) if (!('threw' in r.a)) r.a.changed.forEach((c, j) => { if (c) changed.add(Math.min(j, sig.args.length - 1)); });
  { const many = stateArgRefusal([...changed].map((j) => sig.args[j].name)); if (many !== null) throw refusal(many); }   // the word stateArgRefusal
  const stateIdx = changed.size ? [...changed][0] : -1; const sigS = stateIdx >= 0 ? { ...sig, state: { index: stateIdx } } : sig;
  const obsType = stateIdx >= 0 ? { k: 'record', fields: [['result', sig.result], ['post', argTypeAt(sig, stateIdx)]] } : sig.result;
  const observed = (a) => (stateIdx >= 0 ? { result: escapeMarkers(a.value), post: escapeMarkers(a.live[stateIdx]) } : escapeMarkers(a.value));
  for (const { name, args, a, i } of runs) {
    const fnote = tags ? { fn: tags[i] } : {};
    if (anchors && anchors[i] !== undefined) {   // a real answer: the code must give it, or the code (or the reference) is wrong
      const want = anchors[i]; const threw = 'threw' in a; let ok;
      if (want.throws) ok = threw; else if (threw) ok = false;
      else { try { ok = canonicalString(encode(escapeMarkers(decodeLegacy(want.expected)), sig.result)) === canonicalString(encode(escapeMarkers(a.value), sig.result)); } catch { ok = JSON.stringify(encodeLegacy(decodeLegacy(want.expected))) === JSON.stringify(encodeLegacy(a.value)); } }
      if (!ok) { anchorMisses.push({ args: args.map((x) => written(x) ?? String(x)), real: want.throws ? 'an error' : JSON.stringify(want.expected), got: threw ? `an error (${brief(a.threw, 60)})` : written(a.value) ?? String(a.value) }); continue; }
    }
    // WHICH FORM HOLDS THE CALL is the word captureFormNext, given what each try below found.
    let neutral = null; const form = { encoded: false, encodeError: null, canon: false, canonError: null, argsBack: false, stateful: stateIdx >= 0, orderSame: null };
    try { neutral = { name, ...fnote, args: args.map((x, j) => encode(x, argTypeAt(sig, j))), expected: 'threw' in a ? { t: 'throw', msg: a.threw } : encode(observed(a), obsType) }; form.encoded = true; } catch (e) { form.encodeError = e.message ?? null; }
    // the language-neutral form must hand back THE SAME ARGUMENTS the function was run on. An argument that is itself a reserved
    // shape (a v0.4 tag map, a throw marker) is read by the encoder as the value it stands for, so the recorded call would be a
    // different call from the one whose answer was recorded (found re-recording rederive's own encode_value: three independent
    // builds "missed" answers that had been recorded for other arguments). Such a call is held in the JavaScript form, exactly.
    try { canonicalString(neutral.args); canonicalString(neutral.expected); form.canon = true; } catch (e) { form.canonError = e.message ?? null; }   // a list with a hole encodes to a tree with a hole: not a language-neutral value
    try { form.argsBack = sortedJson(encodeLegacy(wideInts(neutral.args.map((x) => decodeTagged(x))))) === sortedJson(encodeLegacy(wideInts(args))); } catch { /* not the same */ }
    // THE RECORDED CALL MUST GIVE THE RECORDED ANSWER. The language-neutral form keeps a map's entries but not the order its keys
    // arrived in, and a function may answer by that order (legacyGrade does: {b, a} expected against {a, b} got is a miss). Where the
    // neutral form reorders an argument, the function is run again on what the form hands back; a different answer means the form
    // cannot hold this call, and it is held in the JavaScript form, which keeps the order. (Found when four attack inputs recorded
    // for legacyGrade read back as changed on the next check.)
    const AGAIN = { runReordered: async () => { let back = null; try { back = neutral.args.map((x) => decodeTagged(x)); } catch { /* checked above */ }
      form.orderSame = !(back && JSON.stringify(encodeLegacy(back)) !== JSON.stringify(encodeLegacy(args)) && !sameValue(a, await settled(runOnce(fn, back, CLOCK), CLOCK))); } };
    let held = captureFormNext(form); while (AGAIN[held.step]) { await AGAIN[held.step](); held = captureFormNext(form); }
    const why = held.why; if (held.step === 'js') neutral = null;
    const key = neutral ? canonicalString(neutral.args) : 'x:' + JSON.stringify(encodeLegacy(args));
    if (seen.has(key)) continue; seen.add(key);   // the same input twice is one test
    if ('threw' in a) thrown.push({ name, args: encodeLegacy(args), code: a.code ?? null });
    if (neutral) { shared.push(neutral); continue; }
    // outside the language-neutral types (undefined inside an object, a Map, a bigint…): the js envelope extension holds it
    const c = { name, ...fnote, args: encodeLegacy(args), expected: 'threw' in a ? { __throw: a.threw } : stateIdx >= 0 ? { __record: { result: encodeLegacy(a.value), post: encodeLegacy(a.live[stateIdx]) } } : encodeLegacy(a.value) };
    // the REAL answer must be recordable exactly as the grader will read it. Writing it down first and checking the written
    // form is not enough: a Date (or any class instance) writes down as an empty object, so the lock would record `{}` and
    // then fail against the real value on the very next check. (Found by a Sonnet session on a function returning Dates.)
    try { if (!('threw' in a)) encodeJsNative(observed(a), obsType); extensionCases({ frozen: [c], heldout: [] }, sigS); ext.push(c); outsideWhy.set(why, (outsideWhy.get(why) ?? 0) + 1); }
    catch (e) { const kind = ('threw' in a ? null : oddKind(observed(a))) ?? String(e?.message ?? '').match(/\[object (\w+)\]/)?.[1];
      aside.push({ name, why: asideWhy(kind ?? null, e?.message == null ? null : String(e.message), why ?? null) }); }   // the word asideWhy
  }
  // A lock whose every recorded answer is the same cannot notice anything. Refuse it rather than show a lock that protects nothing.
  const answers = new Set([...shared.map((c) => canonicalString(c.expected)), ...ext.map((c) => (c.expected && c.expected.__throw !== undefined ? '{"t":"throw"}' : 'x:' + JSON.stringify(c.expected)))]);
  if (shared.length + ext.length >= 5) { const first = runs[0].a; const failed = 'threw' in first;   // the word oneAnswerRefusal
    const one = oneAnswerRefusal(shared.length + ext.length, answers.size, failed ? brief(first.threw, 100) : null, failed ? '' : brief(written(first.value) ?? 'nothing', 60)); if (one !== null) throw refusal(one); }
  const kept = new Set([...shared, ...ext].map((c) => c.name));
  return { async: isAsync, throws: thrown.filter((t) => kept.has(t.name)), shared, ext, aside, anchorMisses, clockSensitive, outside: [...outsideWhy].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([why, n]) => ({ why, n })), seams: [...seamsUsed].sort(), state: stateIdx >= 0 ? { index: stateIdx, arg: sig.args[stateIdx].name } : null };
}
// one case in three is held back, chosen by the input's own hash (stable across re-captures, nobody picks)
const split = (cases, keyOf) => { const frozen = [], heldout = []; for (const c of cases) (heldBackByDigest(sha(keyOf(c))) ? heldout : frozen).push(c); return { frozen, heldout }; };

function rewriteContract(root, unit, lock, authored = null) {
  const dir = unitDir(root, unit); const oracle = readJson(join(dir, 'oracles', `${unit}.json`));
  const about = explain(readFileSync(join(dir, 'sir', `${unit}.sir`), 'utf8')).sections.find((x) => x.id === 'what')?.items[0]?.text;
  const cap = { shared: [...oracle.frozen, ...oracle.heldout], ext: (() => { try { const x = readJson(join(dir, 'oracles', `${unit}.js.json`)); return [...x.frozen, ...x.heldout]; } catch { return []; } })() };
  return writeUnit(root, unit, { lock, sigText: oracle.sig, about, cap, authored });   // the same cases split the same way: the answers and their fingerprint do not move
}
const answerLimit = () => (Number(process.env.RDV_MAX_ANSWER_BYTES) > 0 ? Number(process.env.RDV_MAX_ANSWER_BYTES) : 1_000_000);
const answerBytes = (c) => JSON.stringify(c.expected ?? null).length;
const sizeText = (n) => (n >= 100_000 ? `${(n / 1e6).toFixed(1)} MB` : `${n} bytes`);
function writeUnit(root, unit, { lock, sigText, about, cap, authored = null }) {
  lock = exactLock(lock);   // whatever built it, the lock written and read below is the exact record
  const dir = unitDir(root, unit); for (const d of ['sir', 'oracle', 'oracles']) mkdirSync(join(dir, d), { recursive: true });
  // A RECORDED ANSWER IS EVIDENCE SOMEONE CAN READ. One answer of many megabytes (a list of a million numbers) is not, and a few of them
  // make a file no host will take: rederive's own hunkLines grew to 450 MB on ten such answers and could not be pushed.
  { const limit = answerLimit(); for (const c of cap.shared) { const n = answerBytes(c); if (n > limit) die(`${lock.export}: the answer for ${brief(JSON.stringify(c.args), 120)} is ${sizeText(n)} as recorded. An answer that size is no use as evidence and is not kept. Record a smaller input that reaches the same rule. If this one is recorded already, take it out: rdv lock ${lock.export} --forget <inputs.json> --reason "<why>". (The limit is ${sizeText(limit)} an answer; RDV_MAX_ANSWER_BYTES changes it.)`, 1); } }
  const s = split(cap.shared, (c) => canonicalString(c.args));
  const oracle = { unit, sig: sigText, encoding: ENCODING, frozen: s.frozen, heldout: s.heldout }; oracle.canonicalSha256 = vectorSetSha(oracle);
  writeFileSync(join(dir, 'oracles', `${unit}.json`), JSON.stringify(oracle, null, 1) + '\n'); writeObserved(root, unit, cap);
  const extPath = join(dir, 'oracles', `${unit}.js.json`);
  if (cap.ext.length) { const e = split(cap.ext, (c) => JSON.stringify(c.args)); writeFileSync(extPath, JSON.stringify({ unit, encoding: 'js-native-v0.4', envelope: 'js', frozen: e.frozen, heldout: e.heldout }, null, 1) + '\n'); }
  else if (existsSync(extPath)) writeFileSync(extPath, JSON.stringify({ unit, encoding: 'js-native-v0.4', envelope: 'js', frozen: [], heldout: [] }, null, 1) + '\n');
  const one = (t) => oneLine(String(t));   // how a text is made fit for one line of a contract is the word oneLine
  const kind = lock.state ? 'STATE' : 'FUNCTIONAL';
  const toolEnvelope = toolEnvelopeOf(lock.clock || null, lock.seams);   // what rdv itself adds to the envelope (a frozen clock, dates as instants) is the word toolEnvelope
  const anchorLine = anchorLineOf(lock.reference ? one(lock.reference) : null, lock.source, lock.export, lock.git || null);   // the word anchorLine
  const oracleLine = `ORACLE value -> oracles/${unit}.json CANONICAL-SHA256 ${oracle.canonicalSha256}`;
  const notes = unitNotes(lock.accepted ? { by: one(lock.accepted.by), at: lock.accepted.at } : null, lock.verified ? { agreed: lock.verified.agreed, builders: lock.verified.builders } : null, lock.rules.length);   // the word unitNotes
  const sirPath = join(dir, 'sir', `${unit}.sir`); let sir;
  const source = lock.authored ? (authored ?? (existsSync(sirPath) ? readFileSync(sirPath, 'utf8') : null)) : null;
  if (source !== null) {   // the author's contract, with the tool's lines stamped in
    sir = stampSir(source, { unit, kind, stateArg: lock.state?.arg ?? null, sigText, sigShown: lock.sigNamed ?? null, types: Object.values(lock.types), anchor: `${anchorLine}; its own code is the only authority named`, envelope: toolEnvelope, description: about, oracleLine, notes, provenance: `recorded by rdv from ${lock.source}` });
  } else { const described = lock.contract?.description ?? about;   // the lines of a contract rdv writes itself, and their order, are the word draftContract
    sir = draftContract({ unit, kind, stateArg: lock.state ? lock.state.arg : null, anchor: anchorLine, sig: sigText, envelope: lock.contract?.envelope ? one(lock.contract.envelope).replace(/\.$/, '') : null, toolEnvelope: toolEnvelope || null,
      dependsOn: (lock.contract?.dirs ?? []).filter((d) => d.name === 'DEPENDS-ON').map((d) => one(d.lines.join(' '))), description: described ? one(described) : null, oracle: oracleLine, rules: lock.rules.map((r) => one(r)),
      written: SIR_WRITTEN.filter((nm) => nm !== 'DEPENDS-ON').flatMap((nm) => (lock.contract?.dirs ?? []).filter((d) => d.name === nm).flatMap((d) => (nm === 'TABLE' ? [`TABLE ${one(d.lines[0] ?? '')}`, ...d.lines.slice(1).map((l) => `  ${one(l)}`)] : [`${nm} ${one(d.lines.join(' '))}`]))), notes, source: lock.source }).join('\n') + '\n'; }
  if (cap.outside) lock = exactLock({ ...lock, outside: cap.outside });
  writeFileSync(sirPath, sir);
  if (source !== null) { const d = parseRulesDoc(sir); lock = exactLock({ ...lock, rules: d.rules, contract: contractOf(d), ...(lock.rulesFile ? { rulesFile: { ...lock.rulesFile, digest: digestOfText(sir) } } : {}) });
    languageFile(root, unit, lock, sir, sigText, cap.ext.length);
    for (const f of readdirSync(join(dir, 'sir'))) { if (!f.startsWith(`${unit}.`) || !f.endsWith('.sir') || f === `${unit}.sir`) continue; const lp = join(dir, 'sir', f); const t = readFileSync(lp, 'utf8'); const b = `PRIMARY-SHA256 ${canonicalSha(sir)}`; if (/^PRIMARY-SHA256 /m.test(t) && !t.includes(b)) writeFileSync(lp, t.replace(/^PRIMARY-SHA256 .*$/m, b)); }   // a port's language file stays bound
    // one contract, in one place: the stamped text goes back to where the author keeps it
    if (lock.rulesFile?.path) { try { writeFileSync(join(root, lock.rulesFile.path), sir); } catch { /* the unit's copy stands */ } } }
  writeLock(root, unit, lock);
  const v = validate(dir, { mode: 'strict' });
  writeDictionary(root);
  return { oracle, validation: v };
}

// The rules a word carries were read from a file the agent keeps editing. If that file no longer says what was recorded, the
// spec and the record have parted: that is a STOP like a changed answer. Compared rule by rule, so reflowing a line is not drift.
const rulesRef = (root, path) => ({ path: relative(root, real(path)) });
function rulesDrift(root, lock) {
  if (!lock.rulesFile?.path || !lock.rules.length) return null; let text; try { text = readFileSync(join(root, lock.rulesFile.path), 'utf8'); } catch { return null; }   // file gone: the contract still holds the rules
  const same = lock.rulesFile.digest ? digestOfText(text) === lock.rulesFile.digest : JSON.stringify(parseRules(text)) === JSON.stringify(lock.rules);
  return same ? null : lock.rulesFile.path;
}

// ---- grade the live source against a lock, with rederive's own grader
// DOES A WORD STILL GIVE ITS RECORDED ANSWERS: asked every run, of code that has usually not changed. What a word answers can depend
// on any file of the project (it may import any of them), on its own unit's folder, on the definitions and on its rules file, so
// those are the files an answer is kept against: every file git knows outside .rederive, and those. Where git cannot say which
// files the project has, nothing is kept and the word is run. A build under test (fnOverride, contractOnly) is always run.
const PROJECT_FILES = new Map();   // root -> the files git knows, listed once in a run; null where git cannot say
function projectFiles(root) { if (!PROJECT_FILES.has(root)) { const g = spawnSync('git', ['-C', root, 'ls-files', '-co', '--exclude-standard', '-z'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    PROJECT_FILES.set(root, g.status === 0 ? g.stdout.split('\0').filter((f) => f && !f.startsWith('.rederive/')).sort().map((f) => join(root, f)) : null); } return PROJECT_FILES.get(root); }
// what the file system says of every project file and definition: looked at once, and again only after rdv has written something
const PROJECT_SEEN = { root: null, writes: -1, seen: null };
function projectSeen(root, files) { if (PROJECT_SEEN.root !== root || PROJECT_SEEN.writes !== WRITES) { PROJECT_SEEN.root = root; PROJECT_SEEN.writes = WRITES; PROJECT_SEEN.seen = seenOf([...files, ...filesUnder(join(root, 'defs'))]); } return PROJECT_SEEN.seen; }
const toolEnv = () => Object.keys(process.env).filter((k) => /^RDV_/.test(k) && !['RDV_RESCAN', 'RDV_KEEP'].includes(k)).sort().map((k) => `${k}=${process.env[k]}`).join(' ');
async function gradeUnit(root, unit, fnOverride = null, { contractOnly = false } = {}) {
  const files = fnOverride || contractOnly || !keepsBetweenRuns() ? null : projectFiles(root); if (files === null) return gradeUnitNow(root, unit, fnOverride, { contractOnly });
  const lock = readLock(root, unit); const question = `grade ${unit} ${toolEnv()}`;
  const mine = seenOf([...filesUnder(unitDir(root, unit)), ...(lock.rulesFile?.path ? [join(root, lock.rulesFile.path)] : [])]); const all = projectSeen(root, files);
  const seen = { modified: `${all.modified}|${mine.modified}`, size: all.size + mine.size };
  const was = savedOf(root, question);
  if (savedAnswerStands(was === null ? null : { seen: was.seen, tool: was.tool, clean: was.clean }, seen, TOOL, rescanAsked())) return { ...was.value, unit, lock };
  const now = await gradeUnitNow(root, unit); const { lock: _lock, ...kept } = now; saveAnswer(root, question, seen, now.state === 'ok', kept); return now;
}
async function gradeUnitNow(root, unit, fnOverride = null, { contractOnly = false } = {}) {
  const dir = unitDir(root, unit); const lock = readLock(root, unit);
  const oracle = readJson(join(dir, 'oracles', `${unit}.json`)); const sig = parseSig(oracle.sig);
  if (lock.state) sig.state = { index: lock.state.index };
  const total = oracle.frozen.length + oracle.heldout.length;
  // the contract's own copy of the fingerprint is read only when the answers still have theirs
  const computed = vectorSetSha(oracle); const declared = computed === oracle.canonicalSha256 ? readFileSync(join(dir, 'sir', `${unit}.sir`), 'utf8').match(/CANONICAL-SHA256\s+([0-9a-f]{64})/)?.[1] : undefined;
  const tampered = tamperedWhy(computed, oracle.canonicalSha256, declared); if (tampered) return { unit, lock, total, state: 'tampered', why: tampered };
  { const api = observedOf(root, unit).api; if (api && !fnOverride && !OUTSIDE_EXTRA.get(unit)?.api) { let now = null; try { now = API.fingerprint(API.readSpec(readFileSync(join(root, api.spec), 'utf8'), api.spec), api.operation); } catch (e) { return { unit, lock, total, state: 'missing', why: `the API document its replies were enumerated from cannot be read (${api.spec}: ${String(e?.message ?? e).split('\n')[0]})` }; }
    if (now !== api.fingerprint) return { unit, lock, total, state: 'missing', why: `${api.spec} now says something else about ${api.operation} than it did when this function's replies were enumerated from it. It is stopped until it is recorded from the document as it is now: rdv lock ${lock.export} --inputs <its arguments> --api ${api.spec} --operation "${api.operation}"` }; } }
  let fn; try { fn = fnOverride ?? await loadFn(root, lock); } catch (e) { return { unit, lock, total, state: 'missing', why: e.message }; }
  const quiet = called(fn); const held = lock.clock ? (...a) => withClock(Date.parse(lock.clock), () => quiet(...a)) : quiet;
  const obs = observedOf(root, unit); const at = lock.clock ? Date.parse(lock.clock) : CLOCK;
  const prepared = { callBatch: obs.async ? awaitingCaller(fn, at) : nativeCaller(held), typeCheck: { applicable: false, ok: false } };
  const g = await gradeArtifact(prepared, oracle, sig); let misses = g.misses, missCount = g.allMisses.length, n = total, allMisses = g.allMisses;
  const tally = { visible: { pass: g.counts.frozen.pass, of: oracle.frozen.length }, heldBack: { pass: g.counts.heldout.pass, of: oracle.heldout.length } };
  const extPath = join(dir, 'oracles', `${unit}.js.json`);
  // contractOnly: a builder is asked for what the contract states. Calls outside the signature's types are recorded to hold the
  // code that is here steady; no rule says what they answer, so a build made from the rules cannot be held to them.
  let outsideContract = 0;
  if (existsSync(extPath) && contractOnly) { const ex = readJson(extPath); outsideContract = ex.frozen.length + ex.heldout.length; }
  if (existsSync(extPath) && !contractOnly) { const ex = readJson(extPath); if (ex.frozen.length + ex.heldout.length) { const ge = await gradeExtension(prepared, extensionCases(ex, sig), sig); misses = [...misses, ...ge.misses]; missCount += ge.allMisses.length; allMisses = [...allMisses, ...ge.allMisses]; tally.visible.pass += ge.counts.frozen.pass; tally.visible.of += ex.frozen.length; tally.heldBack.pass += ge.counts.heldout.pass; tally.heldBack.of += ex.heldout.length; n += ex.frozen.length + ex.heldout.length; } }
  // the judge's form of a throw is that it threw. The code the error carried was recorded beside it, and an error that now carries
  // another code, or none, is a changed answer (one that no longer throws at all is already a miss above)
  if (!contractOnly) for (const t of obs.throws) { let args; try { args = decodeLegacy(t.args); } catch { continue; } const a = await settled(runOnce(fn, args, at), at);
    if (!('threw' in a) || JSON.stringify(a.code ?? null) === JSON.stringify(t.code ?? null)) continue; const shown = args.map((x) => written(x) ?? String(x));
    misses = [...misses, { args: shown, expected: sayCode(t.code ?? null), got: sayCode(a.code ?? null) }]; allMisses = [...allMisses, { name: t.name, slice: 'frozen', args: shown, expected: sayCode(t.code ?? null) }]; missCount++; }
  const typed = !missCount && !fnOverride ? typesDrift(root, lock) : null;
  if (typed) return { unit, lock, total: n, state: 'types', why: typed.why, typeName: typed.name, missCount: 0, misses: [], allMisses: [], visible: tally.visible, heldBack: tally.heldBack };
  const drift = !missCount && !fnOverride ? rulesDrift(root, lock) : null;
  if (drift) return { unit, lock, total: n, state: 'rules', why: `its rules file ${drift} no longer says what was recorded`, missCount: 0, misses: [], allMisses: [], visible: tally.visible, heldBack: tally.heldBack };
  return { unit, lock, total: n, state: missCount ? 'changed' : 'ok', missCount, misses, allMisses, visible: tally.visible, heldBack: tally.heldBack, outsideContract };
}

// ---- plain words. Every phrase below is fixed text keyed to a fact; nothing here is written by a model.
const brief = (t, n = 90) => briefText(String(t), n);   // how a text is shortened for one line is the word briefText
const UNDEF = /^\{\s*"__t"\s*:\s*"undef"\s*\}$/;
const call = (lock, args) => { const shown = [...args]; while (shown.length && UNDEF.test(String(shown.at(-1)))) shown.pop(); return `${lock.export}(${shown.map((x) => (UNDEF.test(String(x)) ? 'undefined' : brief(x))).join(', ')})`; };
// what is said on a STOP is the word stopText; here its facts are gathered
const stopText = (r) => stopTextOf({ name: r.lock.export, source: r.lock.source, unit: r.unit, state: r.state, why: r.why ?? null, lockedAt: String(r.lock.lockedAt), rulesPath: r.lock.rulesFile?.path ?? null, hasRules: (r.lock.rules.length) > 0,
  misses: (r.misses ?? []).slice(0, 3).map((m) => ({ call: call(r.lock, m.args), expected: String(m.expected), got: String(m.got) })), missCount: r.missCount ?? 0, total: r.total ?? 0 });
function receiptText(root, unit, r) {
  const dir = unitDir(root, unit); const lock = r.lock; const primary = readFileSync(join(dir, 'sir', `${unit}.sir`), 'utf8');
  const oracle = readJson(join(dir, 'oracles', `${unit}.json`)); let sig = parseSig(oracle.sig); if (lock.sigNamed) { try { sig = parseSig(lock.sigNamed, envOfLock(lock)); } catch { /* shown written out */ } }
  const ex = explain(primary); const sec = (id) => ex.sections.find((s) => s.id === id)?.items ?? [];
  const defCites = new Map(); try { for (const d of declaredDefs(root).all) defCites.set(d.name, d.cite); } catch { /* shown as not declared */ }
  const out = [];
  const label = labelOf(root, lock); const v = lock.verified;
  out.push(...receiptHead({ standing: label, name: lock.export, source: lock.source, rules: lock.rules.length, built: v, outsideAnswers: v ? outsideEvidence(root, lock) : 0, accepted: lock.accepted, passes: lock.challenges, audits: lock.audits, cleanAudit: cleanAudit(root, lock),
    openPoints: openPoints(lock).length, recordedOnly: recordedOnly(lock), reference: lock.reference, lockedAt: lock.lockedAt, git: lock.git, attested: lock.extra?.attested ?? null }));
  { const n = lock.extra.auditBuilds ?? null; const weaker = auditBuildsLine(lock.audits.length, n === null ? null : { round: n.round, cleared: n.cleared, builds: n.builds }); if (weaker !== null) out.push(weaker); }   // an audit that set differences aside by agreement with the builds says so, at any standing
  out.push(...receiptShape({ what: sec('what').map((it) => it.text), firstRule: lock.rules[0] ?? null, takes: sig.args.map((a) => ({ name: a.name, rest: a.rest === true, words: typeWords(a.type) })), gives: typeWords(sig.result),
    types: Object.keys(lock.types).map((n) => { const c = defCites.get(n); return { name: n, class: c?.class ?? 'assumption', where: c?.where ?? 'its definition is no longer declared under defs/' }; }), outside: lock.outside, clock: lock.clock, state: lock.state, seams: lock.seams }));
  out.push(...receiptRules({ tested: ['PENDING', 'CANDIDATE', 'VERIFIED', 'ACCEPTED'].includes(label), rules: sec('rules').map((it) => ({ label: it.label, text: it.text })), selfAnchored: selfAnchored(root, unit, lock), debt: contractDebt(root, unit, lock),
    pointsLine: pointsLine(lock), forPerson: personPoints(lock).map((q) => ({ id: q.id, answer: q.answer ?? '' })), pins: sec('pins').map((it) => it.text), tables: sec('table').map((it) => it.text), holds: sec('holds').map((it) => it.text), scope: sec('scope').map((it) => it.text) }));
  out.push(heldByLine(r.total, oracle.heldout.length + (() => { try { return readJson(join(dir, 'oracles', `${unit}.js.json`)).heldout.length; } catch { return 0; } })(), lock.verified !== null));
  { let line = null; try { line = domainLine(domainOf(parseSig(oracle.sig), [...oracle.frozen, ...oracle.heldout])); } catch { /* a signature this cannot list says nothing here */ } if (line) out.push(line); }
  { const obs = observedOf(root, unit); if (obs.outside.length) out.push(`  Outside: ${obs.outside.join(', ')} ${obs.outside.length > 1 ? 'are' : 'is'} stood in for. Each input carries the replies it is given; each answer holds what the function returned and the calls it made.`); if (obs.sql) out.push(`  Engine:  the rows its SQL gets are what ${obs.sql.engine} answered, over states of the database enumerated from ${obs.sql.schema}. Nobody wrote them.`);
    if (obs.api) out.push(`  API:     ${obs.api.documented} replies enumerated from ${obs.api.spec} for ${obs.api.operation}: what the document says can come back, which is not evidence that it does.${obs.api.beyond ? ` ${obs.api.beyond} more that no document lists (a 500, a 429, the network failing).` : ''}${obs.api.real ? ` ${obs.api.real} real response(s) were checked against the document and recorded.` : ' No real response has been checked against it.'}`);
    if (obs.async) out.push('  Async:   its answers are what its promise settles to; a rejection is recorded as an error.'); const coded = obs.throws.filter((t) => t.code !== null).length; if (coded) out.push(`  Errors:  ${coded} of its recorded errors carry a code, and the code is held. The wording of an error is not.`); }
  out.push(...strengthLines(strengthNow(root, lock), lock.export));
  { const cases = (() => { try { const c = allCases(root, unit); return [...c.visible, ...c.heldBack]; } catch { return []; } })();   // the chain: where each answer comes from
    out.push(...receiptEvidence({ tagged: cases.some((c) => c.fn !== undefined), sources: (lock.sources ?? []).map((m) => ({ id: m.id, n: cases.filter((c) => c.fn === m.id).length, words: sourceClass(m.class)?.words ?? m.class, cite: m.cite, afterBuild: m.afterBuild, at: m.at })),
      ports: Object.entries(lock.ports).map(([lang, pt]) => ({ lang, verified: pt.verified, agreed: pt.agreed, builders: pt.builders, heldBack: pt.heldBack, at: pt.at })), from: lock.from })); }
  const codes = new Map(observedOf(root, unit).throws.filter((t) => t.code !== null).map((t) => [t.name, t.code]));
  const answers = new Set(); const sample = oracle.frozen.filter((c) => { const k = canonicalString(c.expected); if (answers.has(k)) return false; answers.add(k); return true; }).slice(0, 3).map((c) => `    ${call(lock, c.args.map(display))}  ->  ${c.expected?.t === 'throw' && codes.has(c.name) ? sayCode(codes.get(c.name)) : brief(display(c.expected), 160)}`); if (sample.length) out.push('  For example:', ...sample);
  { const last = lock.relocks.at(-1) ?? null; out.push(...receiptTail({ setAside: lock.setAside.length ?? 0, firstWhy: lock.setAside?.[0]?.why ?? null, relocks: lock.relocks.length ?? 0, lastAt: last ? String(last.at) : null, lastChanged: last?.changed ?? 0, lastReason: last?.reason || null, state: r.state, missCount: r.missCount ?? 0, total: r.total ?? 0, why: r.why ?? null })); }
  return out.join('\n');
}

// ---- the project dictionary: every word the project already has. Handed to the agent WHOLE at session start (semcom's
// finding: a filtered catalog makes a decomposer invent duplicates; the full one does not), and kept as a file a person or
// any other tool can read. Generated from the units on disk; nobody writes it by hand.
// ---- what a word takes and gives, read off its recorded answers. A lock made without --sig records every value as "any
// JSON value", which tells the next author nothing. The visible answers say more: which kinds of value each argument was
// given, and what came back. A kind seen in fewer than one call in five (the deliberate garbage) is folded into "…".
function seenCases(root, unit) {
  const dir = unitDir(root, unit); const out = [];
  try { for (const c of readJson(join(dir, 'oracles', `${unit}.json`)).frozen) { const threw = c.expected && typeof c.expected === 'object' && c.expected.t === 'throw'; out.push({ args: c.args.map(decodeTagged), threw, value: threw ? undefined : decodeTagged(c.expected) }); } } catch { /* unreadable: no types */ }
  try { for (const c of readJson(join(dir, 'oracles', `${unit}.js.json`)).frozen) { const threw = c.expected && c.expected.__throw !== undefined; out.push({ args: decodeLegacy(c.args), threw, value: threw ? undefined : decodeLegacy(c.expected?.__record ? c.expected.__record.result : c.expected) }); } } catch { /* no second answer file */ }
  return out;
}
const kindOf = (v) => (v === null || v === undefined ? 'none' : typeof v === 'number' ? (Number.isInteger(v) ? 'i64' : 'f64') : typeof v === 'string' ? 'text' : typeof v === 'boolean' ? 'bool' : Array.isArray(v) ? 'list' : v instanceof Date ? 'date' : typeof v === 'object' ? 'record' : 'json');
function seenType(values, { named = false, depth = 0 } = {}) {
  if (!values.length) return 'json';
  const groups = new Map(); for (const v of values) { const k = kindOf(v); (groups.get(k) ?? groups.set(k, []).get(k)).push(v); }
  if (groups.has('i64') && groups.has('f64')) { groups.get('f64').push(...groups.get('i64')); groups.delete('i64'); }   // some whole, some not: a number
  const ranked = [...groups].sort((a, b) => b[1].length - a[1].length); const kept = ranked.filter(([, vs], i) => i === 0 || vs.length * 5 >= values.length);
  const words = kept.map(([k, vs]) => {
    if (k === 'text' && named) { const distinct = [...new Set(vs)]; return distinct.length <= 6 && vs.length >= distinct.length ? distinct.map((x) => JSON.stringify(x)).join(' | ') : 'text'; }
    if (k === 'list') return depth > 1 ? 'list' : `list[${seenType(vs.flat(), { named, depth: depth + 1 })}]`;
    if (k === 'record') { const keys = [...new Set(vs.flatMap((o) => Object.keys(o)))]; return depth > 1 || keys.length > 6 || !keys.length ? 'record' : `record[${keys.map((key) => `${key}: ${seenType(vs.filter((o) => key in o).map((o) => o[key]), { named, depth: depth + 1 })}${vs.every((o) => key in o) ? '' : ' | none'}`).join(', ')}]`; }
    return k; });
  return words.join(' | ') + (kept.length < ranked.length ? ' | …' : '');
}
function seenSig(root, unit, lock, sigText) {
  const typed = (lock.sigNamed ?? sigText).replace(/^[A-Za-z_][\w]*/, lock.export); if (!lock.sigInferred) return typed;
  let sig; try { sig = parseSig(sigText); } catch { return typed; } const cases = seenCases(root, unit); if (!cases.length) return typed;
  const gave = cases.filter((c) => !c.threw).map((c) => c.value);
  return `${lock.export}(${sig.args.map((a, i) => `${a.rest ? '...' : ''}${a.name}: ${seenType(a.rest ? cases.flatMap((c) => c.args.slice(i)) : cases.map((c) => c.args[i]))}`).join(', ')}) -> ${gave.length ? seenType(gave, { named: true }) : 'never'}${cases.some((c) => c.threw) ? ' (or fails)' : ''}`;
}
function seenExamples(root, unit, lock, n = 2) {
  const picked = [], answers = new Set();
  for (const c of seenCases(root, unit)) { const k = c.threw ? 'THROWS' : showValue(c.value); if (answers.has(k)) continue; answers.add(k); const a = [...c.args]; while (a.length && a.at(-1) === undefined) a.pop(); picked.push(`${lock.export}(${a.map(showValue).join(', ')}) -> ${brief(k, 80)}`); if (picked.length === n) break; }
  return picked;
}

function dictionaryEntries(root) {
  return listUnits(root).map((unit) => {
    const dir = unitDir(root, unit); const lock = readLock(root, unit);
    const oracle = readJson(join(dir, 'oracles', `${unit}.json`));
    const about = explain(readFileSync(join(dir, 'sir', `${unit}.sir`), 'utf8')).sections.find((x) => x.id === 'what')?.items[0]?.text ?? '';
    return { unit, word: lock.export, source: lock.source, strength: strengthNow(root, lock), partOf: lock.from?.word ?? null, changes: lock.state?.arg ?? null, clock: lock.clock ?? null, sig: seenSig(root, unit, lock, oracle.sig), seen: !!lock.sigInferred, about: about || (lock.rules?.[0] ?? ''), rules: lock.rules.length, examples: seenExamples(root, unit, lock), label: labelOf(root, lock), answers: oracle.frozen.length + oracle.heldout.length + (() => { try { const x = readJson(join(dir, 'oracles', `${unit}.js.json`)); return x.frozen.length + x.heldout.length; } catch { return 0; } })() };
  }).sort((a, b) => (a.source + a.word < b.source + b.word ? -1 : 1));
}
const DICT_RULES = [
  'Reuse before you write. If a word below does the job, import it from its file; do not write another function that does the same thing.',
  'If a word is close but not quite right, say so and ask. Do not write a near-copy beside it.',
  'Every word here is held to what it does today, whatever its standing: an edit that changes its answers is stopped.',
  'When you write something new that has a name worth saying, record it so it joins this dictionary.',
  'Each entry gives what the word takes and gives, its standing, what it is for, and real calls with their recorded answers. Types marked "seen" were read off the recorded answers, not declared. The full rules: rdv show <name>',
];
function dictionaryText(root) {
  const es = dictionaryEntries(root); if (!es.length) return '';
  const out = [`Project dictionary: ${es.length} word(s) this project already has.`, ...DICT_RULES.map((r) => `- ${r}`), ''];
  out.push(...dictionaryBody(es.map((e) => ({ source: e.source, line: dictionaryLine({ sig: e.sig, label: e.label, seen: Boolean(e.seen), rules: e.rules, answers: e.answers, strength: e.strength ? { caught: e.strength.caught, total: e.strength.total } : null, clock: Boolean(e.clock), changes: e.changes || null, partOf: e.partOf || null }), about: e.about ? brief(e.about, 300) : '', examples: e.examples }))));
  return out.join('\n');
}
function writeDictionary(root) { const t = dictionaryText(root); if (t) writeFileSync(join(root, '.rederive', 'DICTIONARY.md'), `<!-- generated by rdv from .rederive/units; do not edit -->\n\`\`\`\n${t}\n\`\`\`\n`); }
// names a source file defines, and a key that ignores word order and casing (formatCurrency = currency_format)
function definedNames(src) {
  const names = new Set();
  for (const m of src.matchAll(/\bfunction\s*\*?\s*([A-Za-z_$][\w$]*)\s*[(<]/g)) names.add(m[1]);
  for (const m of src.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=\n]+)?=\s*(?:async\s*)?(?:function\b|\([^)\n]*\)\s*(?::[^=\n]+)?=>|[A-Za-z_$][\w$]*\s*=>)/g)) names.add(m[1]);
  return names;
}

// ---- strength: how many deliberate breaks would the lock catch? A count of recorded answers says nothing about whether
// they exercise the code. So: make one small wrong change at a time inside the function (flip a comparison, swap && and ||,
// force a condition, nudge a constant), run the lock against each, and count the ones that raise a STOP. A break that
// passes is an edit that would slip through. Deterministic; no model.
const SWAP = { '<': '<=', '<=': '<', '>': '>=', '>=': '>', '===': '!==', '!==': '===', '==': '!=', '!=': '==', '+': '-', '-': '+', '*': '/', '/': '*', '%': '*', '&&': '||', '||': '&&', '??': '&&' };
const VALUE_KIND = { boolean: 'boolean', number: 'number', string: 'text' };   // what a written value is called in the facts handed to literalBreaks
function quietly(f) { const real = process.emitWarning; process.emitWarning = () => {}; try { return f(); } finally { process.emitWarning = real; } }
function breaksOf(js, exp) {
  const ast = parseJs(js, { ecmaVersion: 'latest', sourceType: 'module' }); let target = null;
  const kids = (n) => Object.values(n).flatMap((v) => (Array.isArray(v) ? v : [v])).filter((v) => v && typeof v.type === 'string');
  const [cls, meth] = exp.includes('.') ? exp.split('.') : [null, null];   // Class.method: the body of that method
  const find = (n) => { if (target) return; if (cls && n.type === 'ClassDeclaration' && n.id?.name === cls) { target = n.body.body.find((x) => x.type === 'MethodDefinition' && x.key?.name === meth)?.value ?? null; return; } if (n.type === 'FunctionDeclaration' && n.id?.name === exp) { target = n; return; }
    if (n.type === 'VariableDeclarator' && n.id?.name === exp && /Function/.test(n.init?.type ?? '')) { target = n.init; return; } kids(n).forEach(find); };
  find(ast); if (!target) return null;
  const out = [];
  const walk = (n, inLoopHead) => {
    if (inLoopHead) return;   // a broken loop condition can hang rather than answer wrongly; not a break a lock is asked to catch
    // WHICH BREAKS A NODE GIVES is two words: operatorBreaks (an operator swapped for its near neighbour, a "!" taken away) and literalBreaks
    // (a condition forced to yes and to no, a written value changed). What is read from the node here is handed to them as it is.
    const op = { type: n.type, operator: n.operator ?? null, swap: SWAP[n.operator] ?? null, at: n.left && n.right ? js.indexOf(n.operator, n.left.end) : -1, rightStart: n.right?.start ?? 0, start: n.start };
    const lit = { type: n.type, start: n.start, end: n.end, testStart: n.test?.start ?? 0, testEnd: n.test?.end ?? 0, kind: VALUE_KIND[typeof n.value] ?? 'other', was: String(n.value), becomes: typeof n.value === 'number' ? String(n.value + 1) : String(!n.value), raw: n.raw ?? '', empty: n.value === '', pattern: Boolean(n.regex) };
    for (const m of [...operatorBreaks(op), ...literalBreaks(lit)]) out.push(m);
    for (const [k, v] of Object.entries(n)) for (const c of (Array.isArray(v) ? v : [v])) if (c && typeof c.type === 'string')
      walk(c, (/^(For|While|DoWhile)Statement$/.test(n.type) && (k === 'test' || k === 'update' || k === 'init')));
  };
  walk(target.body, false);
  const seen = new Set(); return out.filter((m) => { const k = `${m.start}:${m.end}:${m.text}`; if (seen.has(k)) return false; seen.add(k); return true; });
}
// Each break runs in its own process with a time and memory limit: a wrong edit can make code loop forever or build
// something enormous (found on a month loop whose bound was broken), and that must end one break, not the whole measurement.
function strengthPlan(root, unit) {
  const lock = readLock(root, unit); const file = join(root, lock.source);
  const src = readFileSync(file, 'utf8'); const js = sourceJs(file, src);
  const breaks = breaksOf(js, lock.symbol ?? lock.export); if (!breaks) throw new Error(`could not find the body of ${lock.symbol ?? lock.export} in ${lock.source}`);
  return { lock, file, src, js, breaks };
}
async function runOneBreak(root, unit, index) {   // exit code: 0 slipped past, 1 caught, 3 the break does not even load
  const { lock, file, js, breaks } = strengthPlan(root, unit); const b = breaks[index]; const target = pathToFileURL(file).href;
  const mutant = js.slice(0, b.start) + b.text + js.slice(b.end);
  registerHooks({ load(url, context, nextLoad) { return url.split('?')[0] === target ? { format: 'module', source: mutant, shortCircuit: true } : nextLoad(url, context); } });
  const out = await outsideFor(root, lock);
  let fn; try { fn = exportedFn(await import(`${target}?hxbreak=1${out ? `&rdvout=${out.tag}` : ''}`), lock.symbol ?? lock.export); if (typeof fn !== 'function') throw new Error('no export'); if (out) fn = withOutside(fn, out.globals, out.engine); } catch { process.exit(3); }
  const r = await gradeUnit(root, unit, seamed(fn, file)); process.exit(r.state === 'ok' ? 0 : 1);
}
async function measureStrength(root, unit) {
  const { src, breaks } = strengthPlan(root, unit);
  const lineOf = (at) => src.slice(0, at).split('\n').length; const textOf = (at) => src.split('\n')[lineOf(at) - 1].trim();
  const one = (i) => new Promise((done) => execFile(process.execPath, ['--max-old-space-size=768', ...process.execArgv, process.argv[1], 'lock-break', unit, String(i), '--root', root], { timeout: 15000 }, (err) => done(!err ? 0 : err.code === 1 ? 1 : err.code === 3 ? 3 : 'hung')));
  const codes = new Array(breaks.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(6, breaks.length) }, async () => { while (next < breaks.length) { const i = next++; codes[i] = await one(i); } }));
  const missed = []; let caught = 0, invalid = 0, hung = 0;
  breaks.forEach((b, i) => { if (codes[i] === 3) invalid++; else if (codes[i] === 0) missed.push({ line: lineOf(b.start), what: b.what, text: textOf(b.start) }); else { caught++; if (codes[i] === 'hung') hung++; } });
  return { caught, total: caught + missed.length, missed, invalid, hung, sourceSha: sha(src) };
}
// What may be said about a word. VERIFIED is earned by independent builds matching held-back answers, and it is lost,
// visibly, the moment the installed file is edited: after that the code is only held to its recorded answers again.
const fileSha = (root, lock) => { try { return sha(readFileSync(join(root, lock.source), 'utf8')); } catch { return null; } };
// AN EDIT TO ONE FUNCTION IS NOT AN EDIT TO ITS NEIGHBOURS. A build and an audit are of a function, and were fingerprinted by the whole
// file it stands in: adding a type to the grammar took six untouched words of the same file back from candidate. A word is the same
// code as it was when the part of the file it is made of is the same (wordCode: its own declaration, what it names, and
// whatever the file runs when it is loaded). The file as it stood then is found in git by its fingerprint. Where that cannot be done
// (a file that is not JavaScript or TypeScript, a file git never held in that state, a file that cannot be read) the whole file counts,
// as before: nothing is ever taken as unedited that cannot be shown to be.
const THEN = new Map();   // source -> (fingerprint of the whole file -> its text), read from git once for each file
/** What `git cat-file --batch` answered, as the text of each object it had: a line `<name> <kind> <bytes>`, that many bytes, a new line; an object it lacks is one line and is passed over. */
function batchTexts(out) { const texts = []; let at = 0;
  while (at < out.length) { const end = out.indexOf(10, at); if (end < 0) break; const head = out.toString('utf8', at, end).split(' '); at = end + 1; const size = Number(head[2]);
    if (head.length === 3 && head[1] === 'blob' && Number.isInteger(size)) { texts.push(out.toString('utf8', at, at + size)); at += size + 1; } }
  return texts; }
function fileAsItWas(root, source, then) {
  let known = THEN.get(source); if (!known) { known = new Map(); THEN.set(source, known);
    const log = spawnSync('git', ['-C', root, 'log', '--format=%H', '-n', '200', '--', source], { encoding: 'utf8' });
    known.commits = log.status === 0 ? log.stdout.split('\n').filter(Boolean) : []; known.at = 0; }
  // the file as it was at the next four commits is asked of git in one go: it was one git for each commit looked at
  while (!known.has(then) && known.at < known.commits.length) { const asked = known.commits.slice(known.at, known.at + 4); known.at += asked.length;
    const g = spawnSync('git', ['-C', root, 'cat-file', '--batch'], { input: asked.map((c) => `${c}:${source}\n`).join(''), maxBuffer: 256 * 1024 * 1024 });
    for (const text of g.status === 0 ? batchTexts(g.stdout) : []) known.set(sha(text), text); }
  return known.get(then) ?? null; }
/** Is the word's own code what it was when the whole file had the fingerprint `then`? */
function sameCodeAs(root, lock, then) {
  let now; try { now = readFileSync(join(root, lock.source), 'utf8'); } catch { return false; }
  if (sha(now) === then) return true; if (typeof then !== 'string' || !/\.[mc]?[jt]sx?$/.test(lock.source)) return false;
  const old = fileAsItWas(root, lock.source, then); if (old === null) return false; const ts = /\.[mc]?tsx?$/.test(lock.source); const name = lock.symbol ?? lock.export;
  try { const a = wordCodeKept(old, name, ts); return a !== null && a === wordCodeKept(now, name, ts); } catch { return false; } }
// The standing of a BUILT word. Building proves the code follows the written rules on answers its builders never saw. It
// says nothing about whether those answers are right unless some of them came from outside the model. So:
//   VERIFIED   at least five answers no builder saw are outside evidence
//   PENDING    built, and every answer it was judged on has no outside witness. This is NOT verified
//   CANDIDATE  pending, it has survived an adversarial pass, and readers of its code found nothing its contract does not say
//   ACCEPTED   a person declared it working as expected, which locks the rules
// A pass is survived when no input split the builds, or when every input that did has been settled as one the contract does not
// cover (its point answered by the ENVELOPE, the SIG or an OUT-OF-DOMAIN line): two builds may differ where nothing was promised.
// A split settled by a RULE is different: the rule was not clear enough to build from, so the word is built and attacked again.
function survivedAttack(lock) { return passSurvived(lock.challenges, lock.points); }
// A clean audit counts only for the code it was an audit OF: an edit leaves the word un-audited.
function cleanAudit(root, lock) { const a = lock.audits.at(-1); if (!a || !a.clean) return false;
  // a composition whose code is not the calls its contract names has not been shown to be what the contract says, whatever its readers found
  try { const deps = dependsOn(root, lock).filter((d) => !d.missing); if (deps.length && heldCodeIsNotComposed(root, lock, deps).length) return false; return sameCodeAs(root, lock, a.sourceSha); } catch { return false; } }
// the facts a standing is decided from, gathered here; the deciding is the word standingOf
const standingFacts = (root, lock) => ({ built: !!lock.verified, recordedOnly: recordedOnly(lock), hasRules: (lock.rules.length) > 0, editedSinceBuilt: !!lock.verified && (!sameCodeAs(root, lock, lock.verified.sourceSha) || movedWords(root, lock, lock.unit).length > 0), accepted: !!lock.accepted, attested: Boolean(lock.extra?.attested),
  outsideAnswers: lock.verified ? outsideEvidence(root, lock) : 0, cleanChallenge: survivedAttack(lock), cleanAudit: cleanAudit(root, lock), openPoints: openPoints(lock).length });
const labelOf = (root, lock) => standingOf(standingFacts(root, lock));
const strengthNow = (root, lock) => { try { return lock.strength && lock.strength.sourceSha === sha(readFileSync(join(root, lock.source), 'utf8')) ? lock.strength : null; } catch { return null; } };

// ---- one name for a locked function, however the person says it: the function's own name or the unit's
const sameName = (a, b) => snake(a) === snake(b);
const findUnitSlowly = (root, name) => listUnits(root).find((u) => u === name || sameName(u, name) || sameName(readLock(root, u).export, name)) ?? null;
function findUnit(root, name) { if (!name) return null; const kept = unitsKept(root);
  // a lock that cannot be read stops the names being worked out together: the units are then asked one at a time, as they always were
  try { kept.names ??= unitNames(kept.list.map((unit) => ({ unit, export: readLock(root, unit).export }))); } catch { return findUnitSlowly(root, name); }
  return kept.names[snake(name)] ?? null; }
const lockedNames = (root) => listUnits(root).map((u) => readLock(root, u).export).join(', ') || '(none)';

// ---- nobody should have to write a signature to lock something. Without --sig every argument and the answer are "any JSON
// value", and the parameter names are read from the source. A typed --sig remains, as an optional tightening.
function paramsOf(file, lang, exp) {
  try {
    const js = sourceJs(file);
    const ast = parseJs(js, { ecmaVersion: 'latest', sourceType: 'module' }); let fn = null;
    const kids = (n) => Object.values(n).flatMap((v) => (Array.isArray(v) ? v : [v])).filter((v) => v && typeof v.type === 'string');
    const [cls, meth] = exp.includes('.') ? exp.split('.') : [null, null]; let self = null;
    const find = (n) => { if (fn) return; if (cls && n.type === 'ClassDeclaration' && n.id?.name === cls) { const m = n.body.body.find((x) => x.type === 'MethodDefinition' && x.key?.name === meth); if (m) { fn = m.value; self = m.static ? null : cls[0].toLowerCase() + cls.slice(1); } return; } if (n.type === 'FunctionDeclaration' && n.id?.name === exp) { fn = n; return; } if (n.type === 'VariableDeclarator' && n.id?.name === exp && /Function/.test(n.init?.type ?? '')) { fn = n.init; return; } kids(n).forEach(find); };
    find(ast); if (!fn) return null;
    const own = fn.params.map((p, i) => { const rest = p.type === 'RestElement'; const id = rest ? p.argument : p.type === 'AssignmentPattern' ? p.left : p; return { name: id.type === 'Identifier' && /^[A-Za-z_][A-Za-z0-9_]*$/.test(id.name) ? id.name : `arg${i + 1}`, rest }; });
    return self ? [{ name: own.some((p) => p.name === self) ? 'self' : self, rest: false }, ...own] : own;
  } catch { return null; }
}
const LOCK_EXTRA = {};   // what stands behind the stand-in for the lock being made: a real engine (sql), a document (api)
let OUTSIDE_SPECS = null;   // set by rdv lock --outside: the function is then recorded with one more input, the replies it is given
function inferSig(file, lang, exp, inputs) {
  const most = inputs.reduce((n, a) => Math.max(n, Array.isArray(a) ? a.length : 0), 0) - (OUTSIDE_SPECS ? 1 : 0);
  const own = paramsOf(file, lang, exp) ?? Array.from({ length: most }, (_, i) => ({ name: `arg${i + 1}`, rest: false }));
  const params = OUTSIDE_SPECS ? [...own.filter((p) => !p.rest), { name: own.some((p) => p.name === 'replies') ? 'outside_replies' : 'replies', rest: false }] : own;
  return `${snake(exp)}(${params.map((p) => `${p.rest ? '...' : ''}${p.name}: json`).join(', ')}) -> json`;
}

// ---- strength is part of every lock, not a separate thing to remember: measured when a lock is made or changed, kept in
// lock.json with the breaks that slip past, and re-measured on demand when the code has changed since
async function refreshStrength(root, unit) {
  const lock = readLock(root, unit); let m; try { m = await measureStrength(root, unit); } catch { return null; }
  // the receipt names the first eight breaks that slip past; RDV_MISSED_FILE=<path> writes all of them, for whoever is closing them
  if (process.env.RDV_MISSED_FILE) { try { writeFileNow(process.env.RDV_MISSED_FILE, JSON.stringify(m.missed)); } catch { /* a list that cannot be written is only not written */ } }
  const strength = { caught: m.caught, total: m.total, hung: m.hung, at: today(), sourceSha: m.sourceSha, missed: m.missed.slice(0, 8) };
  writeLock(root, unit, { ...lock, strength }); writeDictionary(root);
  return strength;
}
const wantStrength = (root) => !flag('--no-strength') && settingNow(root, 'harden.strength').value === 'on';   // a project may turn the measure off (rdv config set harden.strength off)

// ---- commands
let argv = [];
// A release gate. "accepted" is met by a person's declaration or by outside evidence; "verified" only by outside evidence.
const REQUIRE = ['candidate', 'attested', 'accepted', 'verified'];
const meets = (root, lock, need) => meetsStanding(labelOf(root, lock), outsideEvidence(root, lock), need);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const flag = (k) => argv.includes(k);
const VALUE_OPTS = ['--forbid', '--in', '--protect', '--require-test', '--command', '--lift', '--schema', '--tables', '--sql-reply', '--api', '--operation', '--real', '--outside', '--to', '--hours', '--port', '--rulings', '--effort', '--sig', '--inputs', '--about', '--file', '--reason', '--root', '--from', '--name', '--as', '--reference', '--rules', '--into', '--n', '--export', '--source', '--cite', '--anchors', '--by', '--note', '--require', '--under', '--top', '--seed', '--head', '--round', '--one', '--base-dir', '--head-dir', '--remote', '--token', '--verifier', '--token-file', '--answers', '--max', '--lang', '--out', '--restamp', '--forget', '--decisions', '--moves'];
const positional = () => argv.slice(1).filter((a, i, arr) => !a.startsWith('--') && !VALUE_OPTS.includes(arr[i - 1]));

// Run a locked parent over ITS recorded inputs and write down every call it makes to one function. Those calls are that
// function's inputs: drawn from real use, not invented. The function is wrapped as the module loads (its declaration is
// renamed and a recording wrapper takes its name), so calls from inside its own file are seen too.
async function traceCalls(root, parentUnit, file, exp) {
  const parent = readLock(root, parentUnit); const target = pathToFileURL(resolve(file)).href; const calls = [];
  const name = exp.replace(/\$/g, '\\$');
  const decl = new RegExp(`(^|\\n)([ \\t]*)export[ \\t]+function[ \\t]+${name}\\b`), arrow = new RegExp(`(^|\\n)([ \\t]*)export[ \\t]+const[ \\t]+${name}\\b`);
  let wrapped = false;
  const hooks = registerHooks({ load(url, context, nextLoad) {
    const r = nextLoad(url, context); if (url.split('?')[0] !== target) return r;
    const src = String(r.source); const isArrow = !decl.test(src) && arrow.test(src); if (!decl.test(src) && !isArrow) return r;
    wrapped = true;   // the real one keeps its body under another name; a recording wrapper takes its name, so calls from inside the file are seen too
    return { ...r, source: (isArrow ? src.replace(arrow, `$1$2const __hx_real_${exp}`) : src.replace(decl, `$1$2function __hx_real_${exp}`)) + `\nexport function ${exp}(...a) { globalThis.__hx_trace?.(a); return __hx_real_${exp}(...a); }\n` };
  } });
  try {
    const fn = await loadFn(root, parent);
    if (!wrapped) throw new Error(`${relative(root, real(file))} has no top-level "export function ${exp}" or "export const ${exp} =" to watch`);
    const inputs = flatten(readBatches(root, parentUnit)).inputs;
    globalThis.__hx_trace = (a) => { try { calls.push(encodeLegacy(toPlain([...a]))); } catch { /* an argument that cannot be written down is not an input we can record */ } };
    for (const raw of inputs) { let args; try { args = decodeLegacy(raw); } catch { continue; } { const at = parent.clock ? Date.parse(parent.clock) : CLOCK; await settled(runOnce(fn, args, at), at); } }
  } finally { globalThis.__hx_trace = null; hooks.deregister(); }
  const seen = new Set(); return { parent, calls: calls.filter((c) => { const k = JSON.stringify(c); if (seen.has(k)) return false; seen.add(k); return true; }) };
}

// more recorded answers for an existing lock. Answers are only ever ADDED here: if a recorded answer would change, it refuses.
const refuseAnchors = (cap, what) => { if (!cap.anchorMisses.length) return; console.error(`${what}: the code does not give ${cap.anchorMisses.length} of the real answers.`);
  for (const m of cap.anchorMisses.slice(0, 8)) console.error(`    for (${m.args.join(', ')})   the real answer is ${brief(m.real, 80)}   the code gives ${brief(m.got, 80)}`);
  console.error('A real answer is not changed to fit the code. Either the code (or the reference it was recorded from) is wrong, or the source of these answers is. Nothing was recorded.'); process.exit(1); };
// rows of real answers: [{ "args": [...], "expected": <value> }] or { "args": [...], "throws": true }
function readAnchors(path) {
  const rows = JSON.parse(readFileSync(path, 'utf8')); if (!anchorRowsOk(rows)) die('rdv lock --anchors: a JSON list of { "args": [...], "expected": <the real answer> } (or "throws": true)');
  if (!opt('--cite')) die('rdv lock --anchors needs --cite "<where these real answers come from>". An answer with no source is not evidence.');
  return { inputs: rows.map((r) => r.args), anchors: rows.map((r) => (r.throws ? { throws: true } : { expected: r.expected })) };
}
const classFor = (fallback) => { const c = sourceChoice(opt('--source'), opt('--reference'), fallback); if (!sourceClass(c)) die(`--source: one of ${SOURCE_CLASS_NAMES.join(', ')}`); if (sourceClass(c).outside && !(opt('--cite') ?? opt('--reference'))) die(`--source ${c} needs --cite "<what it is and where it came from>": a strong source is named, or it is not one.`); return c; };

// more recorded answers for an existing lock. Answers are only ever ADDED here: if a recorded answer would change, it refuses.
function readInputs(path) { let text; try { text = readFileSync(path, 'utf8'); } catch { die(`rdv lock: there is no inputs file at ${path}`); }
  try { return JSON.parse(text); } catch (e) { die(`rdv lock: ${path} is not JSON that can be read (${String(e.message).split('\n')[0]}). The inputs file is a JSON list of argument lists, e.g. [[2024], [2025]]`); } }
async function addInputs(root, unit, inputsPath, anchorsPath = null) {
  // --api again: it is recorded from the document as it is now, so the document having moved on is not what stops this
  let apiAgain = null; if (opt('--api')) { const obs0 = observedOf(root, unit); if (!obs0.outside.includes('fetch')) die(`${readLock(root, unit).export} was not locked with fetch stood in for.`, 1); apiAgain = apiFromFlags(root); OUTSIDE_EXTRA.set(unit, { ...obs0, api: apiAgain.cfg }); }
  const before = await gradeUnit(root, unit); if (before.state !== 'ok') die(`${before.lock.export} is in STOP. New inputs are only added to a lock that matches.`, 1);
  const dir = unitDir(root, unit); const old = readJson(join(dir, 'oracles', `${unit}.json`)); const lock0 = before.lock;
  const sig = parseSig(old.sig); const fixed = sig.args.filter((a) => !a.rest).length; const pad = (a) => (a.length < fixed ? [...a, ...Array.from({ length: fixed - a.length }, () => ({ __t: 'undef' }))] : a);
  const batches = readBatches(root, unit); let id = Math.max(0, ...batches.map((b) => b.id)); let added = 0; const after = lock0.verified ? { afterBuild: true } : {};
  // rdv lock <name> --forget <inputs.json> --reason "<why>": recorded inputs that should not have been kept are taken out, by name, and
  // every answer is recorded again from what is left. It is for an input that is no evidence a person can use (rederive's own hunkLines
  // held ten answers of a million numbers each, 30 MB apiece), never for an answer someone would rather not see: the reason is kept.
  // what comes of it (the refusal and its exit status, or the line that says what was forgotten) is the word forgetOutcome; reading the file and taking the inputs out stay here
  let forgotten = 0, forgetWhy = null; if (opt('--forget')) { const why = opt('--reason'); forgetWhy = why;
    let gone = null, parseError = null; try { gone = JSON.parse(readFileSync(opt('--forget'), 'utf8')); } catch (e) { parseError = String(e.message); }
    const lists = Array.isArray(gone) && gone.every(Array.isArray);
    if (lists) { const keys = new Set(gone.map((x) => JSON.stringify(pad(x)))); for (const b of batches) { const kept = (b.inputs ?? []).map((x, k) => [x, k]).filter(([x]) => !keys.has(JSON.stringify(x))); if (kept.length === b.inputs.length) continue; forgotten += b.inputs.length - kept.length; if (b.anchors) b.anchors = kept.map(([, k]) => b.anchors[k]); b.inputs = kept.map(([x]) => x); }
      for (let k = batches.length - 1; k >= 0; k--) if (!batches[k].inputs.length) batches.splice(k, 1); }
    const out = forgetOutcome({ name: lock0.export, reasonOk: forgetReasonOk(why), why: String(why ?? '').trim(), file: opt('--forget'), parseError, lists, forgotten, left: batches.length });
    if (out.refusal !== null) die(out.refusal, out.exit); console.log(out.says); }
  if (inputsPath) { const obs0 = observedOf(root, unit); const obsOut = obs0.outside; let extra = obs0, apiReplies = null;
    if (apiAgain) { apiReplies = apiAgain.replies; extra = { ...obs0, api: apiAgain.cfg }; }
    const more = obsOut.length ? rowsWithReplies(expandOutsideRows(root, extra, readInputs(inputsPath), apiReplies), parseSig(readJson(join(unitDir(root, unit), 'oracles', `${unit}.json`)).sig).args.length - 1) : readInputs(inputsPath); if (!Array.isArray(more) || !more.every(Array.isArray)) die('rdv lock: the inputs file is a JSON list of argument lists, e.g. [[2024], [2025]]');
    // before it is built, more inputs run the same reference; afterwards the only thing to run is the code itself
    const cls = classFor(recordedOnly(lock0) ? batches[0].class : 'self'); added += more.length;
    batches.push({ id: ++id, class: cls, cite: batchCite(opt('--cite'), opt('--reference'), cls, lock0.source, batches[0].cite), at: today(), ...after, inputs: more.map(pad) }); }
  if (anchorsPath) { const a = readAnchors(anchorsPath); added += a.inputs.length; batches.push({ id: ++id, class: 'anchor', cite: opt('--cite'), at: today(), ...after, inputs: a.inputs.map(pad), anchors: a.anchors }); }
  const flat = flatten(batches);
  let cap; try { cap = await capture(await loadFn(root, lock0), sig, flat.inputs, flat.tags, flat.anchors); } catch (e) { die(`Cannot add: ${e.message}`, 1); }
  refuseAnchors(cap, lock0.export);
  const about = explain(readFileSync(join(dir, 'sir', `${unit}.sir`), 'utf8')).sections.find((x) => x.id === 'what')?.items[0]?.text;
  const lock = exactLock({ ...lock0, sources: sourceMeta(batches), setAside: cap.aside, seams: cap.seams, state: cap.state, clock: cap.clockSensitive ? new Date(CLOCK).toISOString() : null, strength: undefined, ...(lock0.from ? { from: { ...lock0.from, added: (lock0.from.added ?? 0) + added } } : {}), ...(forgotten ? { forgotten: [...(Array.isArray(lock0.extra?.forgotten) ? lock0.extra.forgotten : []), { at: today(), inputs: forgotten, reason: forgetWhy.trim() }] } : {}) });
  writeUnit(root, unit, { lock, sigText: old.sig, about, cap }); writeBatches(root, unit, batches);
  if (wantStrength(root)) await refreshStrength(root, unit);
  const now = await gradeUnit(root, unit); console.log(`${lock.export}: ${before.total} -> ${now.total} recorded answers.\n`); console.log(receiptText(root, unit, now));
}

async function cmdLock() {
  const [file, exp] = positional(); const inputsPath = opt('--inputs'); const fromUnit = opt('--from'); const anchorsPath = opt('--anchors');
  // a method is held under a name of its own (Cart.total as cartTotal) unless one was given
  if (exp && /^[A-Za-z_$][\w$]*\.[A-Za-z_$][\w$]*$/.test(exp) && !opt('--as') && !opt('--name')) { const [c, m] = exp.split('.'); argv.push('--as', c[0].toLowerCase() + c.slice(1) + m[0].toUpperCase() + m.slice(1)); }
  const usage = 'usage: rdv lock <file> <function> --inputs <inputs.json>      hold a working function to what it does now\n       rdv lock <name> --inputs <more.json>                 more recorded answers for one already locked\n       options: --from <lockedParent> (inputs from the real calls a locked function makes)  --about "<one line>"  --sig "<name(arg: type) -> type>"';
  // THE FLOW IS A PLAN. What the command was given is gathered once; the word lockPlan answers the refusal that stops it or the steps it takes,
  // in order, and each step is one of the small functions below. A step that finds the work is already done answers 'done'. Which options do
  // not go together is the word lockFlagsRefusal.
  const cwdRoot = file ? (opt('--root') ? real(opt('--root')) : findRoot()) : null; const rulesPath = opt('--rules');
  const named = file && !exp ? findUnit(cwdRoot, file) : null;   // one name: these are more inputs for a function that is already locked
  const todo = lockPlan({ file: file || null, exp: exp || null, usage, flagsRefusal: lockFlagsRefusal(opt('--name'), opt('--as'), rulesPath), held: named ?? null, fileExists: Boolean(file) && existsSync(file), more: Boolean(inputsPath || fromUnit || anchorsPath) });
  if (todo.refusal !== null) die(todo.refusal);
  let root = null, doc = null, rules = null, lang = '', byHand = [];   // what the steps hand on to each other
  const STEPS = {
  moreForLocked: async () => {
  { const unit = named;
    const next = alreadyLocked({ name: readLock(cwdRoot, unit).export, byName: true, arg: file, rules: Boolean(rulesPath), more: Boolean(inputsPath || anchorsPath || opt('--forget')) });   // what is done about a function already locked is the word alreadyLocked
    if (next.attach) await attachRules(cwdRoot, unit, rulesPath, next.then === 'stop'); if (next.then === 'stop') return; if (next.then === 'refuse') die(next.says, 1); return addInputs(cwdRoot, unit, inputsPath, anchorsPath); }
  },
  settleContract: async () => {
  // answers recorded from a reference belong to THIS project, wherever the reference happens to live (usually a throwaway folder)
  root = opt('--root') ? real(opt('--root')) : opt('--name') ? cwdRoot : findRoot(dirname(real(file)));
  doc = rulesPath ? readRulesDoc(rulesPath) : null; rules = doc?.rules ?? null; if (rules && !rules.length) die('rdv lock: the rules file has no rules. Write one plain sentence per line, or R1 R2 … lines.');
  lang = sourceLang(isGo(file), isDart(file), extname(file));
  // a Dart function says its own types: the SIG is read from the declaration, and typed by hand only where that cannot be done.
  // Whether a signature must be given, and what is said when it is not, is the word sigRefusal.
  { const given = Boolean(opt('--sig') || opt('--rules')); let unread = null;
    if (lang === 'dart' && !given) { try { declareDartEnums(root, real(file), exp); argv.push('--sig', dartSigAt(real(file), exp, snake(exp))); } catch (e) { unread = String(e.message); } }
    const refused = sigRefusal({ lang, given, name: exp, snake: snake(exp), unread }); if (refused !== null) die(refused, 2); }
  if (opt('--outside')) { OUTSIDE_SPECS = outsideSpecs(root, opt('--outside')); if (!OUTSIDE_SPECS.length) die('rdv lock --outside: name what is stood in for: a file of the project (./src/db.js), a package (pg), or fetch; several with commas.'); }
  let apiReplies = null;
  if (opt('--schema')) { if (!OUTSIDE_SPECS) die('rdv lock --schema: name the module the queries go through as well, so it is stood in for: --outside ./src/db.js (or the package: --outside pg)'); LOCK_EXTRA.sql = await sqlFromFlags(root); }
  if (opt('--api')) { const a = apiFromFlags(root); LOCK_EXTRA.api = a.cfg; apiReplies = a.replies; OUTSIDE_SPECS = [...new Set([...(OUTSIDE_SPECS ?? []), 'fetch'])]; }
  byHand = inputsPath ? readInputs(inputsPath) : []; if (OUTSIDE_SPECS) byHand = rowsWithReplies(expandOutsideRows(root, LOCK_EXTRA, byHand, apiReplies), (paramsOf(real(file), lang, exp) ?? []).length); if (!Array.isArray(byHand) || !byHand.every(Array.isArray)) die('rdv lock: the inputs file is a JSON list of argument lists, e.g. [[2024], [2025]]');
  },
  lockedAgain: async () => {
  { const already = listUnits(root).find((u) => readLock(root, u).source === relative(root, real(file)) && (readLock(root, u).symbol ?? readLock(root, u).export) === exp);   // locking it again with inputs is adding to it
    if (already) { const next = alreadyLocked({ name: exp, byName: false, arg: exp, rules: Boolean(rulesPath), more: Boolean(inputsPath || anchorsPath || opt('--forget')) });
      if (next.attach) await attachRules(root, already, rulesPath, next.then === 'stop'); if (next.then === 'stop') return 'done'; if (next.then === 'refuse') die(next.says, 1); await addInputs(root, already, inputsPath, anchorsPath); return 'done'; } }
  },
  lockNew: async () => {
  // one thing after another, each a small step over what the ones before it found
  let traced = null, parent, outside, batches, inputs, rs, sigText, sig, flat, unit, lock, cap, reserved;
  const NEW = {
  trace: async () => {
  parent = fromUnit ? findUnit(root, fromUnit) : null;
  // whether it can be locked from the calls its parent makes is the word fromRefusal
  if (fromUnit) { let traceError = null; if (parent) { try { traced = await traceCalls(root, parent, file, exp); } catch (e) { traceError = String(e.message); } }
    const refused = fromRefusal({ from: fromUnit, exp, found: Boolean(parent), locked: parent ? '' : lockedNames(root), traceError, calls: traced ? traced.calls.length : 0, parentExport: traced ? String(traced.parent.export) : '' });
    if (refused !== null) die(refused, 1); }
  },
  batches: () => {
  outside = anchorsPath ? readAnchors(anchorsPath) : null;
  // each group of inputs is a source. An existing implementation or real answers are evidence from outside and must be named;
  // a function written for this (the default whenever --name is given without --reference) is not, and says so.
  batches = []; let bid = 0;
  if (traced) batches.push({ id: ++bid, class: 'self', cite: `the calls ${traced.parent.export} made over its own recorded inputs`, at: today(), inputs: traced.calls });
  if (byHand.length) { const cls = classFor(opt('--name') ? 'derived' : 'self');
    batches.push({ id: ++bid, class: cls, cite: inputsCite(opt('--reference') ?? null, Boolean(outside), opt('--cite') ?? null, cls === 'self', relative(root, real(file))), at: today(), inputs: byHand }); }   // the word inputsCite: where these inputs are said to come from
  if (outside) batches.push({ id: ++bid, class: 'anchor', cite: opt('--cite'), at: today(), inputs: outside.inputs, anchors: outside.anchors });
  inputs = flatten(batches).inputs;
  },
  signature: () => {
  rs = resolveSig(root, opt('--sig') ?? (doc?.sig ? doc.sig.replace(/^[A-Za-z_][\w]*/, snake(opt('--as') ?? exp)) : null) ?? (doc?.untypedSig ?? inferSig(real(file), lang, exp, inputs)).replace(/^[A-Za-z_][\w]*/, snake(opt('--name') ?? opt('--as') ?? exp)));   // an untyped SIG in the contract is still untyped (the debt stands), but its argument names are the ones the rules speak of
  sigText = rs.expanded;
  try { sig = parseSig(sigText); } catch (e) { die(`rdv lock: ${e.message}`); }
  // a call that leaves trailing arguments off is the same call with them missing: fill them in rather than set the input aside
  { const fixed = sig.args.filter((a) => !a.rest).length; for (const b of batches) b.inputs = b.inputs.map((a) => (Array.isArray(a) && a.length < fixed ? [...a, ...Array.from({ length: fixed - a.length }, () => ({ __t: 'undef' }))] : a)); }
  flat = flatten(batches); inputs = flat.inputs;
  unit = snake(sig.name ?? exp);
  if (existsSync(join(unitDir(root, unit), 'lock.json'))) die(`Something else is already locked under the name ${unit} (${readLock(root, unit).source}). Give this one its own name: --sig "<otherName>(…) -> …"`, 1);
  const held = lockNames(exp, opt('--name') ?? null, opt('--as') ?? null, opt('--reference') ?? null, relative(root, real(file)));   // the word lockNames: the name it is held as, and the exported symbol and reference where they differ
  lock = exactLock({ unit, source: relative(root, real(file)), export: held.export, symbol: held.symbol, reference: held.reference, lang, lockedAt: today(), git: gitHead(root), relocks: [], sigInferred: !opt('--sig') && !doc?.sig });
  if (OUTSIDE_SPECS) { OUTSIDE_NEW.set(unit, OUTSIDE_SPECS); OUTSIDE_EXTRA.set(unit, LOCK_EXTRA); }
  },
  capture: async () => {
  try { cap = await capture(await loadFn(root, lock, sigText, true), sig, flat.inputs, flat.tags, flat.anchors); } catch (e) {
    // refused for not being steady: say what it reaches, read from its text, and how such a function is held
    let hint = ''; if (/randomness or outside state/.test(String(e.message)) && !OUTSIDE_SPECS) { const r = reachOfFunction(root, real(file), exp).filter((x) => x.kind !== 'files'); if (r.length) hint = `\nIts text reaches ${r.map((x) => `${x.kind} (${x.by})`).join('; ')}. A function that talks to the outside is locked with the outside stood in for: add --outside <the module it goes through, a package, or fetch> and give each input its replies (rdv --help --all).`; }
    die(`Cannot lock ${exp}: ${e.message}${hint}`, 1); }
  refuseAnchors(cap, exp); lock.sources = sourceMeta(batches);
  // a call held in the JavaScript form because an ARGUMENT is a reserved shape does fit the signature (the value is a map; only
  // its carriage differs), so it is not evidence of a wrong signature: a word whose whole job is those shapes is mostly such calls
  reserved = cap.outside.filter((o) => /^an argument is a reserved shape/.test(o.why ?? '')).reduce((n, o) => n + o.n, 0);
  // a word whose job is values only this language has says so in its contract (SCOPE host-only <lang>: <why>); then most of its calls being outside the signature's types is what it said, not a wrong signature
  // whether the contract's host-only language is this one (hostFits), whether the inputs fit the signature given (lockFitRefusal), and whether there are enough answers to hold it (lockFewRefusal) are words
  },
  fit: () => {
  const host = hostOnly(doc?.dirs ?? []); const fits = hostFits(host ? host.lang : null, lang);
  // the four refusals tried in order on what was captured (another host language, inputs that do not fit, too few answers, too many set aside) are the word lockAnswersRefusal
  { const dom = domainOf(sig, cap.shared); const recorded = cap.shared.length + cap.ext.length;
    const refused = lockAnswersRefusal({ name: exp, fits, hostLang: host ? String(host.lang) : '', lang,
      fit: { name: exp, sigInferred: lock.sigInferred, hostHere: fits === 'here', shared: cap.shared.length, ext: cap.ext.length, reserved, total: inputs.length, why: cap.outside?.[0]?.why ?? null, lang },
      few: { name: exp, recorded, all: dom ? dom.all : null, missing: dom ? dom.missing.map((r) => JSON.stringify(r)) : [], asideWhy: cap.aside[0]?.why ?? null },
      aside: cap.aside.length, recorded, total: inputs.length, asideWhy: cap.aside.length ? String(cap.aside[0].why) : '' });
    if (refused !== null) die(refused, 1); }
  },
  write: async () => {
  lock.setAside = cap.aside; lock.clock = cap.clockSensitive ? new Date(CLOCK).toISOString() : null; lock.seams = cap.seams; lock.state = cap.state;
  if (traced) lock.from = { unit: parent, word: traced.parent.export, calls: traced.calls.length, added: byHand.length };
  if (rules) { lock.rules = rules; lock.contract = contractOf(doc); lock.rulesFile = rulesRef(root, rulesPath); lock.authored = true; }
  if (rs.named) { lock.sigNamed = rs.named; lock.types = rs.types; }
  const { validation } = writeUnit(root, unit, { lock, sigText, about: opt('--about'), cap, authored: doc?.text ?? null });   // a draft's first rule says what it is for
  if (rules && !validation.ok) { rmSync(unitDir(root, unit), { recursive: true, force: true }); writeFileSync(real(rulesPath), doc.text); writeDictionary(root); rulesRefused(validation); }
  writeBatches(root, unit, batches);
  if (!validation.ok) console.error(`note: the contract has ${validation.errors.length} validator finding(s): ${validation.errors.map((e) => e.code).join(', ')}`);
  if (wantStrength(root)) await refreshStrength(root, unit);
  console.log(receiptText(root, unit, await gradeUnit(root, unit)));
  },
  };
  for (const part of ['trace', 'batches', 'signature', 'capture', 'fit', 'write']) await NEW[part]();
  },
  };
  for (const step of todo.steps) if (await STEPS[step]() === 'done') break;
}

function rulesRefused(validation) {
  console.error('The rules cannot go into the contract as written:'); for (const e of validation.errors) console.error(`  ${e.code}${e.line ? ` (line ${e.line})` : ''}: ${e.msg}`);
  console.error('A rule says what the function does, in words. It is not code, and it names no language feature.'); process.exit(1);
}
// Written rules for a function that is already held: a locked function becomes a draft, and a draft's rules are replaced. A
// build graded against the old rules no longer stands, so it is dropped; the recorded answers do not move.
async function attachRules(root, unit, rulesPath, print) {
  // WHAT IS DONE NEXT is the word attachNext, asked again after the rules file and after the signatures have been read: refuse, read, or go
  // on by writing the contract in beside the answers as recorded (rewrite) or by recording them again under the contract's signature (retype).
  const old = readLock(root, unit); let doc = null, rules = [], recorded = null, rs = null;
  const dir = unitDir(root, unit); const files = [null, join(dir, 'sir', `${unit}.sir`), join(dir, 'oracles', `${unit}.json`)];
  const known = { name: old.export, recordedOnly: recordedOnly(old), acceptedBy: old.accepted?.by ?? null, acceptedAt: old.accepted?.at ?? null, read: false, rules: 0, sig: null, recorded: null };
  const MORE = { readRules: () => { doc = readRulesDoc(rulesPath); rules = doc.rules; known.read = true; known.rules = rules.length; },
    readSig: () => { recorded = readJson(files[2]).sig; rs = doc.sig ? resolveSig(root, doc.sig.replace(/^[A-Za-z_][\w]*/, unit)) : null; known.recorded = recorded; known.sig = rs?.expanded ?? null; } };
  let todo = attachNext(known); while (MORE[todo.step]) { MORE[todo.step](); todo = attachNext(known); }
  if (todo.step === 'refuse') die(todo.says, todo.exit);
  const given = Buffer.from(doc.text); const restore = snapshotUnit(root, unit, old); const putBack = () => { restore(); writeFileSync(real(rulesPath), given); };
  // what a build was made from: the rules, the envelope and the other directives. Recording the same contract again changes nothing and
  // voids nothing (it used to drop the build: three of rederive's own words lost theirs to a re-record of unchanged rules).
  const restOf = (c) => sortedJson({ envelope: c?.envelope ?? null, dirs: c?.dirs ?? [] }); const restSame = restOf(contractOf(doc)) === restOf(old.contract);
  const change = rulesChange(Boolean(old.verified) && restSame, old.rules ?? [], rules);   // the word rulesChange: the same rules, or every earlier rule word for word with only answers to points added, or a change
  const onlyEarned = change !== 'changed';
  const next = exactLock({ ...old, rules, contract: contractOf(doc), rulesFile: rulesRef(root, rulesPath), authored: true, ...(onlyEarned ? {} : { verified: undefined, challenges: undefined, audits: undefined, points: retirePassPoints(old.points) }) });   // an audit compared the OLD contract with the code: it says nothing about a contract whose rules or tables have changed
  const newSig = rs?.expanded ?? null; let validation, retyped = null;
  if (rs) { next.sigNamed = rs.named ?? undefined; next.types = rs.named ? rs.types : undefined; }
  if (todo.step === 'retype') {
    let sig; try { sig = parseSig(newSig); } catch (e) { die(`The SIG line is not a signature: ${e.message}`, 2); }
    if ((await gradeUnit(root, unit)).state === 'changed') die(`${old.export} no longer gives its recorded answers (run rdv). Settle that before giving it a new SIG.`, 1);
    const flat = flatten(readBatches(root, unit)); let cap; try { cap = await capture(await loadFn(root, old), sig, flat.inputs, flat.tags, flat.anchors); } catch (e) { die(`${old.export} cannot be recorded under that SIG: ${e.message}`, 1); }
    const fit = cap.shared.length + cap.ext.length;
    // a signature most of the recorded calls do not fit is the wrong signature, or the wrong calls: say so, do not quietly hold them as JavaScript only
    { const refused = sigRefitRefusal({ shared: cap.shared.length, ext: cap.ext.length, aside: cap.aside.length, total: flat.inputs.length, outsideWhy: cap.outside?.[0]?.why ?? null, asideWhy: cap.aside[0]?.why ?? null }); if (refused !== null) die(refused, 1); }   // the word sigRefitRefusal
    const about = explain(readFileSync(files[1], 'utf8')).sections.find((x) => x.id === 'what')?.items[0]?.text;
    ({ validation } = writeUnit(root, unit, { lock: exactLock({ ...next, sigInferred: false, setAside: cap.aside, seams: cap.seams, state: cap.state, strength: undefined }), sigText: newSig, about, cap, authored: doc.text })); retyped = { fit, of: flat.inputs.length };
  } else ({ validation } = rewriteContract(root, unit, next, doc.text));
  if (!validation.ok) { putBack(); rulesRefused(validation); }
  if (print) { const now = readLock(root, unit); const debt = contractDebt(root, unit, now);
    console.log(rulesWrittenText({ count: rules.length, name: old.export, built: Boolean(old.verified), change, retyped }));
    console.log(receiptText(root, unit, await gradeUnit(root, unit)).split('\n').slice(0, 3).join('\n'));
    if (debt.length) { console.log(`  Contract debt (${debt.length}), to clear before it is hardened:`); for (const d of debt) console.log(`    - ${d}`); } }
}

async function cmdRelock() {
  const [named] = positional(); const root = opt('--root') ? real(opt('--root')) : findRoot(); const unit = findUnit(root, named);
  if (!unit) die(`usage: rdv relock <name> [--accept --reason "<why>"]   locked: ${lockedNames(root)}`);
  const before = await gradeUnit(root, unit); const lock = before.lock;
  if (before.state === 'ok') { console.log(`${lock.export} still matches its lock. Nothing to record.`); return; }
  if (before.state !== 'changed') die(stopText(before), 1);
  console.log(`${lock.export}: ${before.missCount} of ${before.total} recorded answers would change.`);
  for (const m of before.misses) console.log(`    ${call(lock, m.args)}\n        was  ${m.expected}\n        now  ${m.got}`);
  // the rest by input and old answer, so the whole change can be judged, not only its first few lines
  const rest = (before.allMisses ?? []).slice(before.misses.length); for (const m of rest.slice(0, 60)) console.log(`    ${call(lock, m.args)}\n        was  ${brief(m.expected, 110)}`);
  if (rest.length > 60) console.log(`    …and ${rest.length - 60} more`);
  const reason = (opt('--reason') ?? '').trim();
  const ruled = lock.rules.length > 0;
  if (!flag('--accept')) { console.log(relockNotRecorded(lock.export, ruled, lock.rulesFile?.path ?? null)); process.exit(1); }
  if (!reason || reason.startsWith('--')) die(`rdv relock --accept needs --reason "<the person's own words for the change>". It stays on the receipt.`, 2);
  let newRules = null, newDoc = null;
  if (ruled) {   // the spec moves with the behaviour, in the same command, or nothing is recorded
    const rp = opt('--rules');   // whether the rules have moved with the behaviour is three words: relockRulesRefusal before the new rules are read, rulesUnmoved once they are
    const refused = relockRulesRefusal({ name: lock.export, ruled, rulesArg: rp ?? null, rulesFile: lock.rulesFile?.path ?? null, changed: before.missCount, accepted: lock.accepted ? { by: lock.accepted.by, at: lock.accepted.at } : null }); if (refused !== null) die(refused, 1);
    newDoc = readRulesDoc(rp); newRules = newDoc.rules;
    if (rulesUnmoved(newRules, lock.rules, digestOfText(newDoc.text), lock.rulesFile?.digest ?? null)) die(`${rp} holds the rules ${lock.export} already has, word for word, but ${before.missCount} of its answers changed. Change or add the rule that covers those answers, then run this again.`, 1);
    { const restore = snapshotUnit(root, unit, lock); const { validation } = rewriteContract(root, unit, exactLock({ ...lock, rules: newRules, contract: contractOf(newDoc), authored: true }), newDoc.text); restore(); writeFileSync(real(rp), newDoc.text);   // try the new contract against the validator before anything is recorded
      if (!validation.ok) rulesRefused(validation); }
  }
  const dir = unitDir(root, unit); const old = readJson(join(dir, 'oracles', `${unit}.json`));
  let batches = readBatches(root, unit); let flat = flatten(batches); const fnNow = await loadFn(root, lock); const sigOld = parseSig(old.sig);
  let cap; try { cap = await capture(fnNow, sigOld, flat.inputs, flat.tags, flat.anchors); } catch (e) { die(`Cannot relock: ${e.message}`, 1); }
  refuseAnchors(cap, lock.export);
  { // the answers that changed no longer come from where they did: their source is now the person's decision, in their words
    const was = new Map(); const { visible, heldBack } = allCases(root, unit); for (const c of [...visible, ...heldBack]) was.set(JSON.stringify(c.args), JSON.stringify(c.expected?.t === 'throw' ? 'throw' : c.expected));
    const codeWas = new Map(observedOf(root, unit).throws.map((t) => [JSON.stringify(t.args), JSON.stringify(t.code ?? null)])); const recoded = new Set(cap.throws.filter((t) => codeWas.has(JSON.stringify(t.args)) && codeWas.get(JSON.stringify(t.args)) !== JSON.stringify(t.code)).map((t) => t.name));
    const moved = [...cap.shared, ...cap.ext].filter((c) => recoded.has(c.name) || was.get(JSON.stringify(c.args)) !== JSON.stringify(c.expected?.t === 'throw' ? 'throw' : c.expected)).map((c) => flat.origin[Number(c.name.slice(1))]);
    if (moved.length) { const id = Math.max(0, ...batches.map((b) => b.id)) + 1; const taken = new Map(); for (const m of moved) (taken.get(m.id) ?? taken.set(m.id, new Set()).get(m.id)).add(m.k);
      const ruling = { id, class: 'ruling', cite: reason, at: today(), ...(lock.verified ? { afterBuild: true } : {}), inputs: [] };
      batches = batches.map((b) => { const t = taken.get(b.id); if (!t) return b; ruling.inputs.push(...b.inputs.filter((_, k) => t.has(k))); return { ...b, inputs: b.inputs.filter((_, k) => !t.has(k)), ...(b.anchors ? { anchors: b.anchors.filter((_, k) => !t.has(k)) } : {}) }; }).filter((b) => b.inputs.length);
      batches.push(ruling); flat = flatten(batches); cap = await capture(fnNow, sigOld, flat.inputs, flat.tags, flat.anchors); } }
  const about = explain(readFileSync(join(dir, 'sir', `${unit}.sir`), 'utf8')).sections.find((s) => s.id === 'what')?.items[0]?.text;
  const next = exactLock({ ...lock, ...(newRules ? { rules: newRules, contract: contractOf(newDoc), rulesFile: rulesRef(root, opt('--rules')), authored: true } : {}), sources: sourceMeta(batches), git: gitHead(root), setAside: cap.aside, seams: cap.seams, state: cap.state, clock: cap.clockSensitive ? new Date(CLOCK).toISOString() : null, relocks: [...lock.relocks, { at: today(), changed: before.missCount, of: before.total, from: old.canonicalSha256.slice(0, 12), reason: opt('--reason') ?? null }] });
  writeUnit(root, unit, { lock: next, sigText: old.sig, about, cap, authored: newDoc?.text ?? null }); writeBatches(root, unit, batches);
  if (wantStrength(root)) await refreshStrength(root, unit);
  console.log('\nRecorded.\n' + receiptText(root, unit, await gradeUnit(root, unit)));
}

// rdv strength, as steps: the words strengthStart and strengthSaid say which of these run
const STRENGTH_SAY = {
  sayInStop: ({ lock }) => console.log(`${lock.export}: in STOP, so its strength cannot be measured. Run rdv.`),
  sayNotMeasured: ({ lock }) => console.log(`${lock.export}: could not be measured.`),
  sayScore: ({ lock, st, base }) => console.log(strengthReport(lock.export, st.caught, st.total, base.total, st.hung || 0)),
  sayNothingToBreak: () => console.log('  There was nothing in its body to break (it only calls other things).'),
  sayMissed: ({ lock, st }) => { console.log('  Not caught. An edit like each of these would slip past the lock:'); for (const x of st.missed) console.log(`    line ${x.line}: ${x.what}\n        ${brief(x.text, 110)}`);
      console.log(`  To strengthen it, add inputs that make those lines matter: rdv lock ${lock.export} --inputs <file>\n  Some of these may be changes that truly make no difference; say so rather than chase them.`); },
};
const strengthOf = async (root, u, named) => { const base = await gradeUnit(root, u); const lock = base.lock; const st = base.state === 'ok' ? await refreshStrength(root, u) : null;
  await runSteps(STRENGTH_SAY, strengthSaid({ ok: base.state === 'ok', measured: Boolean(st), named, total: st?.total ?? 0, missed: st?.missed.length ?? 0 }), { lock, st, base }); };
const STRENGTH_STEPS = {
  refuseUnknown: (c) => die(`nothing called ${c.one} is locked. locked: ${lockedNames(c.root)}`),
  measureOne: (c) => strengthOf(c.root, c.unit, true),
  measureAll: async (c) => { for (const u of listUnits(c.root)) await strengthOf(c.root, u, false); },
};
async function cmdStrength() {   // older spelling: a lock measures this itself now, and `rdv show <name>` prints it
  const root = opt('--root') ? real(opt('--root')) : findRoot(); const [one] = positional(); const unit = one ? findUnit(root, one) : null;
  await runSteps(STRENGTH_STEPS, strengthStart(one || null, Boolean(unit)), { root, one, unit });
}

// `rdv reach`: WHAT TOUCHES THE OUTSIDE, AND WHETHER IT IS HELD. Read from the text of the project's own files (cli/locks/reach.mjs),
// never by running them. The functions that handle secrets, open connections, start programs or define routes come first, the
// ones nobody holds before the ones somebody does: care is easy to give where recording answers is cheap, and this is the list
// of where it is not cheap and matters most.
const isSourceFile = (p) => /\.(?:[cm]?[jt]s|[jt]sx)$/.test(p) && !/\.d\.[cm]?ts$/.test(p) && !/(^|[\\/])(node_modules|dist|build|out|coverage|\.next)[\\/]/.test(p);
const isTestFile = (rel) => /(^|\/)(__tests__|tests?|spec|e2e|fixtures?|__mocks__)\//.test(rel) || /\.(test|spec)\.[cm]?[jt]sx?$/.test(rel);
function reachOfProject(root) {
  const files = (projectFiles(root) ?? filesUnder(root)).filter(isSourceFile); const facts = new Map();
  for (const file of files) { let js = null; try { js = /\.[jt]sx$/.test(file) ? null : sourceJs(file); } catch { /* a file that cannot be read as JavaScript reaches nothing that is known */ } facts.set(file, js === null ? null : fileFacts(js)); }
  const resolveLocal = (from, spec) => { if (/^node:/.test(spec)) return null; const dir = dirname(from); let hit = null;
    if (spec.startsWith('.') || spec.startsWith('/')) hit = firstExisting(resolve(dir, spec));
    else for (const a of aliasesFor(dir)) { if (a.wild ? spec.startsWith(a.prefix) : spec === a.prefix) { for (const t of a.targets) { hit = firstExisting(a.wild ? join(t, spec.slice(a.prefix.length)) : t); if (hit) break; } if (hit) break; } }
    return hit && facts.has(hit) ? hit : null; };
  return { files, facts, reachOf: projectReach(facts, resolveLocal) };
}
/** One function's reach, by its file and name; [] when the file cannot be read. */
function reachOfFunction(root, file, name) { try { const p = reachOfProject(root); return p.reachOf(real(file), name); } catch { return []; } }
function cmdReach() {
  const [named] = positional(); const root = opt('--root') ? real(opt('--root')) : findRoot(); const p = reachOfProject(root);
  const units = listUnits(root).map((u) => { const l = readLock(root, u); return { unit: u, source: l.source, symbol: l.symbol ?? l.export, name: l.export }; });
  const rows = [];
  for (const file of p.files) { const f = p.facts.get(file); if (!f) continue; const rel = relative(root, file).split(sep).join('/'); if (isTestFile(rel) && !flag('--tests')) continue;
    for (const [name, t] of Object.entries(f.things)) {
      const cls = name.includes('.') ? name.split('.')[0] : null; if (!t.fn || !(f.exported.includes(name) || (cls && f.exported.includes(cls)))) continue;
      const reach = p.reachOf(file, name); const held = units.find((u) => u.source === rel && u.symbol === name) ?? null;
      if (!reach.length && !flag('--all')) continue;
      rows.push({ name, file: rel, reach, strong: isStrong(reach), held: held ? held.name : null, stoodIn: held ? observedOf(root, held.unit).outside : [] }); }
    // a file that does something when it is loaded and exports nothing to hold (a server's entry file) is still said
    const loaded = p.reachOf(file, null); if (isStrong(loaded) && !rows.some((r) => r.file === rel)) rows.push({ name: '(when loaded)', file: rel, reach: loaded, strong: false, held: null, stoodIn: [], loadOnly: true }); }
  const want = named ? rows.filter((r) => r.name === named || r.held === named || r.file === named.replace(/^\.\//, '') || r.file.startsWith(named.replace(/^\.\//, '').replace(/\/?$/, '/'))) : rows;
  if (flag('--json')) { console.log(JSON.stringify(want, null, 1)); process.exitCode = flag('--strict') && want.some((r) => r.strong && !r.held) ? 1 : 0; return; }
  if (named && !want.length) { console.log(`Nothing named ${named} reaches outside itself, as far as its text shows.`); return; }
  const line = (r) => `    ${r.name.padEnd(Math.min(28, Math.max(...want.map((x) => x.name.length))))}  ${r.file}\n        ${r.reach.length ? r.reach.map((x) => `${x.kind} (${x.by})`).join('; ') : 'nothing outside itself'}${r.stoodIn.length ? `\n        held with ${r.stoodIn.join(', ')} stood in for` : ''}`;
  const groups = [['NOT HELD, and touches ' + STRONG.join(', ').replace(/, ([^,]*)$/, ' or $1') + ':', want.filter((r) => r.strong && !r.held)],
    ['Not held (a database or files only):', want.filter((r) => !r.strong && r.reach.length && !r.held && !r.loadOnly)], ['Files that touch the outside when they are loaded, with nothing exported to hold:', want.filter((r) => r.loadOnly)], ['Held:', want.filter((r) => r.held && r.reach.length)],
    ['Reaches nothing outside itself:', want.filter((r) => !r.reach.length)]];
  console.log(`What reaches outside, read from the text of ${p.files.length} file(s): ${want.filter((r) => r.reach.length).length} exported function(s).\n`);
  for (const [title, list] of groups) if (list.length) console.log(`  ${title}\n${list.map(line).join('\n')}\n`);
  const open = want.filter((r) => r.strong && !r.held);
  console.log(open.length ? `${open.length} function(s) touch the outside and nothing holds them. To hold one with the outside stood in for: rdv lock <file> <function> --inputs <file> --outside <the module it goes through, a package, or fetch>` : 'Every function that touches credentials, the network, another program or a route is held.');
  console.log('Read from the text: a name that is used counts, whether or not the call is ever made, and what is built at run time is not seen.');
  if (flag('--strict') && open.length) process.exitCode = 1;
}

// `rdv deny` and `rdv denials`: A "NO" THAT OUTLIVES THE SESSION (cli/locks/denials.mjs). The person's correction is written into
// the project with their words and something that checks it; every session is shown it, the edit hook refuses what breaks it,
// and `rdv denials` checks the whole project. Only a person's words record one, and only a person's words lift one.
const denialsPath = (root) => join(root, '.rederive', 'denials.json');
const writeDenials = (root, list) => { mkdirSync(join(root, '.rederive'), { recursive: true }); writeFileSync(denialsPath(root), JSON.stringify({ denials: list }, null, 1) + '\n'); };
const readDenialsOr = (root) => { try { return readDenials(root); } catch (e) { die(String(e.message), 1); } };
function cmdDeny() {
  const root = opt('--root') ? real(opt('--root')) : findRoot(); const list = readDenialsOr(root); const reason = (opt('--reason') ?? '').trim();
  if (opt('--lift')) { const d = list.find((x) => x.id === opt('--lift') && !x.lifted); if (!d) die(`rdv deny --lift: no standing denial ${opt('--lift')}. Standing: ${standingDenials(list).map((x) => x.id).join(', ') || 'none'}`, 1);
    if (!reason || reason.startsWith('--')) die('rdv deny --lift needs --reason "<the person\'s own words for lifting it>". A denial is lifted by a person, and the reason stays on the record.', 2);
    d.lifted = { at: today(), reason }; writeDenials(root, list); console.log(`Lifted ${d.id}: ${d.rule}\n  why it was lifted: ${reason}\nIt stays on the record, and no longer binds.`); return; }
  const [rule] = positional(); const usage = 'usage: rdv deny "<what must not happen>" --reason "<the person\'s words>"\n         [--forbid <pattern> [--in <paths>] | --protect <paths> | --require-test <file[::name]> | --command "<cmd>"] [--advise]\n       rdv deny --lift <id> --reason "<the person\'s words>"';
  const kind = opt('--forbid') ? 'forbid' : opt('--protect') ? 'protect' : opt('--require-test') ? 'require' : opt('--command') ? 'command' : null;
  const globs = (t) => String(t).split(',').map((x) => x.trim()).filter(Boolean);
  const d = { id: `D${list.length + 1}`, rule: (rule ?? '').trim(), reason: reason.startsWith('--') ? '' : reason, at: today(), kind,
    ...(kind === 'forbid' ? { pattern: opt('--forbid'), ...(opt('--in') ? { in: globs(opt('--in')) } : {}), ...(flag('--comments') ? { comments: true } : {}) } : {}),
    ...(kind === 'protect' ? { paths: globs(opt('--protect')) } : {}), ...(kind === 'require' ? { test: opt('--require-test') } : {}), ...(kind === 'command' ? { run: opt('--command') } : {}), ...(flag('--advise') ? { advise: true } : {}) };
  const refused = denialRefusal(d); if (refused) die(`rdv deny: ${refused}\n${usage}`, 2);
  writeDenials(root, [...list, d]);
  console.log(`Denied (${d.id}): ${d.rule}\n  why: ${d.reason}\n  ${d.advise ? 'advice only: ' : ''}${howChecked(d)}`);
  const now = checkDenials(root, [d]); if (now.length) { console.log(`\nThe project breaks it as it stands, in ${now.length} place(s):`); for (const v of now.slice(0, 12)) console.log(`    ${v.where}: ${v.what}`); if (now.length > 12) console.log(`    …and ${now.length - 12} more`); }
  console.log(`\nIt is in .rederive/denials.json, which belongs in git. Every session here is shown it${kind === 'forbid' || kind === 'protect' ? ', and an edit that breaks it is refused before it lands' : ''}. To see them all checked: rdv denials`);
}
function cmdDenials() {
  const root = opt('--root') ? real(opt('--root')) : findRoot(); const list = readDenialsOr(root); const live = standingDenials(list);
  if (!list.length) { console.log('Nothing is denied in this project. To record a "no" so it outlives this session: rdv deny "<what must not happen>" --reason "<the person\'s words>" --forbid <pattern>'); return; }
  const broken = checkDenials(root, list, { commands: !flag('--quick') }); const by = (id) => broken.filter((v) => v.id === id);
  console.log(`${live.length} denial(s) stand${list.length > live.length ? `, ${list.length - live.length} lifted` : ''}.\n`);
  for (const d of live) { const v = by(d.id); const mark = d.kind === null ? '~ ' : v.length ? (d.advise ? '? ' : '! ') : 'ok';
    console.log(`  ${mark}  ${d.id}  ${d.rule}\n        why: ${d.reason}   (${d.at})\n        ${d.advise ? 'advice only: ' : ''}${howChecked(d)}`);
    for (const x of v.slice(0, 10)) console.log(`          ${x.where}: ${x.what}`); if (v.length > 10) console.log(`          …and ${v.length - 10} more`); }
  for (const d of list.filter((x) => x.lifted)) console.log(`  --  ${d.id}  ${d.rule}\n        lifted ${d.lifted.at}: ${d.lifted.reason}`);
  const hard = broken.filter((v) => !v.advise);
  console.log(hard.length ? `\nBROKEN: ${hard.length} place(s) break a denial that stands. Fix the code. A denial is lifted only by the person: rdv deny --lift <id> --reason "<their words>"` : `\nEvery denial that can be checked holds.${live.some((d) => d.kind === null) ? ' The ones marked ~ have nothing checking them.' : ''}`);
  if (hard.length) process.exitCode = 1;
}
// before an edit lands (the hook's PreToolUse): refuse one that a standing denial rules out
function denyBeforeEdit(payload) {
  const ti = payload.tool_input ?? {}; const file = ti.file_path ?? ti.path ?? ti.notebook_path; if (!file || !['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(payload.tool_name)) return;
  let root, list; try { root = findRoot(dirname(real(file))); list = readDenials(root); } catch (e) { console.error(String(e.message)); process.exit(2); }
  if (!list.length || modeFor(root) === 'off') return; const rel = relative(root, real(file)).split(sep).join('/'); if (rel.startsWith('..')) return;
  // the record itself is changed only through rdv deny, where a reason is asked for and kept: never by editing the file
  if (rel === '.rederive/denials.json') { console.error('DENIED  .rederive/denials.json is the project\'s record of what a person said no to. It is not edited by hand. To add one: rdv deny "<what>" --reason "<their words>". To lift one: rdv deny --lift <id> --reason "<their words>", and only when the person says so.'); process.exit(2); }
  const content = payload.tool_name === 'MultiEdit' ? (ti.edits ?? []).map((e) => String(e.new_string ?? '')).join('\n') : String(ti.content ?? ti.new_string ?? ti.new_source ?? '');
  const hard = editBreaks(list, rel, content, existsSync(file)).filter((b) => !b.advise); if (!hard.length) return;
  console.error(hard.map((b) => `DENIED (${b.id})  ${b.what}\n  what was denied: ${b.rule}\n  why: ${b.reason}`).join('\n\n') + '\n\nThis edit was not made. A person said no to this, and it stands until a person lifts it. Do it another way; if the denial is in the way of what they asked for, tell them and let them decide: rdv deny --lift <id> --reason "<their words>". Never lift it yourself, and never work around it.');
  process.exit(2);
}

// `rdv adapt <name> --to react`: THE GLUE AROUND A LOCKED FUNCTION, WRITTEN OUT. rederive is not for layout, and reads no JSX: what a
// component decides belongs in a function in a plain file, where it can be locked, and the component calls it. This writes the
// calling side, a React hook in a plain file beside the function, from what the lock already says of it: a function that only
// answers becomes a remembered value (useMemo), one that changes its first input becomes state with one action (useState), and an
// async one becomes { data, error, loading }. The hook decides nothing, so it is not locked; what it calls is.
const cap1 = (t) => t[0].toUpperCase() + t.slice(1);
function reactHook({ name, symbol, params, state, isAsync, ts, from, instance }) {
  const method = symbol.includes('.') ? symbol.split('.') : null; const bound = method ? method[0] : symbol === 'default' ? name : symbol;
  const imp = symbol === 'default' ? `import ${name} from '${from}';` : `import { ${bound} } from '${from}';`;
  const any = ts ? ': any' : ''; const names = params.map((p) => (p.rest ? `...${p.name}` : p.name)); const typeAt = (i) => (ts && !method && symbol !== 'default' ? `: Parameters<typeof ${bound}>[${i}]` : any);   // the function's own types, where it has a name to ask them of
  const typed = params.map((p, i) => (p.rest ? `...${p.name}${ts ? ': any[]' : ''}` : `${p.name}${typeAt(i)}`));
  const stateful = Boolean(state);
  // how the function is called from the hook: itself, a static method, or a method on an object holding the fields
  const callOn = (first, rest) => (method ? (instance ? `Object.assign(Object.create(${method[0]}.prototype), ${first}).${method[1]}(${rest})` : `${method[0]}.${method[1]}(${[first, rest].filter(Boolean).join(', ')})`) : `${bound}(${[first, rest].filter(Boolean).join(', ')})`);
  const head = [`// Glue, written by rdv adapt from the locked function ${name}. It decides nothing, so it is not locked: ${name} is.`];
  if (stateful) { const st = names[state.index] ?? names[0]; const rest = names.filter((_, i) => i !== state.index); const restTyped = typed.filter((_, i) => i !== state.index);
    const run = method ? `const held = Object.assign(Object.create(${method[0]}.prototype), structuredClone(${st})); const result = ${isAsync ? 'await ' : ''}held.${method[1]}(${rest.join(', ')}); const next = { ...held };`
      : `const next = structuredClone(${st}); const result = ${isAsync ? 'await ' : ''}${bound}(${names.map((x, i) => (i === state.index ? 'next' : x)).join(', ')});`;
    return [...head, "import { useCallback, useState } from 'react';", imp, '',
      `/** ${st} as state, and ${name} as the one action on it: [${st}, ${name}]. Each call works on a copy and sets it. */`,
      `export function use${cap1(name)}(initial${any}) {`, `  const [${st}, set] = useState(initial);`,
      `  const ${name} = useCallback(${isAsync ? 'async ' : ''}(${restTyped.join(', ')}) => { ${run} set(next); return result; }, [${st}]);`, `  return [${st}, ${name}]${ts ? ' as const' : ''};`, '}', ''].join('\n'); }
  const callText = callOn(names[0] ?? '', names.slice(1).join(', ')); const deps = params.some((p) => p.rest) ? names.map((x) => x.replace(/^\.\.\./, '')).map((x, i) => (params[i].rest ? `...${x}` : x)) : names;
  if (isAsync) return [...head, "import { useEffect, useState } from 'react';", imp, '',
    `/** ${name}, asked again when an input changes: { data, error, loading }. An answer that arrives after a newer question is dropped. */`,
    `export function use${cap1(name)}(${typed.join(', ')}) {`, `  const [state, set] = useState${ts ? '<{ data: any; error: any; loading: boolean }>' : ''}({ data: undefined, error: undefined, loading: true });`,
    '  useEffect(() => { let current = true; set((s) => ({ ...s, loading: true }));',
    `    ${callText}.then((data${any}) => { if (current) set({ data, error: undefined, loading: false }); }, (error${any}) => { if (current) set({ data: undefined, error, loading: false }); });`,
    `    return () => { current = false; }; }, [${deps.join(', ')}]);`, '  return state;', '}', ''].join('\n');
  return [...head, "import { useMemo } from 'react';", imp, '',
    `/** ${name}, worked out again only when an input changes. */`,
    `export function use${cap1(name)}(${typed.join(', ')}) { return useMemo(() => ${callText}, [${deps.join(', ')}]); }`, ''].join('\n');
}
async function cmdAdapt() {
  const [named] = positional(); const root = opt('--root') ? real(opt('--root')) : findRoot(); const unit = findUnit(root, named); const to = opt('--to') ?? 'react';
  if (!unit) die(`usage: rdv adapt <name> --to react [--out <file>] [--force]   locked: ${lockedNames(root)}`);
  if (to !== 'react') die(`rdv adapt: there is an adapter for react, and none for ${to} yet.`);
  const lock = readLock(root, unit); if (lock.lang !== 'ts' && lock.lang !== 'js') die(`rdv adapt: ${lock.export} is held in ${lock.lang}; a React hook calls JavaScript or TypeScript.`, 1);
  const src = join(root, lock.source); const ts = /\.[mc]?tsx?$/.test(lock.source); const symbol = lock.symbol ?? lock.export; const obs = observedOf(root, unit);
  const params = paramsOf(src, lock.lang, symbol) ?? parseSig(readJson(join(unitDir(root, unit), 'oracles', `${unit}.json`)).sig).args.map((a) => ({ name: a.name, rest: Boolean(a.rest) }));
  const out = opt('--out') ? resolve(opt('--out')) : join(dirname(src), `use${cap1(lock.export)}.${ts ? 'ts' : 'js'}`);
  if (existsSync(out) && !flag('--force')) die(`${relative(root, out)} is already there. It is yours to keep or change; --force writes over it.`, 1);
  let from = relative(dirname(out), src).split(sep).join('/'); if (!from.startsWith('.')) from = './' + from; if (ts) from = from.replace(/\.[mc]?tsx?$/, '');
  let instance = false; if (symbol.includes('.')) { const [c, m] = symbol.split('.'); try { const mod = await noExitWhile(() => import(pathToFileURL(src).href), 'when it is loaded'); const C = typeof mod[c] === 'function' ? mod[c] : mod.default; instance = typeof C?.[m] !== 'function'; } catch (e) { die(`rdv adapt: ${lock.source} does not load: ${String(e?.message ?? e).split('\n')[0]}`, 1); } }
  writeFileSync(out, reactHook({ name: lock.export, symbol, params, state: lock.state ?? null, isAsync: obs.async, ts, from, instance }));
  const kind = lock.state ? `${lock.state.arg} as state, and ${lock.export} as the action on it` : obs.async ? 'data, error and loading' : 'a value worked out again only when an input changes';
  console.log(`Wrote ${relative(root, out)}: use${cap1(lock.export)}, ${kind}.\nIt is glue: it decides nothing and is not locked. ${lock.export} is, and the hook calls it as it stands in ${lock.source}.`);
}
// `rdv show`: the dictionary, or one function's receipt (measuring its strength first if the code changed since)
async function cmdShow() {
  const root = opt('--root') ? real(opt('--root')) : findRoot(); const [one] = positional();
  if (!one) { const t = dictionaryText(root); if (!t) { console.log('Nothing is locked yet.'); return; } writeDictionary(root); console.log(t); return; }
  const unit = findUnit(root, one); if (!unit) die(`nothing called ${one} is locked. locked: ${lockedNames(root)}`);
  let r = await gradeUnit(root, unit); if (r.state === 'ok' && !strengthNow(root, r.lock) && wantStrength(root)) { await refreshStrength(root, unit); r = await gradeUnit(root, unit); }
  console.log(receiptText(root, unit, r));
}

// ---- build: a new function from written rules, checked against answers it never saw.
// The mechanical half of making a verified part, so no agent has to invent it: stage clean rooms for independent builders,
// then grade what they wrote with the one judge, install the winner byte for byte, and say VERIFIED only if at least two
// builds that never saw the held-back answers match every one of them.
const showValue = (v) => (typeof v === 'number' ? (Number.isNaN(v) ? 'NaN' : Object.is(v, -0) ? '-0' : String(v)) : v === undefined ? 'undefined' : v === null ? 'null' : typeof v === 'string' ? JSON.stringify(v) : typeof v === 'boolean' ? String(v)
  : Array.isArray(v) ? `[${v.map(showValue).join(', ')}]` : typeof v === 'object' ? `{${Object.keys(v).map((k) => `${JSON.stringify(k)}: ${showValue(v[k])}`).join(', ')}}` : String(v));
// What a builder is SHOWN of the visible answers: a bounded sample, the shortest first. Every visible answer still grades the
// build; showing all of them helps nobody when one call prints at ten thousand characters (rederive's own exact_lock came to
// 1.5 MB of examples, and builders read the first forty lines of whatever they are given).
const SHOWN_MOST = 80, SHOWN_CHARS = 48000;
function shownExamples(lines, most = SHOWN_MOST, chars = SHOWN_CHARS) {
  // the shortest answers are the plainest cases (an empty list, none); the rest of the room goes to answers spread evenly over the
  // longer ones, so that what a rule produces when it applies is seen too (the words examplesShortest and examplesSpread)
  const shown = examplesChosen(lines.map((t) => t.length), most, chars).map((i) => lines[i]);
  const note = examplesNote(shown.length, lines.length); return note === null ? shown : [...shown, note];
}
// A character that cannot be SEEN is written as its escape, so an example cannot look like it contradicts a rule: a no-break space
// shown as a space made three builders of one word report "the example keeps a blank line the rule drops" (it was not blank).
// (private-use characters too: an example of rederive's own treeSha showed "target/" + U+E000 + "/a_b" as "target//a_b", and three
// builders took a valid path for an invalid one)
const INVISIBLE = /[\u007f-\u00a0\u00ad\u115f\u1160\u1680\u180b-\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u2800\u3000\u3164\ue000-\uf8ff\ufe00-\ufe0f\ufeff\uffa0\ufff9-\ufffb]|[\udb40\udb80-\udbff][\udc00-\udfff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;
const seen = (t) => t.replace(INVISIBLE, (c) => Array.from({ length: c.length }, (_, i) => `\\u${c.charCodeAt(i).toString(16).padStart(4, '0')}`).join(''));
function visibleExamples(root, unit, opts = {}) { return visibleExamplesRaw(root, unit, opts).map(seen); }
function visibleExamplesRaw(root, unit, { neutral = false } = {}) {
  const dir = unitDir(root, unit); const lock = readLock(root, unit); const oracle = readJson(join(dir, 'oracles', `${unit}.json`));
  const args = (list) => { const a = [...list]; while (a.length && a.at(-1) === undefined) a.pop(); return a.map(showValue).join(', '); };
  const answer = (x) => (x && typeof x === 'object' && x.t === 'throw' ? 'THROWS' : showValue(decodeTagged(x)));
  const lines = oracle.frozen.map((c) => `${lock.export}(${args(c.args.map(decodeTagged))})  =>  ${answer(c.expected)}`);
  if (neutral) return lines;   // another language is shown only the answers the language-neutral types can hold
  try { const ex = readJson(join(dir, 'oracles', `${unit}.js.json`));
    for (const c of ex.frozen) lines.push(`${lock.export}(${args(decodeLegacy(c.args))})  =>  ${c.expected && c.expected.__throw !== undefined ? 'THROWS' : showValue(decodeLegacy(c.expected?.__record ? { result: c.expected.__record.result, post: c.expected.__record.post } : c.expected))}`); } catch { /* no second answer file */ }
  return lines;
}
// ---- named types (SIR v0.6). A shape that many words share is declared once, in a file under types/, and a signature refers
// to it by name:   TYPE Fighter = record[hp: i64, queued: text | none, …]      SIG fighter_trails(f: Fighter) -> Fighter
// Every unit that uses a type carries the declaration in its own primary (stamped there by the tool, like the ORACLE line),
// so a unit stays self-contained and its fingerprint covers the type. When the declaration changes, every word that uses it
// stops matching until it is recorded again: a change to a shared shape is a large change, and it shows as one.
// The recorded answers are encoded under the type written out in full (oracle.sig); the primary's SIG keeps the name.
// Definitions live in defs/<name>.def.sir: the shapes, pinned values and tables contracts stand on, each one cited (the word defsOf
// reads a file and refuses a definition with no source). The types among them are parsed here, in order, a later one using an earlier.
// WHAT WAS CITED, AS IT STOOD. A citation that names something on this machine carries its fingerprint (AS-OF), so that when the
// design document is edited or the package is upgraded, the definitions cited from the old one are named. A file in the project is
// fingerprinted by its content; an installed npm package by its version and the lockfile's integrity. Nothing is fetched: a spec
// named by title, a decision and an assumption have nothing here to fingerprint.
function citedSource(root, cite) {
  if (cite.class === 'document') { const loc = citedDocument(cite.where); if (loc === null) return null; const file = resolve(root, loc);
    if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) return null; return { what: loc, now: `sha256:${sha(readFileSync(file))}` }; }
  if (cite.class === 'package') { const name = citedPackageName(cite.where); if (name === null) return null; const m = [null, name];
    let pkg; try { pkg = JSON.parse(readFileSync(join(root, 'node_modules', m[1], 'package.json'), 'utf8')); } catch { return null; }
    let integrity = ''; try { integrity = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')).packages?.[`node_modules/${m[1]}`]?.integrity ?? ''; } catch { /* no lockfile: the version alone */ }
    return { what: m[1], now: `npm:${pkg.version}${integrity ? ` ${integrity}` : ''}` }; }
  return null;
}
/** unstamped: it could be fingerprinted and is not. changed: what was cited is not what is there now. same / none otherwise. */
const sourceState = (root, cite) => { const src = citedSource(root, cite); if (!src) return { state: 'none', src: null }; if (!cite.asOf) return { state: 'unstamped', src };
  return { state: cite.asOf.split(' ').slice(0, src.now.split(' ').length).join(' ') === src.now ? 'same' : 'changed', src }; };
function declaredDefs(root) {
  const env = new Map(), out = new Map(), errors = [], all = []; const dir = join(root, 'defs');
  if (existsSync(join(root, 'types')) && readdirSync(join(root, 'types')).some((x) => x.endsWith('.sir'))) errors.push('types/ is no longer read. A shared definition lives in defs/<name>.def.sir and says where it comes from: move each file there and give every TYPE a line under it, CITED <spec | package | document | decision | assumption> <where>');
  if (!existsSync(dir)) return { env, out, errors, all };
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.def.sir')).sort()) { const file = relative(root, join(dir, f)); const d = defsOf(readFileSync(join(dir, f), 'utf8')); for (const e of d.errors) errors.push(`${file}: ${e}`);
    for (const def of d.defs) { const source = sourceState(root, def.cite); all.push({ ...def, file, source });
      if (source.state === 'unstamped') errors.push(`${file}: ${def.name} is cited from ${source.src.what}, which is here and can be fingerprinted, and has no AS-OF line. Run: rdv defs --stamp`);
      if (def.kind !== 'TYPE') continue;
      try { const t = parseTypeDecl(def.lines[0], env); env.set(t.name, t.type); out.set(t.name, { text: `${t.name} = ${typeText(t.type, { names: true })}`, file, type: t.type, cite: def.cite }); } catch (e) { errors.push(`${file}: ${e.message}`); } } }
  return { env, out, errors, all };
}
const declaredTypes = declaredDefs;
// AN ENUM THE SOURCE DECLARES IS A DEFINITION. A Dart function that takes or answers an enum names it in its SIG, and the name has to
// stand on something: the enum is declared once, in defs/dart_enums.def.sir, cited to the file that declares it, the first time a
// function that uses it is held. What to write, and what to refuse (an enum whose values have changed since, a name already taken
// by something else), is the word enumDeclaration; this only reads and writes.
function declareDartEnums(root, file, exp) {
  for (const e of dartEnumsAt(file, exp)) { const { out, errors } = declaredDefs(root); if (errors.length) die(`A definition cannot be read:\n  ${errors.join('\n  ')}`, 2);
    const line = enumDeclaration(e.name, e.values, out.get(e.name)?.text ?? null); if (line === null) continue;
    const rel = relative(root, e.file).split(sep).join('/'); const path = join(root, 'defs', 'dart_enums.def.sir'); mkdirSync(dirname(path), { recursive: true });
    const head = existsSync(path) ? readFileSync(path, 'utf8').replace(/\n*$/, '\n') : 'NOTE The enums this project\'s Dart source declares, as the held functions that take or answer them name them. Written by rdv when such a function is locked; each is cited to the file that declares it.\n';
    writeFileSync(path, `${head}TYPE ${line}\n  CITED document ${rel}, enum ${e.name}\n  AS-OF sha256:${sha(readFileSync(e.file))} ${today()}\n`);
    console.log(`Declared ${e.name} in defs/dart_enums.def.sir, from ${rel}: ${e.values.join(', ')}.`); }
}
/** A signature as written (names allowed) -> the form the answers are encoded under, the named form, and the declarations it rests on. */
function resolveSig(root, raw) {
  const { env, out, errors } = declaredTypes(root); if (errors.length) die(`A definition cannot be read:\n  ${errors.join('\n  ')}`, 2);
  const uses = (text) => [...out.keys()].filter((n) => new RegExp(`(^|[^A-Za-z0-9_])${n}([^A-Za-z0-9_]|$)`).test(text));
  const direct = uses(raw); if (!direct.length) return { expanded: raw, named: null, types: {} };
  const need = new Set(); const add = (n) => { if (need.has(n)) return; need.add(n); for (const m of uses(out.get(n).text.slice(n.length))) add(m); }; direct.forEach(add);
  let parsed; try { parsed = parseSig(raw, env); } catch (e) { die(`rdv lock: ${e.message}`, 2); }
  return { expanded: printSig(parsed), named: printSig(parsed, { names: true }), types: Object.fromEntries([...out.keys()].filter((n) => need.has(n)).map((n) => [n, out.get(n).text])) };
}
const envOfLock = (lock) => { const env = new Map(); for (const text of Object.values(lock.types)) { try { const t = parseTypeDecl(text, env); env.set(t.name, t.type); } catch { /* shown as written out */ } } return env; };
function typesDrift(root, lock) {
  if (!lock.types || !Object.keys(lock.types).length) return null; const { out } = declaredTypes(root);
  for (const [name, text] of Object.entries(lock.types)) { const now = out.get(name); if (!now) return { name, why: `the type ${name} is no longer declared` }; if (now.text !== text) return { name, why: `the type ${name} has changed (${now.file})` }; }
  return null;
}

// ---- a word's contract is a SIR primary file that a person or an agent writes, and it is a subset of SIR in the plain sense:
// a valid SIR file with fewer directives in it. It may start as little as a few rules, and it becomes a full definition by
// adding the directives a factory-made contract has (SIG with real types, ENVELOPE, PINNED, TABLE, INVARIANT, SCOPE,
// FIDELITY and ANCHOR naming the real authority, CITED on what comes from it). The tool does not translate it. It stamps the
// few lines it owns (UNIT, KIND, STATE, the ORACLE line and its hash, its own NOTE) and fills in a line only where the
// author left one out. Order, wording and wrapping are the author's. The stamped file is written back to where the author
// keeps it, so there is one contract, in one place, and the unit's sir/ folder holds a copy of it.
// Shorthand kept for a first draft: a line that is not a directive is taken as the next rule, and BEHAVIOR may be left out.
const SIR_WRITTEN = ['DEPENDS-ON', 'PINNED', 'TABLE', 'INVARIANT', 'OUT-OF-DOMAIN', 'UNGUARDED-PRECONDITION', 'SCOPE'];
const SELF_ANCHOR = /its own code is the only authority named$/;
const TOOL_NOTE = /^NOTE (?:built:|rules written;|declared working as expected|a lock:)/;
const TOOL_ENVELOPE = /^\s+Recorded with /;
const DIRECTIVE_NAMES = Object.keys(DIRECTIVES);
const blocksOf = (text) => blocksOfText(String(text), DIRECTIVE_NAMES);
const bodyOf = (b) => [b.lines[0].replace(/^[A-Z][A-Z0-9-]*[ \t:]*/, ''), ...b.lines.slice(1).filter((l) => !TOOL_ENVELOPE.test(l)).map((l) => l.trim())];   // a TYPE declaration's text, for the types reader
// what the file says is the word rulesDoc; one thing is added here because it needs the type parser: a SIG whose every type is
// json is the signature the tool itself infers, so it is nobody's statement (its argument names are kept, as untypedSig)
function parseRulesDoc(text) {
  const doc = { ...rulesDoc(String(text), DIRECTIVE_NAMES), untypedSig: null };
  if (doc.sig) { try { const g = parseSig(doc.sig); if ([...g.args.map((a) => a.type), g.result].every((t) => t.k === 'json')) { doc.untypedSig = doc.sig; doc.sig = null; } } catch { /* the validator will say */ } }
  return doc;
}
const parseRules = (text) => parseRulesDoc(text).rules;
const contractOf = (doc) => ({ ...(doc.description ? { description: doc.description } : {}), ...(doc.envelope ? { envelope: doc.envelope } : {}), ...(doc.fidelity ? { fidelity: doc.fidelity } : {}), ...(doc.anchor ? { anchor: doc.anchor } : {}), ...(doc.dirs.length ? { dirs: doc.dirs } : {}) });
const docDigest = (rules, contract, sig = null) => sha(digestText(rules ?? [], contract?.description ?? null, contract?.envelope ?? null, contract?.dirs ?? [], contract?.fidelity ?? null, contract?.anchor ?? null, sig ?? null));
const digestOfText = (text) => { const d = parseRulesDoc(text); return docDigest(d.rules, contractOf(d), d.sig); };
const readRulesDoc = (path) => ({ ...parseRulesDoc(readFileSync(path, 'utf8')), text: readFileSync(path, 'utf8') });

/** The author's text with the tool's lines stamped in (the word stampContract). `f` carries the facts only the tool knows. */
const stampSir = (text, f) => stampContract(String(text), DIRECTIVE_NAMES, { unit: f.unit, kind: f.kind, sigText: f.sigText, sigShown: f.sigShown ?? null, types: f.types ?? [], envelope: f.envelope || null, anchor: String(f.anchor), description: f.description || null, stateArg: f.stateArg || null, oracleLine: f.oracleLine, notes: f.notes, provenance: String(f.provenance) });

// ---- the language file. A SIR unit is a primary plus one file per language (§23b): the native signature, how the abstract
// types are carried, and whatever the language does that the primary does not speak of. Most of it is mechanical and is
// written here; a MECHANISM line or anything else a person adds is left alone, and only the binding to the primary moves.
const ABI = { text: 'text = a string', i64: 'i64 = a number holding a whole value', u64: 'u64 = a number holding a whole value of 0 or more', f64: 'f64 = a number', bool: 'bool = a boolean', none: 'none = undefined or null', json: 'json = any plain value', list: 'list = an array', record: 'record = a plain object with exactly the named keys', map: 'map = a plain object used as a lookup', tuple: 'tuple = an array of fixed length', union: null, bytes: 'bytes = a Uint8Array' };
function languageFile(root, unit, lock, primaryText, sigText, widened) {
  const lang = lock.lang === 'ts' ? 'ts' : 'js'; const path = join(unitDir(root, unit), 'sir', `${unit}.${lang}.sir`); const bind = `PRIMARY-SHA256 ${canonicalSha(primaryText)}`;
  if (existsSync(path)) { const old = readFileSync(path, 'utf8'); if (/^PRIMARY-SHA256 /m.test(old) && !/^NOTE written by rdv from the primary/m.test(old)) { writeFileSync(path, old.replace(/^PRIMARY-SHA256 .*$/m, bind)); return; } }
  let sig = null; try { sig = parseSig(sigText); } catch { return; } const kinds = new Set(); const walk = (t) => { if (!t) return; kinds.add(t.k); (t.alts ?? []).forEach(walk); walk(t.item); walk(t.key); walk(t.val); (t.items ?? []).forEach(walk); (t.fields ?? []).forEach(([, ft]) => walk(ft)); };
  sig.args.forEach((a) => walk(a.type)); walk(sig.result);
  const isAsync = observedOf(root, unit).async;   // the answer a contract records is what the promise settles to; that the function is async is a fact of this language's file
  const lines = [`UNIT ${unit}`, `LANG ${lang}`, bind, `SIG export ${isAsync ? 'async ' : ''}function ${lock.symbol ?? lock.export}(${sig.args.map((a) => `${a.rest ? '...' : ''}${a.name}`).join(', ')})`,
    `ABI ${[...kinds].map((k) => ABI[k]).filter(Boolean).join('; ')}. The artifact is one ES module.`,
    ...(widened ? [`ENVELOPE ${lang} WIDENS the arguments to any ${lang === 'ts' ? 'TypeScript' : 'JavaScript'} value: ${widened} of the recorded answers are for calls outside the abstract types (oracles/${unit}.js.json). What the function does with those calls is recorded there and is not stated by any rule.`] : []),
    'NOTE written by rdv from the primary and the recorded answers. Add a MECHANISM line, or anything else an emitter in this language would get wrong, and this file is yours: only its binding is touched after that.'];
  writeFileSync(path, lines.join('\n') + '\n');
}

// what a unit's files hold now, and a way to put them back: a contract is tried against the validator before it replaces the old one
function snapshotUnit(root, unit, lock) {
  const dir = unitDir(root, unit); const files = ['lock.json', join('sir', `${unit}.sir`), join('sir', `${unit}.js.sir`), join('sir', `${unit}.ts.sir`), join('oracles', `${unit}.json`), join('oracles', `${unit}.js.json`)].map((f) => join(dir, f));
  if (lock?.rulesFile?.path) files.push(join(root, lock.rulesFile.path));
  const before = files.map((f) => { try { return readFileSync(f); } catch { return null; } });
  return () => { files.forEach((f, i) => { if (before[i] === null) rmSync(f, { force: true }); else writeFileSync(f, before[i]); }); writeDictionary(root); };
}

// ---- contract debt: what a draft's contract still lacks before it is a definition someone else could build from. A draft may
// carry any amount of it. Hardening collects: rdv build refuses a contract with debt (or records that it was built --loose).
// The checks themselves are lints in the validator (cli/sir/validate.mjs, DEBT_CODES): one judge. What is added here is what
// only the lock knows: points the last builders were unsure about that the contract has not been changed to answer.
// A contract that names no outside source is not in debt for that: new code often has none, and making it a debt taught an agent
// to write a design document for itself to cite. It is a fact about the word, said on its receipt, and it is why such a word
// cannot pass PENDING on builds alone (nothing outside the model says its rules are right).
const selfAnchored = (root, unit, lock) => { if (!lock.rules.length || lock.reference) return false; try { return validateKept(root, unitDir(root, unit), { mode: 'strict', debt: true }).warnings.some((w) => w.code === 'W_SELF_ANCHOR'); } catch { return false; } };
// ---- COMPOSITION. A word that calls other words is not built the way a leaf is. A leaf's builder is given rules and writes the
// deciding; it calls nothing. A COMPOSER is a different kind of builder: it is handed the words its contract names
// (DEPENDS-ON wordA, wordB) as functions it can call, with what each is for and its signature, and never their rules or their code.
// It writes the calls, in order, and may decide at most once itself. What it writes is checked for that before it is run: one import
// (the words it was handed), and no more than one decision in the whole file. Logic a composer needs and no word gives belongs
// in a word of its own, with its own contract and its own blind builds, so that nothing is decided in the glue.
// The names must stand alone on the DEPENDS-ON line (word, word): a line with prose on it says something to a reader and is not this.
const DEPENDS_STRICT = /^[A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)*$/;
function dependsOn(root, lock) { const d = (lock.contract?.dirs ?? []).find((x) => x.name === 'DEPENDS-ON'); if (!d) return [];
  const text = d.lines.join(' ').replace(/^DEPENDS-ON[ \t:]*/, '').trim(); if (!DEPENDS_STRICT.test(text) || text === 'none') return [];
  return text.split(/\s*,\s*/).map((name) => { const u = findUnit(root, name); if (!u || u === lock.unit) return { name, missing: true }; const l = readLock(root, u); return { name, unit: u, lock: l, word: l.export, symbol: l.symbol ?? l.export, source: l.source }; }); }
// HOW FINE THE SPLITTING IS. A composition may decide a few things itself, and how many is a dial, not a law. At 1 every decision
// but one lives in a leaf with its own contract and its own blind builds: slow to build, and each piece can be used again. Higher,
// a composition carries more of the deciding and there are fewer, larger pieces. The project sets it (.rederive/config.json:
// "composition": { "decisions": 2 }); a build can be staged at another setting (rdv build <name> --decisions 3), which is written
// on the word. The project's setting is what a word is held to: turn it down and every composition that decides more shows as debt.
const DEFAULT_COMPOSER_DECISIONS = 1;
function composerCap(root) { return Number(settingNow(root, 'composition.decisions').value); }   // the setting in force (rdv config): the project's file, then the one for every project, then 1
const times = (n) => (n === 0 ? 'nothing' : n === 1 ? 'at most once' : `at most ${n} times`);
/** What a composer wrote, read before it is run. null when it is a composition; otherwise why it is not. */
function notAComposition(text, deps, { ts = false, max = DEFAULT_COMPOSER_DECISIONS } = {}) {
  let fns = [], unreadable = null; try { fns = shapeIn(text, { ts }); } catch (e) { unreadable = String(e?.message ?? e).split('\n')[0]; }
  const called = new Set(fns.flatMap((f) => f.calls));
  return compositionRefusal({ imports: importsOf(text), unreadable, decisions: fns.reduce((n, f) => n + f.decisions, 0), max, allowance: times(max), changes: [...new Set(fns.flatMap((f) => f.changes))], uncalled: deps.filter((d) => !called.has(d.word)).map((d) => d.word), handed: deps.map((d) => d.word) }); }
/** What a composer is handed of a word: its signature, what it is for, and which inputs it covers. A composed word was built from
 *  exactly this, so when it changes for any word it calls, the composition is stale and is built again. A word's rules can gain
 *  an EARNED line, and its code can be rewritten under its recorded answers, without touching what was handed over. */
/** A word as it is shown to whoever may call it or reason about a call to it: its signature under its word name, and what it is for. */
function wordFace(root, x) { let sig = x.lock.sigNamed; if (!sig) { try { sig = readJson(join(unitDir(root, x.unit), 'oracles', `${x.unit}.json`)).sig; } catch { sig = `${x.word}(…)`; } }
  return `  ${sig.replace(/^[A-Za-z_]\w*\(/, `${x.word}(`)}\n      ${x.lock.state ? `IT CHANGES its argument ${x.lock.state.arg}: after the call that value is not what it was. ` : 'It changes nothing it is handed. '}${x.lock.contract?.description ?? '(no description is written)'}`; }
const handedOf = (dl) => sha(JSON.stringify([dl.sigNamed ?? null, dl.contract?.description ?? null, dl.contract?.envelope ?? null, ...(dl.state ? [dl.state.arg] : [])]));   // and what it changes: its footprint is part of what a composer is told
const handedNow = (root, lock, unit) => Object.fromEntries(dependsOn(root, { ...lock, unit }).filter((d) => !d.missing).map((d) => [d.word, handedOf(d.lock)]));
/** The words whose handed-over face has changed since this composition was built. */
function movedWords(root, lock, unit) { const then = lock.extra?.composedFrom; if (!then || !lock.verified) return []; const now = handedNow(root, lock, unit);
  return Object.keys(now).filter((w) => then[w] !== now[w]); }
/** WE BUILT WHAT WE SAID WE BUILT, for a composition: the code that is held must itself be the calls its contract names. A function
 *  that gives the same answers by reaching past the words (calling what they are made of, or deciding for itself) is not made of
 *  them, whatever its recorded answers say. → the reasons it is not, or []. */
function heldCodeIsNotComposed(root, lock, deps, capAsked) {
  let text; try { text = readFileSync(join(root, lock.source), 'utf8'); } catch { return []; }
  let fns; try { fns = shapeIn(text, { ts: /\.[mc]?ts$/.test(lock.source) }); } catch { return []; }
  const symbol = lock.symbol ?? lock.export; const mine = fns.filter((f) => f.fn === symbol || f.fn.startsWith(`${symbol}.`)); const called = new Set(mine.flatMap((f) => f.calls));
  // THE FOOTPRINT OF A COMPOSITION IS ITS WORDS'. The setting a word was built at is written on it and is what it is held to; one that was never built is held to the project's
  const project = composerCap(root); const cap = capAsked ?? (Number.isInteger(lock.extra?.composedAt) ? lock.extra.composedAt : project);
  return composedCodeDebt({ name: lock.export, source: lock.source, symbol, words: deps.map((d) => d.word), written: mine.some((f) => f.fn === symbol), absent: deps.filter((d) => !called.has(d.symbol) && !called.has(d.word)).map((d) => d.word), changes: [...new Set(mine.flatMap((f) => f.changes))], orphanState: lock.state && !deps.some((d) => d.lock.state) ? lock.state.arg : null, decisions: mine.reduce((n, f) => n + f.decisions, 0), cap, capIsProject: cap === project, allowance: times(cap) }); }
// ---- SHARED TABLES. A table several contracts stand on is declared once, in defs/<name>.def.sir, with where it comes from. A
// contract that uses it carries a TABLE of the SAME NAME (a builder reads one file and must see the rows), and the tool holds the
// copy to the declaration: a copy whose rows differ is contract debt, named by table and word, until it is brought in step
// (rdv defs --sync <word>). Four of rederive's own contracts each wrote out the parser's directive list by hand; when v0.6 added
// TYPE to the code none of the four gained it, and nothing said so until readers of the code happened on it one word at a time.
const tableRows = (lines) => lines.slice(1).map((l) => l.trim().replace(/\s*\|\s*/g, ' | ').replace(/\s+/g, ' ')).filter(Boolean);
const tableName = (first) => (first.replace(/^TABLE[ \t:]*/, '').match(/^[A-Za-z_][\w-]*/) ?? [null])[0];
// the shared tables are asked for once for each word: they are read from defs/ once, and again only after rdv has written
const SHARED_TABLES = { kept: null, tables: null };
function sharedTables(root) { if (keptThisRun(SHARED_TABLES.kept, root, WRITES)) return SHARED_TABLES.tables;
  const m = new Map(); for (const d of declaredDefs(root).all) if (d.kind === 'TABLE') m.set(d.name, { rows: tableRows(d.lines), file: d.file }); SHARED_TABLES.tables = m; SHARED_TABLES.kept = { root, writes: WRITES }; return m; }
function contractTables(root, unit) { let text; try { text = readFileSync(join(unitDir(root, unit), 'sir', `${unit}.sir`), 'utf8'); } catch { return []; }
  return blocksOf(text).filter((b) => b.name === 'TABLE').map((b) => ({ name: tableName(b.lines[0]), rows: tableRows(b.lines) })).filter((t) => t.name); }
function sharedDrift(root, unit) { const shared = sharedTables(root); if (!shared.size) return [];
  return contractTables(root, unit).filter((t) => shared.has(t.name)).map((t) => { const d = shared.get(t.name); const missing = d.rows.filter((r) => !t.rows.includes(r)), extra = t.rows.filter((r) => !d.rows.includes(r)); const moved = !missing.length && !extra.length && t.rows.join('\n') !== d.rows.join('\n');
    return { name: t.name, file: d.file, same: !missing.length && !extra.length && !moved, missing, extra, moved }; }); }
function contractDebt(root, unit, lock, { decisions } = {}) {
  if (!lock.rules.length) return []; let found = [];
  // the wording in a composition's answers is written by the words it calls, and is stated in their contracts, not in its own
  const composedHere = dependsOn(root, { ...lock, unit }).some((d) => !d.missing);
  try { found = validateKept(root, unitDir(root, unit), { mode: 'strict', debt: true }).warnings.filter((w) => DEBT_CODES.includes(w.code) && w.code !== 'W_SELF_ANCHOR' && !(composedHere && w.code === 'W_UNSTATED_TEXT')).map((w) => w.detail ?? w.msg); } catch { /* an unreadable contract is reported elsewhere */ }
  { const deps = dependsOn(root, { ...lock, unit }).filter((d) => !d.missing); if (deps.length) { found.push(...heldCodeIsNotComposed(root, lock, deps, decisions)); const moved = movedWords(root, lock, unit); if (moved.length) found.push(`it was composed from ${moved.join(' and ')} as ${moved.length === 1 ? 'that word was' : 'those words were'} described then, and what a composer is handed of ${moved.length === 1 ? 'it' : 'them'} (signature, what it is for, what it covers) has changed since. Build it again: rdv build ${lock.export}`); } }
  for (const d of dependsOn(root, { ...lock, unit })) { if (d.missing) found.push(`DEPENDS-ON names ${d.name}, which is not a held word of this project. A composition is built from words that are held: lock it first, or correct the name`); else if (!/\.[mc]?js$/.test(d.source)) found.push(`DEPENDS-ON names ${d.word}, whose code is ${d.source}: a composer can be handed JavaScript words only, for now`); else { const st = labelOf(root, d.lock); if (!['CANDIDATE', 'VERIFIED', 'ACCEPTED'].includes(st)) found.push(`it is composed from ${d.word}, which is ${st}. A composed word stands no higher than what it calls: bring ${d.word} to candidate first`); } }
  for (const t of sharedDrift(root, unit)) if (!t.same) found.push(`TABLE ${t.name} is declared for the whole project in ${t.file}, and this contract's copy is out of step with it (${[t.missing.length ? `${t.missing.length} row(s) it lacks: ${brief(t.missing[0], 60)}` : '', t.extra.length ? `${t.extra.length} row(s) the declaration does not have: ${brief(t.extra[0], 60)}` : '', t.moved ? 'the rows are in another order' : ''].filter(Boolean).join('; ')}). Bring it in step: rdv defs --sync ${lock.export}`);
  const open = openPoints(lock);
  if (open.length) found.push(`${open.length} point(s) raised by builders or adversaries are not answered yet. They are the coding agent's to answer: rdv questions ${lock.export}`);
  return found;
}

async function cmdBuild() {
  const [named] = positional(); const root = opt('--root') ? real(opt('--root')) : findRoot(); const unit = findUnit(root, named);
  const usage = 'usage: rdv build <name> --rules <rules.txt> --into <file> [--n 3] [--export <functionName>]    stage clean rooms for independent builders\n       rdv build <name> --grade [--replace]                                               grade their work, install the winner unchanged';
  if (!named) die(usage);
  if (!unit) die(`Nothing called ${named} has recorded answers yet. Record them first from something that already behaves the way you want:\n  rdv lock <referenceFile> <function> --name ${named} --inputs <inputs.json>\n${usage}`);
  const dir = unitDir(root, unit); const buildDir = join(dir, 'build'); const planPath = join(buildDir, 'plan.json');
  // THE FLOW IS A PLAN. What the command was given is gathered once; the word buildPlan answers the refusal that stops it (with its exit
  // code) or the steps it takes, in order, and each step is one of the small functions below. Whether there are rules and a place to
  // build is the word buildRulesRefusal. A step that checks something may itself refuse: what it checks is only known once the
  // step before it has written the contract.
  const grade = flag('--grade'); const held = readLock(root, unit); const keep = !opt('--into') && !recordedOnly(held);   // code that is already here is hardened where it stands
  const rulesPath = opt('--rules'), into = opt('--into') ?? (keep ? join(root, held.source) : undefined);
  const early = buildRulesRefusal({ name: held.export, keep, intoGiven: Boolean(into) && !keep, rulesGiven: Boolean(rulesPath), heldRules: held.rules.length, usage });
  const bdoc = !grade && early === null && !held.accepted && rulesPath ? readRulesDoc(rulesPath) : null; const rules = bdoc ? bdoc.rules : held.rules;
  const todo = buildPlan({ name: held.export, named, grade, rulesRefusal: early, acceptedBy: held.accepted?.by ?? null, acceptedAt: held.accepted?.at ?? null, rules: rules.length });
  if (todo.refusal !== null) die(todo.refusal, todo.exit);
  let lock = null, askedDecisions, debt = [], n = 0, target = '', ext = '', deps = [], decideMax = 0, exportName = '', sig = null;   // what the steps hand on to each other
  const STEPS = {
  gradeBuilds: () => gradeBuild(root, unit, buildDir, planPath),
  writeContract: () => {
  lock = exactLock({ ...readLock(root, unit), rules, ...(bdoc ? { contract: contractOf(bdoc), rulesFile: rulesRef(root, rulesPath), authored: true } : {}), verified: undefined });
  const { validation } = rewriteContract(root, unit, lock, bdoc?.text ?? null);
  if (!validation.ok) { console.error('The rules cannot go into the contract as written:'); for (const e of validation.errors) console.error(`  ${e.code}${e.line ? ` (line ${e.line})` : ''}: ${e.msg}`); console.error('A rule says what the function does, in words. It is not code, and it names no language feature.'); process.exit(1); }
  for (const w of validation.warnings.filter((x) => /DENSITY/.test(x.code))) console.error(`note: ${w.msg}`);
  },
  checkDebt: () => {
  // hardening collects the contract's debt: a rebuild from a loose contract proves little about the contract
  askedDecisions = opt('--decisions') !== undefined && /^\d+$/.test(opt('--decisions')) ? parseInt(opt('--decisions'), 10) : undefined;
  debt = contractDebt(root, unit, readLock(root, unit), { decisions: askedDecisions });
  if (debt.length && !flag('--loose')) { console.error(`${lock.export}'s contract is not ready to be built from. It has ${debt.length} item(s) of debt:`); for (const d of debt) console.error(`  - ${d}`);
    console.error(`Clear them in its rules file${lock.rulesFile?.path ? ` (${lock.rulesFile.path})` : ''} and record it again (rdv lock ${lock.export} --rules <file>), then build. To build anyway and have the receipt say so, add --loose.`); process.exit(1); }
  },
  checkPlace: () => {
  n = countOption(opt('--n') ?? null, 3, 2); target = relative(root, real(into)); ext = isDart(into) ? 'dart' : /\.[mc]?tsx?$/.test(extname(into)) ? 'ts' : 'mjs';
  // whether builders can be staged for code of this kind in this place is the word buildWhereRefusal
  deps = dependsOn(root, { ...readLock(root, unit), unit });
  { const refused = buildWhereRefusal({ name: lock.export, go: isGo(into), dart: ext === 'dart', keep, deps: deps.map((d) => d.name) }); if (refused !== null) die(refused, 1); }
  },
  checkAnswers: async () => {
  decideMax = askedDecisions ?? composerCap(root);
  exportName = opt('--export') ?? lock.export; sig = parseSig(readJson(join(dir, 'oracles', `${unit}.json`)).sig);
  { const g = await gradeUnit(root, unit); const held = g.heldBack?.of ?? 0;   // a build is judged on answers its builders never saw: there must be enough of them to mean something
    if (g.state === 'rules' && !rulesPath) die(stopText(g), 1);
    // whether its recorded answers will do (it still gives them, and enough are held back) is the word buildAnswersRefusal
    let dom = null; if (held < 5) { try { const o = readJson(join(dir, 'oracles', `${unit}.json`)); dom = domainOf(sig, [...o.frozen, ...o.heldout]); } catch { /* not listable */ } }
    const refused = buildAnswersRefusal({ name: lock.export, state: g.state, held, total: g.total, all: dom ? dom.all : null, missing: dom ? dom.missing.length : null }); if (refused !== null) die(refused, 1); }
  },
  stageBuilders: () => {
  // code that stays where it stands is built from what the contract states: a builder is shown (and asked for) only the answers
  // inside the signature's types. Answers for calls outside them are no rule's, and showing them only invites copying.
  const allExamples = visibleExamples(root, unit, { neutral: keep }); const examples = shownExamples(allExamples); const contract = blocksOf(readFileSync(join(dir, 'sir', `${unit}.sir`), 'utf8')).filter((b) => !['ORACLE', 'ANCHOR', 'PROVENANCE'].includes(b.name)).flatMap((b) => b.lines).join('\n').trimEnd() + '\n';
  // a word in another language: what its builder must write, and the shapes it is handed, come from that language's support
  let foreign = null; if (ext === 'dart') { if (deps.length) die(`${lock.export} is a Dart function composed from other words. Compositions are not built for Dart yet.`, 1); try { foreign = dartRoom(root, readLock(root, unit), readJson(join(dir, 'oracles', `${unit}.json`)).sig); } catch (e) { die(`${lock.export} cannot be staged for a Dart builder: ${e.message}`, 1); } }
  rmSync(buildDir, { recursive: true, force: true }); const rooms = [];
  for (let i = 1; i <= n; i++) {
    const room = join(buildDir, `room-${i}`); mkdirSync(room, { recursive: true }); const emit = join(room, `emit.${ext}`);
    // what a builder is told is the word builderBrief
    const brief0 = builderBrief({ n, emit, foreign: foreign ? foreign.lines : null, exportName, args: sig.args.map((x) => ({ name: x.name, rest: !!x.rest })), composes: deps.map((x) => x.word),
      faces: deps.map((x) => wordFace(root, x)), times: times(decideMax), decideMax, ext, questions: join(room, 'questions.txt') });
    // an async word is built async: its callers wait on it, so a build that answers at once is not a replacement for it
    const brief = observedOf(root, unit).async ? brief0.replace('It must export the function as: export function ', 'It must export the function as: export async function ').replace('\nOne self-contained file', '\nThe function is async: it returns a promise. Its answer in the examples is what the promise settles to, and where an example shows an error the promise is rejected with it.\nOne self-contained file') : brief0;
    writeFileSync(join(room, 'contract.sir'), contract); writeFileSync(join(room, 'examples.txt'), examples.join('\n') + '\n');
    if (foreign?.types) writeFileSync(join(room, 'types.dart'), foreign.types);
    if (deps.length) writeFileSync(join(room, `words.${ext}`), deps.map((x) => `export { ${x.symbol === x.word ? x.word : `${x.symbol} as ${x.word}`} } from ${JSON.stringify(pathToFileURL(join(root, x.source)).href)};`).join('\n') + '\n');
    writeFileSync(join(room, 'BRIEF.md'), `${brief}\n\nFiles in this folder: contract.sir (the rules, R1 onward)${foreign?.types ? ', types.dart (the shapes, already written)' : ''} and examples.txt.\n`);
    writeFileSync(join(buildDir, `prompt-${i}.txt`), `${brief}\n\n===== THE CONTRACT =====\n${contract}\n${foreign?.types ? `\n===== types.dart (already in your folder; import it, do not write it) =====\n${foreign.types}\n` : ''}\n===== EXAMPLES (${allExamples.length} visible; more are held back) =====\n${examples.join('\n')}\n`);
    rooms.push({ i, room: relative(root, room), emit: relative(root, emit), prompt: relative(root, join(buildDir, `prompt-${i}.txt`)) });
  }
  writeFileSync(planPath, JSON.stringify({ unit, n, into: target, export: exportName, ext, rooms, ...(keep ? { keep: true } : {}), ...(deps.length ? { composes: deps.map((x) => x.word), decisions: decideMax } : {}), ...(debt.length ? { loose: debt.length } : {}), stagedAt: today() }, null, 1) + '\n');
  console.log(`${lock.export}: ${rules.length} rule(s) written into the contract; ${allExamples.length} answers are visible to builders and the rest are held back.\n`);
  console.log(`Start ${n} independent builders now, all at once, each knowing nothing but its own brief:`);
  for (const r of rooms) console.log(`  builder ${r.i}: give it the text of ${r.prompt}   (it writes ${r.emit})`);
  if (deps.length) console.log(`\nThis is a COMPOSITION of ${deps.map((x) => x.word).join(', ')}: each builder is handed those words to call and may decide ${times(decideMax)}${decideMax === composerCap(root) ? '' : ` (this build's setting; the project's is ${composerCap(root)})`}. Use the composer role (rederive:sir-composer), reading ${rooms[0].room}/BRIEF.md.`); else
  console.log(`\nUse a builder that can only write files (rederive:sir-reemitter, with the prompt text pasted in). For a contract too long to paste, rederive:sir-reemitter-cr reading ${rooms[0].room}/BRIEF.md.`);
  console.log(`Do not write any of these files yourself, and do not show a builder ${keep ? `${target}` : 'the reference'} or another builder's work.${roleNoteText(root, deps.length ? 'composer' : 'builder')}\n\nWhen they have finished: rdv build ${lock.export} --grade`);
  },
  };
  for (const step of todo.steps) await STEPS[step]();
}
/** What is different in a project whose code is not JavaScript: said at the start of a session, so that the agent is never told to do
 *  what does not work here. Empty for a JavaScript project. */
export function languageNote(root) {
  const has = (f) => existsSync(join(root, f)); const out = [];
  if (has('pubspec.yaml')) out.push(['This is a Dart project (Flutter or plain Dart). Everything above holds, with these differences:',
    '- A word is run on the Dart VM, where Flutter does not exist. Put whatever decides something (prices, rules, limits, parsing, state changes) in .dart files that import no Flutter, as functions that take and answer plain data: text, numbers, bool, bytes, List, Map<String, …>, records, and classes that are fields and a constructor. Widgets, providers and the screens call them. rdv refuses to lock a function in a file that imports Flutter, and says so.',
    '- Lock: rdv lock lib/<file>.dart <function> --inputs <inputs.json>. The signature is read from the Dart declaration; nothing has to be typed. A method, a static method, a getter or a method of an extension is <Class or Extension>.<name>; what it is called on is the first argument (a String for an extension on String, the fields of the class for a data class). An enum is written as the name of its value, and is declared once for the project, by rdv, in defs/dart_enums.def.sir (when its values change in the source, change that definition to match, and every word that uses it stops until it is recorded again); a DateTime as ISO text, a Duration in microseconds. A member of an enum is <Enum>.<name>, called on a value of it. A class whose fields are the parameters of a factory constructor (as freezed writes one) is read from that constructor. inputs.json is a list of argument lists; a class or record is written as an object of its fields (a class built on another class of the project has that class\'s fields too, and its own constructor must take them), an absent value as null, and a named parameter takes its place in the order declared. A Future is awaited. A throw is recorded as a refusal.',
    '- A function that changes a class or a list it was handed is recorded with what it left behind, so say in the rules what it changes.',
    '- In code that already exists, most methods live on services, notifiers and controllers that keep state of their own or are built on a framework class. Those cannot be held as they are, and rdv says why. Do not force them: move the part that decides into a function or an extension over plain data, call it from the service, and hold that. Functions that take a callback, a Stream or a type from another package are the same.',
    '- Verified parts: write the function in Dart, lock it with its rules (rdv lock … --rules <file.sir>), then rdv build <name>. Give each builder its BRIEF.md (rederive:sir-reemitter-cr); they write Dart from the contract and never see the code. Then rdv build <name> --grade, rdv challenge <name> and rdv audit <name>, as for any word.',
    '- rdv replay works here: a Dart word is judged on this machine, on hidden cases, because the held-out verifier runs JavaScript only. Its output says so.',
    '- Whole numbers are 64-bit here. In a Flutter web build they are JavaScript numbers, exact only up to 2^53: recorded answers for wider numbers hold for mobile and desktop builds only.',
    '- Not there for Dart yet, so do not try and do not work around: a word composed from other words (DEPENDS-ON), rdv port into Dart, and the shape report (rdv glue --shape). A function that takes a callback or a Stream, or a class built on a class that is not written in the project (other than Equatable: a widget, a notifier), cannot be held as it is. A function whose every input is one of a handful of values (a yes/no, an enum) is locked by recording every input it can be given, however few; it is then held completely and is not built blind. Say in your report which of these you ran into.'].join('\n'));
  if (has('tsconfig.json')) out.push(['This project has TypeScript. Everything above holds, with one thing to know:',
    '- rdv runs a .ts file by having Node remove its types. TypeScript that must be rewritten to run cannot be run that way from Node 26 on: an enum (const enum too), a namespace that holds values, a parameter property (constructor(private x: T)), and import x = require(). Do not write these in new code here. Write a const object with "as const" where you would write an enum, a field and an assignment where you would write a parameter property, a module where you would write a namespace, and import … from where you would write import = require.',
    '- If the project is on TypeScript 5.8 or later, suggest "erasableSyntaxOnly": true in tsconfig.json to the person: the compiler then refuses these itself. Suggest it; do not add it unasked, since it turns existing uses into errors.',
    '- Code that already has one of these and works: do not rewrite it to get a lock. Lock it on Node 22.15 to 25, or lock the JavaScript the build makes from it, and tell the person which.'].join('\n'));
  if (has('go.mod')) out.push(['This is a Go project. Everything above holds, with these differences:',
    '- Lock: rdv lock <file.go> <Function> --sig "<name>(<arg>: <SIR type>, …) -> <SIR type>" --inputs <inputs.json>. The function must be exported. A returned error and a panic are recorded as refusals. A function that changes what it is handed through a pointer, a slice or a map is recorded with what it left behind.',
    '- rdv sweep reports shared state that two things started at once can reach. What it raises are candidates to look at, not proofs.',
    '- Not there for Go yet, so do not try and do not work around: independent builds (rdv build), adversarial passes, audits, rdv port, rdv replay. A Go word is held to its recorded answers and that is all: call it locked, never verified.'].join('\n'));
  return out.join('\n\n');
}
/** The rows of an adversary's attack file. JSON has no escape for a vertical tab, and an adversary probing whitespace writes \v
 *  as other languages do, which made the whole file unreadable and lost every input in it (found on rederive's own Dart readers:
 *  168 and 127 inputs ignored). A \v that stands as an escape is read as the vertical tab it plainly means, and said. */
export function attackRows(text, say = () => {}) {
  try { return JSON.parse(text); } catch (e) {
    let n = 0; const mended = text.replace(/(\\+)v/g, (m, bs) => (bs.length % 2 ? (n++, `${bs}u000b`) : m));
    if (!n) throw e; const rows = JSON.parse(mended); say(`its attack file wrote a vertical tab as \\v ${n} time(s), which JSON does not have; read as the vertical tab`); return rows; }
}

/** What a builder wrote, as something to call. A JavaScript file is imported; a file in another language is run by a harness
 *  written beside it in its room. Throws when it cannot be loaded at all. */
async function loadEmit(root, unit, plan, emit, tag) {
  // a build that was refused as not a composition is not a build of this word: it takes no part in anything that runs the builds
  // (found on rederive's own dartTypeTable: a refused build was run in the adversarial pass and counted as a split)
  if (plan.composes) { const why = notAComposition(readFileSync(emit, 'utf8'), plan.composes.map((word) => ({ word })), { ts: plan.ext === 'ts', max: plan.decisions ?? DEFAULT_COMPOSER_DECISIONS }); if (why) throw new Error(`it is not a composition: ${why}`); }
  if (plan.ext === 'dart') { const sigText = readJson(join(unitDir(root, unit), 'oracles', `${unit}.json`)).sig; return dartRoomFunction(root, readLock(root, unit), sigText, emit); }
  const mod = await import(`${pathToFileURL(emit).href}?${tag}=${Date.now()}`); const fn = mod[plan.export] ?? mod.default; if (typeof fn !== 'function') throw new Error(`it does not export a function named ${plan.export}`); return seamed(fn, emit);
}
async function gradeBuild(root, unit, buildDir, planPath) {
  if (!existsSync(planPath)) die(`Nothing is staged for ${unit}. First: rdv build ${unit} --rules <rules.txt> --into <file>`, 1);
  const plan = JSON.parse(readFileSync(planPath, 'utf8')); let lock = readLock(root, unit); const results = [];
  // WHAT IS DONE WITH EACH BUILDER'S FILE is the word builderNext, asked again after the file has been read as a composition and after it has
  // been loaded, with what each showed. The reading, the loading and the grading stay here.
  for (const r of plan.rooms) { const emit = join(root, r.emit); let fn = null;
    const known = { present: existsSync(emit), composition: Boolean(plan.composes), checked: false, refused: null, loaded: null, broken: null };
    const MORE = { checkComposition: () => { known.checked = true; known.refused = notAComposition(readFileSync(emit, 'utf8'), plan.composes.map((word) => ({ word })), { ts: plan.ext === 'ts', max: plan.decisions ?? DEFAULT_COMPOSER_DECISIONS }) || null; },
      load: async () => { try { fn = await loadEmit(root, unit, plan, emit, 'build'); known.loaded = true; } catch (e) { known.loaded = false; known.broken = String(e?.message ?? e).split('\n')[0]; } } };
    let next = builderNext(known); while (MORE[next]) { await MORE[next](); next = builderNext(known); }
    const END = { missing: () => { results.push({ ...r, missing: true }); }, refused: () => { results.push({ ...r, refused: known.refused }); }, broken: () => { results.push({ ...r, broken: known.broken }); },
      grade: async () => { const g = await gradeUnit(root, unit, fn, { contractOnly: plan.keep === true }); results.push({ ...r, g, exact: g.state === 'ok' }); } };
    await END[next](); }
  const present = results.filter((r) => r.g); const exact = present.filter((r) => r.exact);
  const asked = []; for (const r of plan.rooms) { try { for (const l of readFileSync(join(root, r.room, 'questions.txt'), 'utf8').split('\n')) { const q = builderQuestion(l); if (q !== null) asked.push({ i: r.i, text: q }); } } catch { /* none written */ } }
  // a build that followed the same rules and still answers differently is a question, even when enough others agree: two builds
  // that match the code may both have copied an example the rules never asked for (rederive's own receipt_head: two builds
  // printed "answers from null" from the examples, and the one that dissented was following the contract)
  if (exact.length >= 2) for (const r of present.filter((x) => !x.exact)) for (const m of r.g.misses.slice(0, 2)) asked.push({ i: r.i, text: `A build that followed the same rules gives a different answer for ${call(lock, m.args)}: recorded ${brief(String(m.expected), 80)}, it gave ${brief(String(m.got), 80)}. Either a rule leaves room for both, or the recorded answer is one the rules do not ask for.` });
  { const l = readLock(root, unit); const round = l.buildRounds + 1; writeLock(root, unit, { ...addPoints(l, `builder, round ${round}`, asked.map((q) => q.text)), buildRounds: round }); }
  for (const r of results) { const ran = !(r.missing || r.refused || r.broken);   // what is said of each builder is the word builderLine
    console.log(builderLine({ i: r.i, missing: Boolean(r.missing), refused: r.refused ? brief(r.refused, 200) : null, broken: r.broken ? brief(r.broken, 90) : null, visiblePass: ran ? r.g.visible.pass : 0, visibleOf: ran ? r.g.visible.of : 0, heldPass: ran ? r.g.heldBack.pass : 0, heldOf: ran ? r.g.heldBack.of : 0, exact: Boolean(r.exact) })); }
  { const out = present[0]?.g.outsideContract ?? 0; if (out) console.log(`  ${out} more recorded answer(s) are for calls outside the signature's types. No rule states them, so no builder was asked for them; they still hold the code that stays here.`); }
  // WHAT FOLLOWS THE GRADING IS A PLAN. Whether it is verified, what is said when it is not, the steps that follow and the exit code are the
  // word buildAfter (which asks buildVerdict); each step is one of the small functions below.
  lock = readLock(root, unit);   // with the questions just kept
  const verdict = buildAfter({ exact: exact.length, rooms: plan.rooms.length, name: lock.export, round: lock.buildRounds ?? null, wasBuilt: Boolean(lock.verified) }, Boolean(plan.keep));
  const winner = exact[0]; const target = join(root, plan.into);
  const AFTER = {
  sayAsked: () => { for (const l of buildersUnsure(lock.export, asked.map((q) => ({ i: q.i, text: brief(q.text, 200) })), relative(root, buildDir))) console.log(l); },   // the word buildersUnsure
  sayNotVerified: () => {
    console.log(verdict.opening);
    for (const r of present.filter((x) => !x.exact)) { console.log(`  builder ${r.i} differs on:`); for (const m of r.g.misses.slice(0, 3)) console.log(`    ${call(lock, m.args)}\n        recorded  ${m.expected}\n        it gave   ${m.got}`); }
    console.log(verdict.closing[0]);
  },
    // A BUILD THAT NO LONGER MATCHES IS NOT A BUILD. A word that was built, and whose builds now miss answers recorded since (a
    // rule earned after the build, with inputs that reach it), was reading "candidate, built from N rules" while no build had seen
    // the newest rule (rederive's own explainContract, when TYPE was added to its vocabulary). The earlier build and what rested
    // on it are withdrawn; the word is a draft until it is built again.
  withdrawBuild: () => { { writeLock(root, unit, { ...lock, verified: null, challenges: [], audits: [], points: retirePassPoints(lock.points) }); console.log(verdict.closing[1]); } },
  keepInPlace: async () => {   // the code already here was the source of the answers; two builds that never saw it agree with it, so it stays
    const own = await gradeUnit(root, unit); if (own.state !== 'ok') die(`${lock.export} no longer gives its own recorded answers (run rdv). Fix that, then grade again.`, 1);
    const next = exactLock({ ...lock, challenges: undefined, points: retirePassPoints(lock.points), accepted: undefined, attested: undefined, ...(plan.composes ? { composedFrom: handedNow(root, lock, unit), composedAt: plan.decisions ?? DEFAULT_COMPOSER_DECISIONS } : {}), verified: { at: today(), builders: present.length + results.filter((r) => r.refused).length, agreed: exact.length, visible: winner.g.visible.of, heldBack: winner.g.heldBack.of, builder: winner.i, kept: true, ...(plan.loose ? { loose: plan.loose } : {}), ...(asked.length ? { questions: asked.length } : {}), sourceSha: fileSha(root, lock) } });
    rewriteContract(root, unit, next); writeDictionary(root);
    console.log(`\n${exact.length} independent builds agree with ${plan.into} on every answer. It stays as it is.\n`); console.log(receiptText(root, unit, await gradeUnit(root, unit)));
  },
  install: async () => {
  const bytes = readFileSync(join(root, winner.emit));
  { const there = existsSync(target); const refused = installRefusal({ exists: there, same: there && readFileSync(target).equals(bytes), replace: flag('--replace'), into: plan.into, name: lock.export }); if (refused !== null) die(refused, 1); }   // the word installRefusal
  mkdirSync(dirname(target), { recursive: true }); copyFileSync(join(root, winner.emit), target);   // byte for byte: what was graded is what is installed
  const next = exactLock({ ...lock, source: plan.into, export: plan.export, symbol: plan.keep && !lock.reference ? lock.symbol ?? undefined : undefined,   // code kept where it stands keeps the name it has there
    lang: plan.ext === 'ts' ? 'ts' : 'js', strength: undefined,
    challenges: undefined, points: retirePassPoints(lock.points), accepted: undefined, attested: undefined,   // a rebuild clears an attestation
    ...(plan.composes ? { composedFrom: handedNow(root, lock, unit), composedAt: plan.decisions ?? DEFAULT_COMPOSER_DECISIONS } : {}), verified: { at: today(), builders: present.length + results.filter((r) => r.refused).length, agreed: exact.length, visible: winner.g.visible.of, heldBack: winner.g.heldBack.of, builder: winner.i, ...(plan.loose ? { loose: plan.loose } : {}), ...(asked.length ? { questions: asked.length } : {}), sourceSha: sha(bytes.toString('utf8')) } });
  rewriteContract(root, unit, next); if (wantStrength(root)) await refreshStrength(root, unit); writeDictionary(root);
  console.log(`\nInstalled builder ${winner.i}'s file, unchanged, at ${plan.into}.\n`); console.log(receiptText(root, unit, await gradeUnit(root, unit)));
  },
  };
  for (const step of verdict.steps) await AFTER[step]();
  if (verdict.exit) process.exit(verdict.exit);
}

// ---- challenge: an adversarial pass. Before a pending word can even be offered to a person, something has to try to break
// it. Adversaries see the rules and the visible answers, never the code, and write attack inputs and questions. Every build
// from the last `rdv build` is then run on the attack inputs: where builds that followed the same rules give different
// answers, the rules allow two behaviours. The questions are for the person. (Builders of one model family tend to share a
// reading, so agreement here is weak comfort; the questions are the stronger half.)
/** The child of an adversarial pass: run every build on the attack inputs from <from> on, and after each write one line, {i} when
 *  the builds agree and {i, answers} when they do not. The parent kills it when a line is late. */
async function runAttacks(root, unit, from) {
  const lock = readLock(root, unit); const dir = unitDir(root, unit); const plan = JSON.parse(readFileSync(join(dir, 'build', 'plan.json'), 'utf8')); const attacks = JSON.parse(readFileSync(join(dir, 'challenge', 'run-input.json'), 'utf8'));
  const builds = []; for (const r of plan.rooms) { const emit = join(root, r.emit); if (!existsSync(emit)) continue; try { builds.push({ i: r.i, fn: await loadEmit(root, unit, plan, emit, 'run') }); } catch { /* as in the parent */ } }
  const clock = lock.clock ? Date.parse(lock.clock) : CLOCK;
  for (let i = from; i < attacks.length; i++) { const runs = []; for (const b of builds) { try { runs.push(await settled(runOnce(b.fn, decodeLegacy(attacks[i]), clock), clock)); } catch { runs.push({ threw: 'could not be run' }); } }
    const out = runs.some((x) => !sameJudged(runs[0], x)) ? { i, answers: runs.map((x, k) => ({ builder: builds[k].i, gave: 'threw' in x ? 'an error' : brief(written(x.value) ?? String(x.value), 70), full: 'threw' in x ? { threw: String(x.threw).slice(0, 300) } : { value: written(x.value) ?? String(x.value) } })) } : { i };
    writeSync(1, JSON.stringify(out) + '\n'); }
}
async function cmdChallenge() {
  const [named] = positional(); const root = opt('--root') ? real(opt('--root')) : findRoot(); const unit = findUnit(root, named);
  const usage = 'usage: rdv challenge <name> [--n 2]      stage adversaries that try to break a built word\n       rdv challenge <name> --grade      run every build on their attack inputs and collect their questions';
  if (!unit) die(named ? `nothing called ${named} is held here.\n${usage}` : usage);
  const lock = readLock(root, unit); const dir = unitDir(root, unit); const planPath = join(dir, 'build', 'plan.json');
  const early = flag('--with-build') && !flag('--grade');   // staged in the same wave as a build (rdv harden): an adversary works from the contract alone, and that build is graded before the attack is
  // THE FLOW IS A PLAN. What is on disk is gathered once; the word challengePlan answers the refusal that stops the command or the steps it
  // takes, in order, and each step is one of the small functions below. Whether there is a build to attack, and whether the code is still
  // that build, is the word challengeRefusal; what a graded pass amounts to and what follows from it is the word challengeAfter.
  const first = challengeRefusal({ name: lock.export, built: Boolean(lock.verified), early, staged: existsSync(planPath), sameCode: lock.verified ? sameCodeAs(root, lock, lock.verified.sourceSha) : false });
  const mode = flag('--grade') ? 'grade' : 'stage'; const cdir = join(dir, 'challenge'); const staged = existsSync(join(cdir, 'plan.json'));
  const plan = first === null ? JSON.parse(readFileSync(planPath, 'utf8')) : null; const pass = early ? 1 : lock.challenges.length + 1;   // grading the build sets the earlier passes aside, so the pass staged with it is the first
  const cplan = first === null && mode === 'grade' && staged ? JSON.parse(readFileSync(join(cdir, 'plan.json'), 'utf8')) : null; const attacks = [], seenIn = new Set(), questions = []; let present = 0, unreadable = 0;
  for (const r of cplan?.rooms ?? []) { const a = join(root, r.room, 'attack.json'), q = join(root, r.room, 'questions.txt'); let got = false;
    if (existsSync(a)) { try { for (const row of attackRows(readFileSync(a, 'utf8'), (why) => console.log(`  adversary ${r.i}: ${why}`))) { if (!Array.isArray(row)) continue; const k = JSON.stringify(row); if (!seenIn.has(k)) { seenIn.add(k); attacks.push(row); } } got = true; } catch { unreadable++; console.log(`  adversary ${r.i}: its attack file is not a JSON list, ignored`); } }
    if (existsSync(q)) { got = true; for (const line of readFileSync(q, 'utf8').split('\n')) { const asked = questionLine(line); if (asked !== null) questions.push({ from: r.i, text: asked }); } }
    if (got) present++; }
  const builds = []; if (present) for (const r of plan.rooms) { const emit = join(root, r.emit); if (!existsSync(emit)) continue; try { builds.push({ i: r.i, fn: await loadEmit(root, unit, plan, emit, 'challenge') }); } catch { /* a build that no longer loads takes no part */ } }
  const todo = challengePlan({ name: lock.export, mode, refusal: first, staged, wrote: present, builds: builds.length });
  if (todo.refusal !== null) die(todo.refusal, 1);
  const clock = lock.clock ? Date.parse(lock.clock) : CLOCK; const differ = [], slow = []; let outside = 0, verdict = null, clean = false, withPoints = null, next = null;   // what the steps hand on to each other
  const AFTER = {
  report: () => {
  writeFileSync(join(cdir, 'questions.md'), questions.map((q, k) => `${k + 1}. (adversary ${q.from}) ${q.text.replace(/^\s*(Q?\d+[.):]|[-*])\s+/, '')}`).join('\n') + '\n');
  console.log(passHeader({ pass: cplan.pass, name: lock.export, adversaries: present, ran: attacks.length, builds: builds.length, outside }));   // the word passHeader
  { const late = slowSays(slow.map((a) => call(lock, a.map((x) => written(x) ?? String(x)))), Number(process.env.RDV_ATTACK_SECONDS ?? 20)); if (late !== null) console.log(late); }   // the word slowSays
  if (differ.length) { console.log(`\n${differ.length} input(s) where builds that followed the same rules give different answers. The rules allow two behaviours here:`);
    for (const d of differ.slice(0, 6)) console.log(`    ${call(lock, d.args.map((x) => written(x) ?? String(x)))}\n${d.answers.map((a) => `        builder ${a.builder} gave  ${a.gave}`).join('\n')}`);
  }
  console.log(verdict.says);
  const before = lock.points.length; withPoints = addPoints(lock, `adversary, pass ${cplan.pass}`, [...differ.map((d) => `Builds that followed the same rules give different answers for ${call(lock, d.args.map((x) => written(x) ?? String(x)))}: ${d.answers.map((a) => `builder ${a.builder} gave ${a.gave}`).join('; ')}. Which is right, and which rule says so? (The whole input is in challenge/splits.json.)`), ...slow.map((a) => `No build answered within ${Number(process.env.RDV_ATTACK_SECONDS ?? 20)} seconds for ${call(lock, a.map((x) => written(x) ?? String(x)))}. Does the contract cover this call, and what does it say about how long it takes?`), ...questions.map((q) => q.text)]); const added = withPoints.points.length - before;
  if (questions.length) console.log(`\nThe adversaries asked ${questions.length} question(s); ${added} are new points. They are yours to answer, from the contract, and ${lock.export} is not a candidate until none is open: rdv questions ${lock.export}`);
  },
  keepQuestions: () => { writeLock(root, unit, withPoints); writeDictionary(root); },   // its questions are kept; no pass is recorded; exit 3 tells rdv harden to stage the adversaries again
  recordPass: () => {
  // grading the same staged pass again (after a tool fix, say) replaces its record; it is not a second pass
  const gradedPath = join(cdir, 'graded.json'); const again = existsSync(gradedPath) && JSON.parse(readFileSync(gradedPath, 'utf8')).pass === cplan.pass && lock.challenges.length > 0; writeFileSync(gradedPath, JSON.stringify({ pass: cplan.pass, at: today() }) + '\n');
  next = { ...withPoints, challenges: [...(again ? lock.challenges.slice(0, -1) : lock.challenges), { at: today(), adversaries: present, inputs: attacks.length, disagreements: differ.length, questions: questions.length, clean }] };
  writeLock(root, unit, next);
  },
  keepInputs: async () => {
  {   // the inputs every build agreed on now hold the code steady too. They are the code's own answers, and are labelled so.
    const batches = readBatches(root, unit); const id = Math.max(0, ...batches.map((b) => b.id)) + 1; const old = readJson(join(dir, 'oracles', `${unit}.json`)); const sig = parseSig(old.sig); const fixed = sig.args.filter((a) => !a.rest).length;
    // AN ATTACK INPUT IS KEPT ONLY IF ITS ANSWER IS EVIDENCE SOMEONE CAN READ. Adversaries go for the edges, and the edge of a limit can
    // answer with everything up to it: rederive's own hunkLines kept eight attack inputs whose answers were a million numbers each, and
    // its recorded answers went from 146 KB to 454 MB in one pass. Such an input was run and the builds agreed on it; it is not kept.
    const padded = attacks.map((a) => (a.length < fixed ? [...a, ...Array.from({ length: fixed - a.length }, () => ({ __t: 'undef' }))] : a)); const keepable = [], heavy = [];
    { const live = await loadFn(root, next); const limit = answerLimit(); for (const x of padded) { let big = 0; try { const one = flatten([{ id, class: 'self', inputs: [x] }]); const c1 = await capture(live, sig, one.inputs, one.tags, one.anchors); big = Math.max(0, ...c1.shared.map(answerBytes)); } catch { /* an input that cannot be captured alone is left to the capture below */ } (big > limit ? heavy : keepable).push(big > limit ? { x, big } : x); }
      if (heavy.length) console.log(`  ${heavy.length} attack input(s) were run, and the builds agreed on them, but they are not kept as recorded answers: the answer to each is larger than ${sizeText(limit)} (the largest ${sizeText(Math.max(...heavy.map((h) => h.big)))}, for ${call(next, heavy[0].x)}). An answer that size is no use as evidence.`); }
    if (keepable.length) batches.push({ id, class: 'self', cite: `attack inputs from adversarial pass ${cplan.pass}, on which every build agreed`, at: today(), afterBuild: true, inputs: keepable });
    const flat = flatten(batches); let cap = null; try { cap = await capture(await loadFn(root, next), sig, flat.inputs, flat.tags, flat.anchors); } catch { /* the pass still stands; the inputs are just not added */ }
    if (cap && !cap.anchorMisses.length) { next = exactLock({ ...next, sources: sourceMeta(batches), setAside: cap.aside, strength: undefined }); const about = explain(readFileSync(join(dir, 'sir', `${unit}.sir`), 'utf8')).sections.find((x) => x.id === 'what')?.items[0]?.text;
      writeUnit(root, unit, { lock: next, sigText: old.sig, about, cap }); writeBatches(root, unit, batches); if (wantStrength(root)) await refreshStrength(root, unit); } }
  },
  receipt: async () => { writeDictionary(root); console.log(''); console.log(receiptText(root, unit, await gradeUnit(root, unit))); },
  };
  const STEPS = {
  stageAdversaries: () => {
    const n = countOption(opt('--n') ?? null, 2, 1); const contract = readFileSync(join(dir, 'sir', `${unit}.sir`), 'utf8').split('\n').filter((l) => !/^ORACLE value|^ANCHOR |^PROVENANCE |^NOTE /.test(l)).join('\n'); const examples = shownExamples(visibleExamples(root, unit), 40, 14000);   // an adversary works from the rules; a prompt too long to be read whole hides them
    const advDeps = dependsOn(root, { ...lock, unit }).filter((d) => !d.missing); const answered = settledDigest(lock.points, 40);
    rmSync(cdir, { recursive: true, force: true }); const rooms = [];
    for (let i = 1; i <= n; i++) { const room = join(cdir, `room-${i}`); mkdirSync(room, { recursive: true });
      const text = [`You are an adversary. Below are the written rules for one function, ${lock.export}, and some recorded answers. You have not seen its code and must not look for it. Your job is to find where it could be wrong.`, '',
        `Write two files and nothing else.`,
        ...(advDeps.length ? [`This function is a COMPOSITION: it is made by calling other words, each of which has rules of its own and has been attacked on its own. Do not attack what a word does inside; that is not this contract's to answer. Attack the WIRING: which word is called first and with what; what is passed from one to the next; an answer the first word can give that the next was never meant to take; an input on which one word throws, and whether the other is still called; the one thing these rules decide for themselves, if they decide anything; and any input where calling the words in another order, or skipping one, would give a different answer.${advDeps.some((x) => x.lock.state) ? ' One of these words CHANGES what it is handed. That is where the order of the calls shows: look for inputs where a word that reads a value gives a different answer before the change than after it, and for a value that must not have been changed when the composition refuses.' : ''}`, 'The words it calls:', ...advDeps.map((x) => wordFace(root, x)), 'In your questions, ask about the wiring. A question about what one of those words does belongs to that word.', ''] : []),
        `1. ${join(room, 'attack.json')}: a JSON list of argument lists, at least 40, each one a call to ${lock.export}(${parseSig(readJson(join(dir, 'oracles', `${unit}.json`)).sig).args.map((a) => a.name).join(', ')}). Choose inputs where two careful programmers following these same rules might give different answers: where a rule can be read two ways, where two rules collide, at every boundary a rule names, and inputs the rules never mention at all. The file must be strict JSON, or none of it can be read: inside a string the only escapes are \\" \\\\ \\/ \\b \\f \\n \\r \\t and \\u with four hexadecimal digits. There is no \\v, \\0 or \\x: write a vertical tab as \\u000b.`,
        `2. ${join(room, 'questions.txt')}: the questions you would put to the person who wants this function, one per numbered line. Each place the rules are silent, can be read two ways, or lean on a convention nobody stated. For each, say what would change in the answers.`,
        'Write no code. Reply with one line: how many inputs and how many questions.', '', '===== THE RULES =====', contract, '',
        ...(answered.length ? [`===== ALREADY ANSWERED (${answered.length}) =====`, 'These were asked before and are settled. Do not ask them again. Where an answer says an input is outside the contract (SIG, ENVELOPE), an attack input of that kind proves nothing: spend your inputs elsewhere.', ...answered, ''] : []), `===== SOME RECORDED ANSWERS (${examples.length}) =====`, ...examples].join('\n');
      writeFileSync(join(cdir, `prompt-${i}.txt`), text + '\n'); rooms.push({ i, room: relative(root, room), prompt: relative(root, join(cdir, `prompt-${i}.txt`)) }); }
    writeFileSync(join(cdir, 'plan.json'), JSON.stringify({ pass, rooms }, null, 1) + '\n');
    console.log(`Adversarial pass ${pass} on ${lock.export}. Start ${n} adversaries now, each given only the text of its own prompt file (a write-only role, rederive:sir-reemitter):`);
    for (const r of rooms) console.log(`  adversary ${r.i}: ${r.prompt}`);
    console.log(`Do not write their files yourself and do not show them the code.${roleNoteText(root, 'adversary')}\n\nWhen they have finished: rdv challenge ${lock.export} --grade`);
  },
  setAsideOutside: () => {
  // THE CONTRACT COVERS ITS SIGNATURE'S TYPES AND NO MORE. An attack input that is not a value of those types (none where a record is
  // declared, a record with a field left out) asks about something the contract never promised, so two builds differing there is
  // not a split of the rules. Such inputs are set aside and counted. A host-only word takes its language's values, so nothing is set aside.
  if (!hostOnly(lock.contract?.dirs ?? [])) { let asig = null; try { asig = parseSig(readJson(join(dir, 'oracles', `${unit}.json`)).sig); } catch { /* no typed signature: every input is run */ }
    if (asig) { const fits = (raw) => { try { const a = decodeLegacy(raw); const fixed = asig.args.filter((x) => !x.rest).length; if (asig.args.some((x) => x.rest) ? a.length < fixed : a.length > asig.args.length) return false; a.forEach((x, j) => encode(x, argTypeAt(asig, j))); return true; } catch { return false; } };
      const kept = attacks.filter(fits); outside = attacks.length - kept.length; attacks.length = 0; attacks.push(...kept); } }
  },
  runAttacks: async () => {
  // AN ATTACK INPUT MAY NEVER ANSWER (a legal length of four thousand million makes a loop of that many turns). The inputs are run in
  // a child that reports after each one; an input that has not answered within the limit is set aside, counted and raised as a point,
  // and the child is started again on the next. The grader itself never waits on a word.
  { const inPath = join(cdir, 'run-input.json'); writeFileSync(inPath, JSON.stringify(attacks)); const limit = Number(process.env.RDV_ATTACK_SECONDS ?? 20) * 1000; let at = 0;
    while (at < attacks.length) { const upTo = await new Promise((done) => { let seen = at, buf = '', timer = null; const child = spawn(process.execPath, [...process.execArgv, process.argv[1], 'challenge-run', unit, String(at), '--root', root], { stdio: ['ignore', 'pipe', 'inherit'] });
        const arm = () => { clearTimeout(timer); timer = setTimeout(() => child.kill('SIGKILL'), limit); }; arm();
        child.stdout.on('data', (d) => { buf += d; let nl; while ((nl = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, nl); buf = buf.slice(nl + 1); let r; try { r = JSON.parse(line); } catch { continue; } if (r.answers) differ.push({ args: attacks[r.i], answers: r.answers }); seen = r.i + 1; arm(); } });
        child.on('close', () => { clearTimeout(timer); done(seen); }); });
      if (upTo < attacks.length) { slow.push(attacks[upTo]); at = upTo + 1; } else at = upTo; }
    rmSync(inPath, { force: true }); if (slow.length) { const gone = new Set(slow); const kept = attacks.filter((a) => !gone.has(a)); attacks.length = 0; attacks.push(...kept); } }
  // an input that split the builds is kept whole (the report shows it cut short) and is a point of its own: the rules allow two behaviours there
  writeFileSync(join(cdir, 'splits.json'), JSON.stringify(differ.map((d) => ({ args: d.args, answers: d.answers.map((a) => ({ builder: a.builder, ...a.full })) })), null, 1) + '\n');
  },
  followUp: async () => {
    verdict = challengeAfter({ name: lock.export, ran: attacks.length, splits: differ.length, unreadable, outside, slow: slow.length }); clean = verdict.kind === 'clean';
    for (const step of verdict.steps) await AFTER[step]();
    process.exit(verdict.exit);
  },
  };
  for (const step of todo.steps) await STEPS[step]();
}

// ---- harden: one command for the whole of a word's hardening. The stages a word goes through (independent builds, adversaries,
// readers of the code, a differ, a settler) were five commands run one after another, each waited for. An adversary needs only the
// contract and a reader only the code, so they are staged in the same wave as the builders, and the differ and the settler together
// after it: two waits, not five. What comes next is decided by the word hardenPlan, from what is on disk; how many agents a word
// gets is decided by the word effortFor, from the project's setting. Every step is an rdv command that can still be run alone.
/** The project's setting for how many agents harden a word (.rederive/config.json, "effort"). What it is, read over the defaults, is the word effortSetting; a setting that is not whole numbers is refused, not guessed at. */
function projectEffort(root) { const e = effortRaw(root);   // the project's file over the one for every project, key by key
  const m = effortSetting(e ?? null);
  if (!m) die('.rederive/config.json: "effort" must be whole numbers, as in { "smallUpTo": 2, "small": { "builders": 2, "adversaries": 1, "readers": 1, "askers": 0 }, "full": { "builders": 3, "adversaries": 2, "readers": 2, "askers": 1 } }', 1);
  return m; }
/** How many things a word's own code decides, as rdv glue counts them. What cannot be measured (no code yet, another language) is not small. */
function ownDecisions(root, lock) { const symbol = lock.symbol ?? lock.export;
  try { return shapeIn(readFileSync(join(root, lock.source), 'utf8'), { ts: /\.[mc]?ts$/.test(lock.source) }).filter((f) => f.fn === symbol || f.fn.startsWith(`${symbol}.`)).reduce((n, f) => n + f.decisions, 0) || (symbol && /\.[mc]?[jt]s$/.test(lock.source) ? 0 : Number.MAX_SAFE_INTEGER); } catch { return Number.MAX_SAFE_INTEGER; } }
const rulesSha = (lock) => sha(JSON.stringify(lock.rules));
const planOf = (path) => { try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return null; } };
/** Asking first: askers read a word's contract for gaps before anything is built from it, so a gap costs one short wait and not a whole build.
 *  What is on disk about it: the AskFacts the word askNext decides from. */
const askLines = (root, room) => { try { return readFileSync(join(root, room, 'questions.txt'), 'utf8').split('\n').map((l) => questionLine(l)).filter((q) => q !== null); } catch { return []; } };   // which lines are questions is the word questionLine
function askFacts(root, unit, staff, restarting, kept) { const plan = planOf(join(unitDir(root, unit), 'ask', 'plan.json')); const rooms = plan?.rooms ?? [];
  return { askers: staff.askers, restarting, stage: plan?.stage ?? 'none', hardenedSince: kept?.stage === 'done', askersOut: rooms.length, askersIn: rooms.filter((x) => existsSync(join(root, x.room, 'questions.txt'))).length, asked: rooms.reduce((n, x) => n + askLines(root, x.room).length, 0) }; }
/** Stage the askers. Each is given the contract and some recorded answers, never the code, and writes questions only. A hardening that had run to its end is forgotten: this is a new one. */
function stageAsk(root, unit, n) { const lock = readLock(root, unit); const dir = unitDir(root, unit); const adir = join(dir, 'ask'); rmSync(adir, { recursive: true, force: true }); rmSync(join(dir, 'harden.json'), { force: true });
  const contract = readFileSync(join(dir, 'sir', `${unit}.sir`), 'utf8').split('\n').filter((l) => !/^ORACLE value|^ANCHOR |^PROVENANCE |^NOTE /.test(l)).join('\n'); const examples = shownExamples(visibleExamples(root, unit), 40, 14000); const answered = settledDigest(lock.points, 40); const rooms = [];
  for (let i = 1; i <= n; i++) { const room = join(adir, `room-${i}`); mkdirSync(room, { recursive: true });
    writeFileSync(join(room, 'BRIEF.md'), [`You are asked to read the written rules for one function, ${lock.export}, before anyone builds it. You have not seen its code and must not look for it. Several programmers will each build it from these rules alone, without talking to each other. Your job is to find every place where two careful programmers could follow these rules and still write functions that give different answers.`, '',
      `Write one file and nothing else: ${join(room, 'questions.txt')}`, 'One question per numbered line (1. 2. 3.). For each: the input or kind of input, the two readings, and what each reading would answer. Look at every boundary a rule names, every word a rule uses without saying what it means (white space, a letter, a digit, empty, the same), every kind of input the signature allows and no rule mentions, and every recorded answer no rule accounts for.',
      'Ask only what the rules below do not already settle. If they settle everything, write the file with the one line: nothing to ask. Write no code and no test inputs. Reply with one line: how many questions.', '', '===== THE RULES =====', contract, '',
      ...(answered.length ? [`===== ALREADY ANSWERED (${answered.length}) =====`, 'These were asked before and are settled. Do not ask them again.', ...answered, ''] : []), `===== SOME RECORDED ANSWERS (${examples.length}) =====`, ...examples].join('\n') + '\n');
    rooms.push({ i, room: relative(root, room) }); }
  writeFileSync(join(adir, 'plan.json'), JSON.stringify({ stage: 'out', rooms, at: today() }, null, 1) + '\n');
  console.log(`${lock.export}: before anything is built, ${n === 1 ? 'one asker reads' : `${n} askers read`} its contract for gaps. Start ${n === 1 ? 'this agent' : `these ${n} agents, all at once`}. Each reads only the file named for it (a role that can only read and write files, rederive:sir-reemitter-cr):`); for (const r of rooms) console.log(`  ${startLine(root, 'asker', `asker ${r.i}`, `${r.room}/BRIEF.md`)}`); for (const l of roleNote(root, 'asker')) console.log(l);   // the agent a role is started as, where the project names one (rdv config agents)
  console.log(`Do not write their files yourself and do not show them the code. (How many ask first is .rederive/config.json, "effort", "askers"; 0 is nobody.)\n\nWhen ${n === 1 ? 'it has' : 'they have'} finished: rdv harden ${lock.export}`); }
/** Record what the askers asked as points about the word, and say so. */
function collectAsk(root, unit) { const dir = unitDir(root, unit); const planPath = join(dir, 'ask', 'plan.json'); const plan = planOf(planPath); const lock = readLock(root, unit);
  const texts = plan.rooms.flatMap((x) => askLines(root, x.room)); const now = addPoints(lock, 'asker, before any build', texts); const added = now.points.length - lock.points.length; writeLock(root, unit, now);
  writeFileSync(planPath, JSON.stringify({ ...plan, stage: 'answered', asked: texts.length, at: today() }, null, 1) + '\n');
  console.log(texts.length ? `${lock.export}: the askers raised ${texts.length} question(s) about its contract before anything was built, ${added} of them new.` : `${lock.export}: the askers found nothing to ask about its contract.`); return texts.length; }
/** What is on disk about one word's hardening: the HardenFacts the word hardenPlan decides from. */
function hardenFacts(root, unit, kept) { const lock = readLock(root, unit); const dir = unitDir(root, unit); const there = (rel) => existsSync(join(root, rel));
  const b = planOf(join(dir, 'build', 'plan.json'))?.rooms ?? [], a = planOf(join(dir, 'challenge', 'plan.json'))?.rooms ?? [], r = planOf(join(dir, 'audit', 'plan.json'))?.readers ?? [];
  return { stage: kept?.stage ?? 'none', built: Boolean(lock.verified), codeChanged: fileSha(root, lock) !== (kept?.sourceSha ?? null), contractChanged: rulesSha(lock) !== (kept?.rulesSha ?? null),
    buildersOut: b.length, buildersIn: b.filter((x) => there(x.emit)).length, adversariesOut: a.length, adversariesIn: a.filter((x) => there(join(x.room, 'attack.json')) && there(join(x.room, 'questions.txt'))).length,   // an adversary writes two files, the questions last: one that has written only its attack is not finished
    readersOut: r.length, readersIn: r.filter((x) => there(x.reading)).length,
    differIn: existsSync(join(dir, 'audit', 'differences.txt')), settling: Boolean(kept?.settling), answersIn: existsSync(join(dir, 'settle', 'answers.json')) }; }
async function cmdHarden() {
  const [named] = positional(); const root = opt('--root') ? real(opt('--root')) : findRoot(); const unit = findUnit(root, named);
  const usage = 'usage: rdv harden <name> [--rules <rules.txt>] [--effort small|full]      take the next step in hardening a word, and say which agents to start\n       Run it again each time the agents it named have finished. Where the project setting asks for it, askers read the contract for gaps first. Then it stages builders, adversaries and readers together, then the differ and the settler together, then grades.';
  if (!unit) die(named ? `nothing called ${named} is held here.\n${usage}` : usage);
  const lock = readLock(root, unit); const dir = unitDir(root, unit); const keptPath = join(dir, 'harden.json'); const name = lock.export; let kept = planOf(keptPath);
  for (const line of hardenTurnedOff(root)) console.log(line);   // a step the project turned off (rdv config) is said, never silently skipped
  const sw = hardenSwitches(root);
  const effort = projectEffort(root); const asked = opt('--effort'); const forced = effortAsked(asked ?? null, effort); if (forced === null) die(`--effort is small or full.\n${usage}`);   // what --effort makes of the project's setting is the word effortAsked
  const staff = effortFor(asked ? 0 : ownDecisions(root, lock), forced);
  const facts = hardenFacts(root, unit, kept); const afacts = askFacts(root, unit, staff, hardenRestarts(facts), kept);
  // asking first: one decision, taken by the word askNext. Each answer names what is done and whether the hardening goes on in this run
  const ASK = { pass: () => true, wait: () => { console.log(`${name}: still waiting for the askers. ${afacts.askersIn} of ${afacts.askersOut} have written their file.\nWhen they have finished: rdv harden ${name}`); return false; },
    stageAsk: () => { stageAsk(root, unit, staff.askers); return false; }, collectAndPass: () => { collectAsk(root, unit); console.log(''); return true; },
    collect: () => { collectAsk(root, unit); console.log(`Answer them now, while changing the contract costs nothing: rdv questions ${name}\nFor each, name the line of the contract that settles it, or add the rule that does and record it (rdv lock ${name} --rules <file>); record the answers with rdv settle ${name} --answers <file>.\nThen build it: rdv harden ${name}`); return false; } };
  if (!ASK[askNext(afacts)]()) return;
  kept = planOf(keptPath); const steps = hardenPlan(hardenFacts(root, unit, kept), sw.attack, sw.audit);
  // which rdv command a step is, what a step that ran means for the hardening, and what is remembered after it, are words (hardenCommand, hardenStepOutcome, hardenKept)
  const how = { name, builders: staff.builders, adversaries: staff.adversaries, readers: staff.readers, rules: opt('--rules') ?? null, decisions: opt('--decisions') ?? null, loose: flag('--loose'), replace: flag('--replace'), answers: join(dir, 'settle', 'answers.json') };
  if (steps[0] === 'wait') { console.log(hardenWaiting(name, hardenFacts(root, unit, kept))); return; }
  // what is done once a step has run (say what it printed; then stop, or stage the adversaries again, or remember how far it has come) is
  // the word hardenStepThen, which asks hardenStepOutcome and attackRestage; which agents are then named is the word hardenAgents
  for (const step of steps) { const command = hardenCommand(step, how);
    const r = spawnSync(process.execPath, [...process.execArgv, process.argv[1], ...command, '--root', root], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); const said = `${r.stdout ?? ''}${r.stderr ?? ''}`.trimEnd();
    const THEN = { say: () => { console.log(`${said}\n`); },
      stop: () => { console.log(`rdv harden stopped at: rdv ${command.join(' ')}\nPut that right, then: rdv harden ${name}`); process.exit(1); },
      restage: () => {   // the attack ran no input: that is not a pass, so the adversaries are staged again and the hardening waits for them
      const again = hardenCommand('stageAttack', how); const s = spawnSync(process.execPath, [...process.execArgv, process.argv[1], ...again, '--root', root], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
      if (s.status !== 0) { console.log(`${`${s.stdout ?? ''}${s.stderr ?? ''}`.trimEnd()}\n\nrdv harden stopped at: rdv ${again.join(' ')}\nPut that right, then: rdv harden ${name}`); process.exit(1); }
      for (const line of hardenStartText(name, planOf(join(dir, 'challenge', 'plan.json')).rooms.map((x) => startLine(root, 'adversary', `adversary ${x.i}`, x.prompt)), false, staff, namedOnLine(root, 'adversary'), sw.attack, sw.audit)) console.log(line);
        process.exit(1); },
      remember: () => { const now = readLock(root, unit); const keep = hardenKept(step, kept?.stage ?? 'none', Boolean(kept?.settling), settingNow(root, 'harden.settle').value === 'on' ? openPoints(now).length : 0, sw.attack, sw.audit); /* with the settler turned off (rdv config) there are no points for a settler: they stay the coding agent's */ kept = { stage: keep.stage, sourceSha: fileSha(root, now), rulesSha: rulesSha(now), settling: keep.settling, staff, at: today() }; writeFileSync(keptPath, JSON.stringify(kept, null, 1) + '\n'); } };
    for (const act of hardenStepThen(step, r.status)) THEN[act]();
  }
  const rel = (pth) => relative(root, pth); const agents = [];
  // each line names the agent its role is started as, where the project names one (rdv config agents); a composition's builders are composers
  const bplan = planOf(join(dir, 'build', 'plan.json')); const brole = bplan?.composes ? 'composer' : 'builder'; const roles = [];
  const NAMED = { builders: () => { roles.push(brole); for (const x of bplan.rooms) agents.push(startLine(root, brole, `builder ${x.i}`, `${x.room}/BRIEF.md`)); }, adversaries: () => { roles.push('adversary'); for (const x of planOf(join(dir, 'challenge', 'plan.json')).rooms) agents.push(startLine(root, 'adversary', `adversary ${x.i}`, x.prompt)); },
    readers: () => { roles.push('reader'); for (const x of planOf(join(dir, 'audit', 'plan.json')).readers) agents.push(startLine(root, 'reader', `reader ${x.i}`, `${x.room}/BRIEF.md`)); }, differ: () => { roles.push('differ'); agents.push(startLine(root, 'differ', 'differ', rel(join(dir, 'audit', 'DIFF.md')))); }, settler: () => { roles.push('settler'); agents.push(startLine(root, 'settler', 'settler', rel(join(dir, 'settle', 'BRIEF.md')))); } };
  for (const who of hardenAgents(steps, Boolean(kept.settling), sw.attack, sw.audit)) NAMED[who]();
  for (const line of hardenStartText(name, agents, steps.includes('stageBuild'), staff, roles.some((r) => namedOnLine(root, r)), sw.attack, sw.audit)) console.log(line);
}

// ---- port: the same word in another language. A SIR unit is a primary plus one file per language; a port is that file for
// the new language and independent builds of it, graded on the same recorded answers. Nothing here knows any language: the
// native signature, what a builder is told to write, how its work is checked and called all come from the language's driver
// (cli/lang/drivers.mjs), and the grading is this rdv's own judge, the one that grades everything else.
const NO_HAND = 'This is a missing tool, not a reason to translate the word by hand: stop here and tell the person what is missing.';
async function driverOrDie(lang) {
  const usage = `usage: rdv port <name> --lang <language> [--n 2]      write the word's language file and stage independent builders\n       rdv port <name> --lang <language> --grade      grade what they built on the held-back answers\nLanguages a word can be ported to on this machine: ${portLanguages().join(', ') || '(none)'}. Another is added with: rdv driver add <folder or package>`;
  if (!lang) die(usage); if (HOST_LANGUAGES.includes(lang)) die(`A word is held in JavaScript or TypeScript directly (rdv lock, rdv build); it is not ported there.\n${usage}`);
  let driver; try { driver = await loadDriver(lang); } catch (e) { die(`The ${lang} driver on this machine cannot be used: ${e.message}\n${NO_HAND}`, 1); }
  if (!driver) die(`rdv port: no driver for "${lang}" is installed on this machine.\n${usage}\n${NO_HAND}`);
  return driver;
}
// rdv port, as steps: the words portStart, portReady and portStage say which of these run, and in what order
const portBinding = (c) => { c.primary = readFileSync(c.primaryPath, 'utf8'); return `PRIMARY-SHA256 ${canonicalSha(c.primary)}`; };
const PORT_STEPS = {
  refuseUnnamed: () => die('rdv port: name the word to port.'),
  refuseNotHeld: (c) => die(`nothing called ${c.named} is held here.`),
  open: (c) => { c.dir = unitDir(c.root, c.unit); c.oracle = readJson(join(c.dir, 'oracles', `${c.unit}.json`)); c.primaryPath = join(c.dir, 'sir', `${c.unit}.sir`); },
  refuseNoRules: (c) => die(portRefusal({ name: c.lock.export, rules: 0, hostLang: null, hostWhy: '', untyped: false, sig: '', rulesPath: null }), 1),
  readSig: async (c) => { const { lock, oracle } = c;
    // the signature with its named types still named: a driver may give a named record a real type of its own (a struct)
    const sig = lock.sigNamed ? parseSig(lock.sigNamed, envOfLock(lock)) : parseSig(oracle.sig); if (lock.state) sig.state = { index: lock.state.index };
    const host = hostOnly(lock.contract?.dirs ?? []); c.sig = sig; c.work = join(c.dir, 'port', c.lang);
    c.refused = portRefusal({ name: lock.export, rules: lock.rules.length, hostLang: host ? host.lang : null, hostWhy: host ? brief(host.why, 160) : '', untyped: [...sig.args.map((x) => x.type), sig.result].every((t) => t.k === 'json'), sig: brief(oracle.sig, 160), rulesPath: lock.rulesFile?.path ?? null });
    c.tc = c.refused === null ? c.driver.toolchain() : null;
    await runSteps(PORT_STEPS, portReady(c.refused, c.tc === null || c.tc.ok ? null : c.tc.hint, c.grade), c); },
  refuse: (c) => die(c.refused, 1),
  refuseToolchain: (c) => die(`rdv port cannot build or run ${c.driver.name} here: ${c.tc.hint}\n${NO_HAND}`, 1),
  grade: (c) => gradePort(c.root, c.unit, c.driver, c.work, c.oracle, c.sig),
  native: async (c) => { c.nativeError = null; try { c.native = c.driver.native({ unit: c.unit, sig: c.sig }); } catch (e) { c.nativeError = e.message; }
    c.langPath = join(c.dir, 'sir', `${c.unit}.${c.lang}.sir`);
    await runSteps(PORT_STEPS, portStage(c.nativeError, c.oracle.heldout.length, existsSync(c.langPath) ? readFileSync(c.langPath, 'utf8') : null), c); },
  refuseNative: (c) => die(`${c.lock.export} cannot be ported yet: ${c.nativeError}`, 1),
  refuseFewHeldBack: (c) => die(`Only ${c.oracle.heldout.length} of ${c.lock.export}'s recorded answers are held back from builders, which is too few to judge a port on. Record more first (about one in three is held back): rdv lock ${c.lock.export} --inputs <more.json>`, 1),
  writeLangFile: (c) => writeFileSync(c.langPath, portLangFile(c.unit, c.lang, portBinding(c), c.native.sig, c.native.abi, c.native.note || null)),
  rebindLangFile: (c) => writeFileSync(c.langPath, readFileSync(c.langPath, 'utf8').replace(/^PRIMARY-SHA256 .*$/m, portBinding(c))),   // a language file someone has worked on is kept; only its binding moves
  validate: (c) => { const v = validate(c.dir, { mode: 'strict' }); if (!v.ok) { console.error(`The ${c.lang} language file does not pass the validator:`); for (const e of v.errors) console.error(`  ${e.code} @${e.where}: ${e.msg}`); process.exit(1); } },
  stageRoom: (c) => { const { root, unit, lang, driver, work, sig, primary, langPath } = c;
  // the clean room: the contract without its tool-owned lines, this language's file, and the answers builders may see
    c.n = countOption(opt('--n') ?? null, 2, 2); const clean = join(work, 'cleanroom'); rmSync(work, { recursive: true, force: true }); mkdirSync(clean, { recursive: true });
  const contract = blocksOf(primary).filter((b) => !['ORACLE', 'ANCHOR', 'PROVENANCE'].includes(b.name)).flatMap((b) => b.lines).join('\n').trimEnd() + '\n'; const examples = shownExamples(visibleExamples(root, unit, { neutral: true }));
  writeFileSync(join(clean, `${unit}.sir`), contract); writeFileSync(join(clean, `${unit}.${lang}.sir`), readFileSync(langPath, 'utf8')); writeFileSync(join(clean, 'examples.txt'), examples.join('\n') + '\n');
  // what every builder shares and none of them writes (a crate of the named types, a header): the driver's, staged beside them
  const shared = driver.shared?.({ unit, sig }) ?? null; if (shared) for (const [f, t] of Object.entries(shared.files)) { const to = join(work, shared.dir, f); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, t); }
    c.clean = clean; },
  writeCard: (c) => { const { unit, lang, driver, work, sig, n, clean } = c;
  const emit = join(work, 'emit_<i>'); const card = join(work, 'task.md');
  writeFileSync(card, [`You are one of ${n} independent builders. Build one function in ${driver.name} from its contract. You have not seen any existing version of it, in any language, and must not look for one.`, '',
    'Read only these three files:', `  ${join(clean, `${unit}.sir`)}\n      the contract: the rules (R1 onward), any table, and the signature in language-neutral types`,
    `  ${join(clean, `${unit}.${lang}.sir`)}\n      your language's file: the exact native signature to export, and anything ${driver.name} would otherwise get wrong`,
    `  ${join(clean, 'examples.txt')}\n      some recorded inputs and answers, written the same way for every language: name(arguments)  =>  answer`, '',
    driver.room({ unit, sig, emit }), '',
    'Follow the rules exactly as written, including any that look odd: where a rule states a quirk, reproduce it.',
    'More answers are held back, and your work is graded on those too, so do not fit the examples: follow the rules.',
    'If an example shows an answer the rules do not ask for, or contradicts a rule, FOLLOW THE RULE and write the example down as a question. Do not copy the example: a recorded answer can be wrong, and saying so is the most useful thing a builder does.',
    `If a rule was unclear, silent on a case, or forced you to guess, also write ${join(work, 'questions_<i>.txt')}: one line for each point. Write nothing there if nothing was unclear.`,
    'Write no tests, no examples and no commentary. Do not read or search for any file other than the ones named here. Reply with one line: what you wrote and where.'].join('\n') + '\n');
    c.card = card; },
  writePlan: (c) => { const { unit, lang, driver, work, tc, n, primary } = c;
  writeFileSync(join(work, 'plan.json'), JSON.stringify({ unit, lang, n, driver: { id: driver.id, version: driver.version }, toolchain: tc.found ?? null, primarySha256: canonicalSha(primary), stagedAt: today() }, null, 1) + '\n'); },
  sayStaged: (c) => { const { root, lang, driver, lock, langPath, n, card } = c;
  console.log(`${lock.export}: its ${driver.name} language file is written (${relative(root, langPath)}).\n  ${readFileSync(langPath, 'utf8').split('\n').find((l) => l.startsWith('SIG '))}\n`);
  console.log(`Start ${n} independent builders now, each knowing nothing but the task card, with <i> replaced by its own number (1 to ${n}):\n  ${relative(root, card)}\nUse a builder that can only read and write files (rederive:sir-reemitter-cr). Do not write the ${driver.name} yourself, and do not show a builder the ${lock.lang === 'ts' ? 'TypeScript' : 'JavaScript'}.${roleNoteText(root, 'porter')}\n\nWhen they have finished: rdv port ${lock.export} --lang ${lang} --grade`); },
};
async function cmdPort() {
  const [named] = positional(); const root = opt('--root') ? real(opt('--root')) : findRoot(); const unit = findUnit(root, named); const lang = opt('--lang');
  const driver = await driverOrDie(lang); const lock = unit ? readLock(root, unit) : null;
  await runSteps(PORT_STEPS, portStart(named || null, Boolean(unit), lock?.rules.length ?? 0), { named, root, unit, lang, driver, lock, grade: Boolean(flag('--grade')) });
}
// rdv port --grade, as steps: the words portGradeStart and portGradeReport say which of these run, and in what order
const prepareBuild = async (c, artifact) => { try { return { prepared: await c.driver.prepare(artifact, { unit: c.unit, sig: c.sig, work: c.work }), error: null }; } catch (e) { return { prepared: null, error: String(e?.message ?? e) }; } };
const gradeBuild1 = async (c, prepared) => { try { return { g: await gradeArtifact(prepared, c.oracle, c.sig), broken: null }; } catch (e) { if (e?.verifierFault) die(e.message, 1); return { g: null, broken: String(e?.message ?? e).split('\n')[0] }; } };
const portBuilder = async (c, i) => { const emit = join(c.work, `emit_${i}`); const artifact = existsSync(emit) ? c.driver.artifact(emit) : null;
  const p = artifact ? await prepareBuild(c, artifact) : { prepared: null, error: null }; const tc = p.prepared?.typeCheck;
  const fault = portBuildFault({ wrote: Boolean(artifact), prepareError: p.error, typeChecked: Boolean(tc?.applicable), typeOk: Boolean(tc?.ok), typeReport: tc?.report ?? '' }); if (fault !== null) return { i, ...fault };
  const { g, broken } = await gradeBuild1(c, p.prepared); return g === null ? { i, broken } : { i, g, artifact, exact: g.exact && g.counts.heldout.ran > 0 }; };
const PORT_GRADE_STEPS = {
  refuseNotStaged: (c) => die(`Nothing is staged for a ${c.driver.name} port of ${c.lock.export}. First: rdv port ${c.lock.export} --lang ${c.lang}`, 1),
  refuseStale: (c) => die(`${c.lock.export}'s contract has changed since its ${c.driver.name} builders were staged, so what they built is for the old one. Stage again: rdv port ${c.lock.export} --lang ${c.lang}`, 1),
  gradeBuilders: async (c) => { for (let i = 1; i <= c.plan.n; i++) c.results.push(await portBuilder(c, i)); },
  readQuestions: (c) => { const { plan, work } = c;
  const asked = []; for (let i = 1; i <= plan.n; i++) { try { for (const l of readFileSync(join(work, `questions_${i}.txt`), 'utf8').split('\n')) { const q = builderQuestion(l); if (q !== null) asked.push({ i, text: q }); } } catch { /* none written */ } }
    c.asked = asked; },
  sayBuilders: (c) => { const { results } = c;
  for (const r of results) { const ran = !(r.missing || r.broken); console.log(portBuilderLine(r.i, { missing: Boolean(r.missing), broken: r.broken ? brief(r.broken, 200) : null, visible: ran ? String(r.g.frozen) : '', heldBack: ran ? String(r.g.heldout) : '', exact: Boolean(r.exact) })); } },
  record: (c) => { const { root, unit, driver, lang, lock, plan, results, asked } = c;
  const present = results.filter((r) => r.g); const exact = present.filter((r) => r.exact); const verified = quorum(present.map((r) => ({ full: Boolean(r.exact) })), 2).hasQuorum; const round = (lock.ports[lang]?.rounds ?? 0) + 1;
  const setAside = Math.max(0, ...present.map((r) => r.g.narrowed.count)); const ran = exact[0]?.g.counts.heldout.ran ?? 0;
  const now = addPoints(readLock(root, unit), `${driver.name} builder, round ${round}`, asked.map((q) => q.text));
  writeLock(root, unit, ({ ...now, ports: { ...now.ports, [lang]: { at: today(), rounds: round, verified, agreed: exact.length, builders: plan.n, heldBack: ran, ...(setAside ? { setAside } : {}),
    driver: { id: driver.id, version: driver.version, ...(driver.origin?.sha256 ? { sha256: driver.origin.sha256 } : { builtIn: true }) }, ...(verified ? { artifacts: exact.map((r) => relative(root, r.artifact)) } : {}) } } }));
    Object.assign(c, { present, exact, verified, ran, setAside }); },
  report: (c) => runSteps(PORT_GRADE_STEPS, portGradeReport(c.verified, c.asked.length), c),
  sayVerdict: (c) => console.log(portVerdict({ name: c.lock.export, driver: c.driver.name, verified: c.verified, agreed: c.exact.length, builders: c.plan.n, heldBack: c.ran, setAside: c.setAside })),
  sayUse: (c) => { const { driver, unit, root, exact } = c; console.log(driver.use({ unit, artifact: relative(root, exact[0].artifact) })); },
  sayDiffers: (c) => { const { present, lock } = c;
    for (const r of present.filter((x) => !x.exact)) { console.log(`  builder ${r.i} differs on:`); for (const m of r.g.misses.slice(0, 3)) console.log(`    ${lock.export}(${m.args.join(', ')})\n        recorded  ${m.expected}\n        it gave   ${m.got}`); } },
  sayTighten: (c) => { const { driver, root, unit, lang } = c;
    console.log(`Builders that follow the same rules and still disagree mean the rules leave room for two readings, or ${driver.name} does something the contract does not speak of. Tighten the rule, or add a MECHANISM line to ${relative(root, join(unitDir(root, unit), 'sir', `${unit}.${lang}.sir`))}, and stage again. Do not fix a builder's work by hand.`); },
  sayAsked: (c) => { const { asked, lock } = c; console.log(`\nThe builders were unsure about ${asked.length} point(s). They are yours to answer, from the contract (rdv questions ${lock.export}):`); for (const q of asked.slice(0, 12)) console.log(`    builder ${q.i}: ${brief(q.text, 200)}`); },
  exitByVerdict: (c) => process.exit(c.verified ? 0 : 1),
};
async function gradePort(root, unit, driver, work, oracle, sig) {
  const lang = driver.id; const lock = readLock(root, unit); const planPath = join(work, 'plan.json'); const staged = existsSync(planPath);
  const plan = staged ? JSON.parse(readFileSync(planPath, 'utf8')) : null;
  const c = { root, unit, driver, work, oracle, sig, lang, lock, plan, results: [], asked: [] };
  await runSteps(PORT_GRADE_STEPS, portGradeStart(staged, plan?.primarySha256 ?? null, canonicalSha(readFileSync(join(unitDir(root, unit), 'sir', `${unit}.sir`), 'utf8'))), c);
}
// ---- assemble: what a project in the other language actually consumes. A word is graded as one file; a project does not want
// fifty small packages, it wants one (a crate, a package) holding every graded word as a module and the named types once. The
// driver builds it; each word's file is copied unchanged and its fingerprint kept, so a word edited in place afterwards shows.
const MANIFEST = 'rdv-assembled.json';
// rdv assemble, as steps: the words assembleStart, assembleChecked and assemblePlan say which of these run, and in what order
const portedStanding = (root, u, l, lang) => { const port = l.ports[lang]; const made = (port?.artifacts ?? []).map((a) => join(root, a)).find((a) => existsSync(a) && !statSync(a).isDirectory());
  const staged = () => { try { return JSON.parse(readFileSync(join(unitDir(root, u), 'port', lang, 'plan.json'), 'utf8')).primarySha256; } catch { return null; } };
  const shas = port?.verified && made ? { staged: staged(), now: canonicalSha(readFileSync(join(unitDir(root, u), 'sir', `${u}.sir`), 'utf8')) } : { staged: null, now: '' };
  return { port, made, why: assembleWhyLeft({ ported: Boolean(port), verified: Boolean(port?.verified), fileHere: Boolean(made), stagedSha: shas.staged ?? null, contractSha: shas.now }) }; };
const ASSEMBLE_STEPS = {
  refuseUsage: ({ lang, driver }) => die(`usage: rdv assemble --lang ${lang} --out <folder> [--name <package name>]     build one ${driver.name} package from every graded word\n       rdv assemble --lang ${lang} --out <folder> --check                        are the words in it still the files that were graded`),
  check: async (c) => { const { root, out, manifestPath } = c; let m; try { m = JSON.parse(readFileSync(manifestPath, 'utf8')); } catch { die(`${relative(root, out) || out} was not assembled by rdv (it has no ${MANIFEST}).`, 1); }
    const changed = m.files.filter((f) => { try { return sha(readFileSync(join(out, f.file), 'utf8')) !== f.sha256; } catch { return true; } });
    c.m = m; c.changed = changed; await runSteps(ASSEMBLE_STEPS, assembleChecked(changed.length), c); },
  sayUnchanged: ({ m, root, out }) => console.log(`${m.files.length} file(s) in ${relative(root, out) || out} are as they were assembled: every word is the file that was graded.`),
  sayChanged: ({ changed, lang }) => { console.log(`CHANGED since they were assembled (${changed.length}):`); for (const f of changed) console.log(`    ${f.file}${f.word ? `   the word ${f.word}: what is here is no longer what was graded` : ''}`);
    console.log(`A ported word is not edited in place. Change its contract and port it again (rdv port <name> --lang ${lang}), then assemble again.`); },
  exitFailed: () => process.exit(1),
  refuseDriver: ({ driver }) => die(`The ${driver.name} driver on this machine cannot assemble a package yet.`, 1),
  gather: async (c) => { const { root, lang, out, manifestPath } = c; const words = [], left = [], types = new Map();
    for (const u of listUnits(root)) { const l = readLock(root, u); if (recordedOnly(l)) continue; const { port, made, why } = portedStanding(root, u, l, lang);
      if (why !== null) { left.push(assembleLeft(l.export, lang, why)); continue; }
      for (const [n, text] of Object.entries(l.types)) { if (types.has(n) && types.get(n).text !== text) die(`${l.export} and ${types.get(n).word} were recorded under two different declarations of ${n}. rdv types shows which words are behind; record them again, port them again, then assemble.`, 1); types.set(n, { text, word: l.export }); }
      const oracle = readJson(join(unitDir(root, u), 'oracles', `${u}.json`));
    words.push({ unit: u, word: l.export, artifact: made, sig: l.sigNamed ? parseSig(l.sigNamed, envOfLock(l)) : parseSig(oracle.sig), about: `${l.export}: ${port.agreed} of ${port.builders} independent builds match all ${port.heldBack} held-back answers (${port.at}).`, rules: l.rules ?? [] }); }
    Object.assign(c, { words, left, types });
    await runSteps(ASSEMBLE_STEPS, assemblePlan({ words: words.length, left: left.length, outFiles: words.length && existsSync(out) ? readdirSync(out).length : 0, manifest: existsSync(manifestPath) }), c); },
  refuseNothing: ({ driver, lang }) => die(`No word here has a verified ${driver.name} port yet, so there is nothing to assemble. rdv port <name> --lang ${lang}`, 1),
  refuseForeign: ({ root, out }) => die(`${relative(root, out) || out} already holds files rdv did not put there. Give a folder of its own.`, 1),
  clearOld: ({ manifestPath, out }) => { try { for (const f of JSON.parse(readFileSync(manifestPath, 'utf8')).files) rmSync(join(out, f.file), { force: true }); } catch { /* an unreadable manifest: files are overwritten */ } },
  build: (c) => { const { out, driver, words } = c; mkdirSync(out, { recursive: true });
    let r; try { r = driver.assemble({ out, name: opt('--name') ?? null, words, generatedBy: `Assembled by rdv from ${words.length} graded word(s) of this project.` }); } catch (e) { die(`rdv assemble: ${e.message}`, 1); }
    c.r = r; },
  writeManifest: ({ root, out, manifestPath, lang, driver, words, r }) => { const shaOfArtifact = new Map(words.map((w) => [sha(readFileSync(w.artifact, 'utf8')), w.word]));
    const files = r.written.map((f) => { const h = sha(readFileSync(join(out, f), 'utf8')); return { file: f, sha256: h, ...(!r.generated.includes(f) && shaOfArtifact.has(h) ? { word: shaOfArtifact.get(h) } : {}) }; });
    writeFileSync(manifestPath, JSON.stringify({ lang, driver: { id: driver.id, version: driver.version, ...(driver.origin?.sha256 ? { sha256: driver.origin.sha256 } : { builtIn: true }) }, at: today(), files }, null, 1) + '\n'); },
  sayPackage: ({ root, out, driver, words, types, r }) => { console.log(`${relative(root, out) || out}: one ${driver.name} package holding ${words.length} graded word(s), each the file that was graded, unchanged${types.size ? `, and ${types.size} named type(s)` : ''}.`);
  console.log(`  ${r.ok ? r.report : `NOT USABLE AS IT IS: ${r.report}`}\n  ${r.use}`); },
  sayLeft: ({ left }) => { console.log(`\nNot in it (${left.length}):`); for (const x of left) console.log(`    ${x}`); },
  sayCheckHint: ({ lang, outArg }) => console.log(`\nTo check later that nothing in it was edited: rdv assemble --lang ${lang} --out ${outArg} --check`),
  exitByBuild: ({ r }) => process.exit(r.ok ? 0 : 1),
};
async function cmdAssemble() {
  const root = opt('--root') ? real(opt('--root')) : findRoot(); const lang = opt('--lang'); const driver = await driverOrDie(lang); const outArg = opt('--out');
  const out = outArg ? resolve(root, outArg) : null;
  await runSteps(ASSEMBLE_STEPS, assembleStart(outArg || null, Boolean(flag('--check')), typeof driver.assemble === 'function'), { root, lang, driver, outArg, out, manifestPath: out === null ? null : join(out, MANIFEST) });
}
// ---- drivers: which languages this machine can port to, and adding one.
// rdv driver, as steps: the word driverPlan says which of these runs
const DRIVER_STEPS = {
  refuseAddUsage: () => die('usage: rdv driver add <folder | package.tgz | npm package name>'),
  add: async ({ what }) => { let r; try { r = await addDriver(what); } catch (e) { die(`rdv driver add: ${e.message}`, 1); }
    for (const l of driverAdded({ replaced: Boolean(r.replaced), name: r.name, version: r.version, id: r.id, dir: r.dir, sha256: r.sha256, ok: Boolean(r.toolchain.ok), found: r.toolchain.found ?? null, hint: String(r.toolchain.hint) })) console.log(l); },
  refuseRemoveUsage: () => die('usage: rdv driver remove <language>'),
  remove: async ({ what }) => console.log(await removeDriver(what) ? `Removed the ${what} driver.` : `No ${what} driver is installed (a built-in one cannot be removed).`),
  refuseUsage: () => die('usage: rdv driver [list]\n       rdv driver add <folder | package.tgz | npm package name>\n       rdv driver remove <language>'),
  list: async () => { console.log('JavaScript and TypeScript are held directly (rdv lock, rdv build). A word can be ported to:');
    for (const id of portLanguages()) { let d; try { d = await loadDriver(id); } catch (e) { console.log(`  ${id.padEnd(8)} BROKEN: ${e.message}`); continue; } const tc = d.toolchain();
      console.log(driverRow({ id, name: d.name, version: d.version, sha256: d.origin?.builtIn ? null : d.origin.sha256, ok: Boolean(tc.ok), found: tc.found ?? null, hint: String(tc.hint) })); }
    console.log('Add another with: rdv driver add <folder or package>'); },
};
async function cmdDriver() {
  const [sub, what] = positional();
  await runSteps(DRIVER_STEPS, driverPlan(sub || null, what || null), { what });
}
// ---- audit: the round trip. A build goes from the contract to code, so it can only show that the contract is buildable. It
// cannot show what the code does that the contract never said: a builder either never meets that behaviour or copies it from an
// example. The audit goes the other way. Readers who are given ONLY THE CODE write down what it does, as rules; then a differ, who
// has the contract and the readings and not the code, lists where they part. Every difference is a point on the word, the coding
// agent's to settle: say which line of the contract covers it, add the rule, or put the code right. (Compiler people call the
// first half lifting: object code back up to the representation it was made from, to compare with what was meant.)
async function cmdAudit() {
  const [named] = positional(); const root = opt('--root') ? real(opt('--root')) : findRoot(); const unit = findUnit(root, named);
  const usage = 'usage: rdv audit <name> [--n 2]      stage readers who see only the code and write down what it does\n       rdv audit <name> --diff          stage a differ who compares their readings with the contract\n       rdv audit <name> --grade         keep every difference as a point to settle';
  if (!unit) die(named ? `nothing called ${named} is held here.\n${usage}` : usage);
  const lock = readLock(root, unit); const dir = unitDir(root, unit); const adir = join(dir, 'audit'); const planPath = join(adir, 'plan.json');
  // THE FLOW IS A PLAN. What is on disk is gathered once into facts; the word auditPlan answers the refusal that stops the command or the
  // steps it takes, in order (as hardenPlan does for rdv harden); each step is one of the small functions below.
  const mode = flag('--grade') ? 'grade' : flag('--diff') ? 'diff' : 'stage'; const ready = lock.rules.length > 0 && !recordedOnly(lock);
  const source = join(root, lock.source); const srcSha = ready ? fileSha(root, lock) : null;
  const contract = !ready ? '' : blocksOf(readFileSync(join(dir, 'sir', `${unit}.sir`), 'utf8')).filter((b) => !['ORACLE', 'ANCHOR', 'PROVENANCE', 'NOTE', 'UNIT', 'KIND', 'ORACLE-CLASS', 'FIDELITY'].includes(b.name)).flatMap((b) => b.lines).join('\n').trimEnd() + '\n';
  const plan = ready && mode !== 'stage' && existsSync(planPath) ? JSON.parse(readFileSync(planPath, 'utf8')) : null; const read = (plan?.readers ?? []).filter((r) => existsSync(join(root, r.reading))); const diffPath = join(adir, 'differences.txt');
  const onDisk = { name: lock.export, staged: plan !== null, codeSame: plan?.sourceSha === srcSha, contractSame: plan?.contractSha === sha(contract), readings: (plan?.readers ?? []).map((r) => r.reading), read: read.length, differStaged: existsSync(join(adir, 'DIFF.md')), differIn: existsSync(diffPath), differPath: relative(root, diffPath) };
  const todo = auditPlan({ name: lock.export, mode, rules: lock.rules.length, recordedOnly: recordedOnly(lock), gradeRefusal: auditGradeRefusal(onDisk), diffRefusal: auditDiffRefusal(onDisk), contractSame: onDisk.contractSame });
  if (todo.refusal !== null) die(todo.refusal, 1);
  let found = [], claimed = 0, withCase = [], notBorneOut = [], blind = null;   // what the steps of a grading hand on to each other
  // THE INDEPENDENT BUILDS OF THIS WORD, for a case nobody could write the contract's answer for (every answer of rederive's own hiddenCases
  // comes out of HMAC draws, so each claimed difference stood whatever the code did). A build takes part when it was made from the contract
  // exactly as the differ was given it, still loads, and still gives every recorded answer the contract covers. They are loaded once, and
  // only when a case needs them. What a case judged by them comes to is the word buildsCaseVerdict; fewer than two judge nothing.
  const auditForm = (text) => blocksOf(text).filter((b) => !['ORACLE', 'ANCHOR', 'PROVENANCE', 'NOTE', 'UNIT', 'KIND', 'ORACLE-CLASS', 'FIDELITY'].includes(b.name)).flatMap((b) => b.lines).join('\n').trimEnd() + '\n';
  const blindBuilds = async () => { const out = []; let bplan; try { bplan = JSON.parse(readFileSync(join(dir, 'build', 'plan.json'), 'utf8')); } catch { return out; }
    for (const r of bplan.rooms ?? []) { try { if (auditForm(readFileSync(join(root, r.room, 'contract.sir'), 'utf8')) !== contract) continue;
      const fn = await loadEmit(root, unit, bplan, join(root, r.emit), 'audit'); if ((await gradeUnit(root, unit, fn, { contractOnly: bplan.keep === true })).state === 'ok') out.push({ i: r.i, fn }); } catch { /* a build that is gone, or no longer loads, takes no part */ } }
    return out; };
  // one run of a call, as the words that compare runs take it: whether it refused, what to show of it, and its answer written out whole the way the judge of a build writes it
  const ranAs = (got) => ({ threw: got.throws === true, said: got.throws ? brief(got.msg, 80) : brief(JSON.stringify(got.value) ?? 'nothing', 160), json: got.throws ? '' : (() => { try { return sortedJson(encodeLegacy(got.value)); } catch { return sortedJson(got.value ?? null); } })() });
  const KINDS = { 'CODE-ONLY': 'The code does something no rule states', 'CONTRACT-ONLY': 'A rule says something the readers did not find in the code', DISAGREE: 'The contract and the code say different things' };
  const STEPS = {
  readDifferences: () => {
    const lines = readFileSync(diffPath, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean); const odd = []; found = [];
    // a difference may carry a case to run: INPUT (the arguments, as a JSON list) and, where the contract gives an answer for it, EXPECT (that answer, as JSON) or EXPECT-THROW
    // What each line is, and what it means under the difference above it, are words: diffLineOf reads the line, diffUnder and diffCase place it,
    // diffCaseTaken says what is done with a case line once what follows its key has been read as JSON. Both spellings of EXPECT-THROW mean the contract refuses.
    for (const l of lines) { const line = diffLineOf(l); const last = found.at(-1); if (line.none) continue;
      if (line.kind !== null) { found.push({ kind: line.kind, text: line.text, input: null, expect: null, ran: null, badCase: false }); continue; }
      const above = { any: Boolean(last), input: Boolean(last?.input), expect: Boolean(last?.expect), badCase: Boolean(last?.badCase) };
      const under = diffUnder(above, line); if (under === 'skip') continue; if (under === 'throws') { last.expect = { throws: true }; continue; }
      if (!diffCase(above, line.key)) { odd.push(l); continue; }
      let v, ok = true; try { v = JSON.parse(line.value); } catch { ok = false; }
      // a case that cannot be read as JSON does not undo the difference: it stands, to be judged by reading, and says its case was unusable
      const TAKEN = { input: () => { last.input = v; }, other: () => { last.expect = { other: v, same: line.key === 'SAME-AS' }; }, value: () => { last.expect = { value: v }; }, odd: () => { odd.push(l); },
        badCase: () => { last.badCase = true; last.text += ' (A case was given for this, but it is not a JSON list of arguments, so it was not run.)'; } };
      TAKEN[diffCaseTaken(line.key, ok, ok && Array.isArray(v))](); }
    if (odd.length) die(`${relative(root, diffPath)} has ${odd.length} line(s) that are not a difference (each line is CODE-ONLY: …, CONTRACT-ONLY: …, DISAGREE: …, an INPUT: or EXPECT: line under one of those, or the single line NONE):\n  ${odd.slice(0, 3).map((x) => brief(x, 120)).join('\n  ')}`, 1);
    // A differ cannot always write its case as JSON (four hundred nested lists, a value built by repetition). When it says the case in
    // words, the coding agent may build it mechanically in audit/cases.json: [{ "n": <which difference, from 1>, "input": [...], "expect": <json> | "throws": true }].
    // The record says the case was supplied, and by whom; the code's answer on it still decides.
    { const cp = join(adir, 'cases.json'); if (existsSync(cp)) { let cs = []; try { cs = JSON.parse(readFileSync(cp, 'utf8')); } catch { die(`${relative(root, cp)} is not JSON.`, 1); }
        for (const c of Array.isArray(cs) ? cs : []) { const f = found[(c?.n ?? 0) - 1]; if (!f || !Array.isArray(c.input)) continue; if (f.input && (f.expect || JSON.stringify(f.input) !== JSON.stringify(c.input))) continue;   /* a case the differ wrote whole is the differ's; one it left without an answer may be given the contract's answer */ f.input = c.input; f.expect = c.throws === true ? { throws: true } : 'expect' in c ? { value: c.expect } : null; f.text += ' (The case was built by the coding agent from the differ\'s words.)'; } } }
  },
  runCases: async () => {
    // RUN what can be run. The code is the authority on what the code does: a difference with a case is settled by running it, not by anyone's reading.
    claimed = found.length; withCase = found.filter((f) => f.input); notBorneOut = [];
    if (withCase.length) { const fn = await loadFn(root, lock);
      for (const f of withCase) {
        // an INPUT is read the way every other input handed to rdv is read (the recorder, the adversarial pass, replay): as rdv writes values.
        // Until selfhost #166 the audit alone handed it over unread, so a word whose arguments are themselves written values was run on the wrong call.
        try { decodeLegacy(f.input); if (f.expect && 'other' in f.expect) decodeLegacy(f.expect.other); } catch (e) { f.text += ` (Its case could not be read as rdv writes values, so it was not run: ${brief(String(e?.message ?? e), 100)})`; continue; }
        let got; try { got = { value: await fn(...decodeLegacy(f.input)) }; } catch (e) { got = { throws: true, msg: String(e?.message ?? e).split('\n')[0] }; } f.ran = got;
        // what the run shows, and whether the code and the contract agree on it, are the words caseVerdict and otherCaseVerdict
        // an answer nobody can write down (a digest) is still comparable: the contract says this call answers the same as, or differently from, another call
        if (f.expect && 'other' in f.expect) { let o; try { o = { value: await fn(...decodeLegacy(f.expect.other)) }; } catch (e) { o = { throws: true }; }
          const v = otherCaseVerdict({ text: f.text, input: brief(JSON.stringify(f.input), 120), other: brief(JSON.stringify(f.expect.other), 120), threw: got.throws === true, otherThrew: o.throws === true, sameJson: sortedJson(got.value) === sortedJson(o.value), wantSame: f.expect.same });
          f.text = v.text; f.same = v.same; continue; }
        // a case with no answer from the contract is judged by what the independent builds answer on it, where there are builds to ask
        if (!f.expect) { blind ??= await blindBuilds(); const runs = [];
          for (const b of blind) { let o; try { o = { value: await b.fn(...decodeLegacy(f.input)) }; } catch (e) { o = { throws: true, msg: String(e?.message ?? e).split('\n')[0] }; } runs.push({ i: b.i, ...ranAs(o) }); }
          const mine = ranAs(got); const bv = buildsCaseVerdict({ text: f.text, input: brief(JSON.stringify(f.input), 160), threw: mine.threw, said: mine.said, builds: runs.map((r) => ({ i: r.i, threw: r.threw, said: r.said })), split: runs.some((r) => !answersAlike(r, runs[0])), withCode: runs.every((r) => answersAlike(mine, r)) });
          if (bv.judged !== 'unjudged') { f.text = bv.text; f.same = bv.same; f.byBuilds = bv.judged; continue; } }
        const v = caseVerdict({ text: f.text, input: brief(JSON.stringify(f.input), 160), threw: got.throws === true, said: got.throws ? brief(got.msg, 80) : brief(JSON.stringify(got.value) ?? 'nothing', 160),
          expect: !f.expect ? 'none' : f.expect.throws ? 'throws' : 'value', expectShown: f.expect && !f.expect.throws ? brief(JSON.stringify(f.expect.value), 160) : '',
          gotJson: sortedJson(got.value ?? null), expectJson: sortedJson(f.expect?.value ?? null) });   // an EXPECT is JSON, which has one way to say "no value": a function that answers nothing has answered none
        f.text = v.text; if (v.same !== null) f.same = v.same; }
      notBorneOut = found.filter((f) => f.same === true); for (const f of notBorneOut) found.splice(found.indexOf(f), 1); }
  },
  recordAudit: () => {
    const round = lock.audits.length + 1; const now = addPoints(readLock(root, unit), `audit, round ${round}`, found.map((f) => `${KINDS[f.kind]}: ${f.text}`));
    // HOW a difference was set aside is kept and said: one the code cleared by giving the answer written out from the contract, and one it
    // cleared by answering as the independent builds do, are not the same strength, and the weaker must never read as the stronger
    const byBuilds = notBorneOut.filter((f) => f.byBuilds === 'agrees'), byAnswer = notBorneOut.filter((f) => f.byBuilds !== 'agrees');
    writeLock(root, unit, ({ ...now, audits: [...now.audits, { at: today(), readers: read.length, claimed, ran: withCase.length, notBorneOut: notBorneOut.length, differences: found.length, clean: found.length === 0, sourceSha: srcSha, contractSha: plan.contractSha }],
      extra: { ...now.extra, auditBuilds: { round, cleared: byBuilds.length, builds: (blind ?? []).length, split: found.filter((f) => f.byBuilds === 'split').length, differs: found.filter((f) => f.byBuilds === 'differs').length } } }));
    if (byAnswer.length) console.log(`  ${byAnswer.length} claimed difference(s) were run and the code answers as the contract says, so they are not differences:\n${byAnswer.slice(0, 6).map((f) => `    ${brief(f.text, 200)}`).join('\n')}`);
    if (byBuilds.length) console.log(`  ${byBuilds.length} claimed difference(s) had no answer from the contract to check. They were run, and the code answers as the independent builds do on this input (${blind.length} builds, made from the contract alone, which answer alike), so they are not kept as differences. That is agreement with the builds, not a checked answer:\n${byBuilds.slice(0, 6).map((f) => `    ${brief(f.text, 200)}`).join('\n')}`);
    for (const r of plan.readers) console.log(`  reader ${r.i}: ${existsSync(join(root, r.reading)) ? 'wrote its reading' : 'wrote nothing'}`);
    if (!found.length) { console.log(`\n${lock.export}: ${read.length} reader(s) who saw only the code wrote down what it does, and the differ found nothing the contract does not say and nothing the contract says that the code does not do.`); return; }
    console.log(`\n${lock.export}: the contract and the code part in ${found.length} place(s):`); for (const f of found.slice(0, 12)) console.log(`    ${f.kind}: ${brief(f.text, 220)}`); if (found.length > 12) console.log(`    …and ${found.length - 12} more`);
    console.log(`\nEach is now a point on ${lock.export}, yours to settle (rdv questions ${lock.export}): name the line of the contract that covers it, add the rule (marked EARNED), or put the code right. A CODE-ONLY difference that is an accident is a bug: fix the code, do not write the accident into the contract.`); process.exit(1);
  },
  // a reading is of the CODE alone, so it stays good while the code is unchanged: when only the contract has changed (a rule was
  // added to answer what the last differ found), the same readings are compared with the contract as it now stands
  adoptContract: () => { writeFileSync(planPath, JSON.stringify({ ...plan, contractSha: sha(contract) }, null, 1) + '\n'); rmSync(join(adir, 'differences.txt'), { force: true }); },
  stageDiffer: () => {
    const dd = join(adir, 'diff'); rmSync(dd, { recursive: true, force: true }); mkdirSync(dd, { recursive: true }); writeFileSync(join(dd, 'contract.sir'), contract);
    read.forEach((r) => copyFileSync(join(root, r.reading), join(dd, `reading-${r.i}.sir`)));
    writeFileSync(join(adir, 'DIFF.md'), [`You are comparing a contract with ${read.length} reading(s) of the code that is meant to follow it. You do not have the code, and must not look for it.`, '',
      `Read only the files in ${dd}:`, '  contract.sir     what the function is meant to do: its signature, envelope and rules', ...read.map((r) => `  reading-${r.i}.sir    what a reader who saw only the code says it does`), '',
      `Write ${join(adir, 'differences.txt')}: one line for each place they part, each beginning with one of`, '  CODE-ONLY:       a behaviour a reading describes that no rule of the contract states (an answer for a case the rules are silent on, an exact text, a default, an order)',
      '  CONTRACT-ONLY:   something a rule requires that no reading found in the code', '  DISAGREE:        the contract and a reading describe the same case and give different answers',
      'followed by one sentence that names the case and says what each side says. Quote the rule number where there is one.', '',
      'Wherever you can, put under a difference a case that shows it, so that it can be run instead of argued:', '  INPUT: [ … ]      the arguments of one call, as a JSON list, in the order of the signature, inside the envelope',
      '                    (it is read as the contract\'s recorded inputs are written: where the ENVELOPE says how an argument is written down, write it that way)',
      '  EXPECT: …         the answer the CONTRACT gives for that call, as JSON (or the line EXPECT-THROW if the contract says it refuses). Leave EXPECT out where the contract is silent.',
      '  SAME-AS: [ … ]    use this instead of EXPECT when the answer cannot be written down (a digest, a long text): another call that, BY THE CONTRACT, gives the same answer as INPUT (the same text spelled the plain way, say). DIFFERENT-FROM: [ … ] says the contract gives the two calls different answers.',
      'A difference with a case is settled by running the code on it; one without a case has to be judged by reading, which is slower and less sure. Give a case unless none can be written as JSON.', '',
      'Compare what is said, not how it is said: two wordings of one behaviour are not a difference. A behaviour outside the contract\'s ENVELOPE is not a difference either; say CODE-ONLY only for cases the envelope allows.',
      'A contract may define a word more exactly than a reader can (which characters count as whitespace, which as a letter). A reading that uses the plain word where the contract lists the characters is not a difference, unless the reading says something the list contradicts.',
      'Where the contract says a thing is NOT PROMISED, not graded, not part of the contract or outside what it covers (the wording of an error, the order of a map, what happens to an input it excludes), a reading that says what the code happens to do there is not a difference: the contract has spoken, and what it said is that either is allowed.',
      // a composition is held to what it does with what its words can answer. Readers of one, seeing only calls, write down what would
      // happen if a word misbehaved; that was raised as a difference three times running on rederive's own dartTypeTable
      ...(/^DEPENDS-ON[ \t]+(?!none\b)\S/m.test(contract) ? ['This function is made by calling other words, named on its DEPENDS-ON line. What one of those words answers or throws is that word\'s own business, held by a contract of its own. A reading that says what this code would do if a word answered something its signature does not allow, or threw something that is not an ordinary error with a message, describes a case that cannot happen: it is not a difference.'] : []),
      'Where the readings disagree with each other about the code, say so as a DISAGREE line naming both readings. The one exception is a thing the contract says is not promised or not part of the answer (the order of a map, say): two readings that differ only about that differ about nothing the contract holds, and it is not a difference.', 'If there is no difference at all, write the single line: NONE', 'Reply with one line: how many differences you wrote.'].join('\n') + '\n');
    console.log(`Start one differ now, knowing nothing but its brief:\n  ${relative(root, join(adir, 'DIFF.md'))}\nUse an agent that can only read and write files (rederive:sir-reemitter-cr). Do not show it ${lock.source}.${roleNoteText(root, 'differ')}\n\nWhen it has finished: rdv audit ${lock.export} --grade`); return;
  },
  stageReaders: () => {
  const n = countOption(opt('--n') ?? null, 2, 1); rmSync(adir, { recursive: true, force: true }); const readers = []; const ext = extname(source) || '.mjs';
  // the signature as the contract states it, and the shapes it names: a reader needs to know what the function is handed, and nothing of what it should do with it
  const typeLines = blocksOf(readFileSync(join(dir, 'sir', `${unit}.sir`), 'utf8')).filter((b) => b.name === 'TYPE' || b.name === 'SIG').flatMap((b) => b.lines).join('\n') + '\n';
  // what it calls is part of what it does: every file it imports from this project (and what those import) goes in the room too
  // a composition is read as a composition: the words it calls are named to the reader with what each is for, and neither their code nor anything their code imports is put in the room
  const composed = dependsOn(root, { ...lock, unit }).filter((x) => !x.missing);
  // and the reader is given the composed function alone: a word it calls may be written in the same file, and so may a great deal else
  const ownText = composed.length ? functionText(readFileSync(source, 'utf8'), lock.symbol ?? lock.export, { ts: /\.[mc]?ts$/.test(source) }) : null;
  const calls = []; { const seen = new Set([source, ...composed.map((x) => join(root, x.source))]); const walk = (file) => { let text; try { text = readFileSync(file, 'utf8'); } catch { return; }
    for (const m of text.matchAll(/^\s*import\s[^'"]*['"](\.{1,2}\/[^'"]+)['"]/gm)) { const dep = firstExisting(resolve(dirname(file), m[1])) ?? resolve(dirname(file), m[1]); if (seen.has(dep) || !existsSync(dep) || !dep.startsWith(root)) continue; seen.add(dep); calls.push(dep); walk(dep); } }; if (!ownText) walk(source); }   // a composition's own text calls words and nothing else, so there is nothing more to put in the room
  for (let i = 1; i <= n; i++) { const room = join(adir, `reader-${i}`); mkdirSync(room, { recursive: true }); if (ownText) writeFileSync(join(room, `code${ext}`), ownText); else copyFileSync(source, join(room, `code${ext}`)); writeFileSync(join(room, 'signature.txt'), typeLines);
    calls.forEach((dep, k) => copyFileSync(dep, join(room, `called-${k + 1}-${basename(dep)}`)));
    // what a reader is told is the word readerBrief
    writeFileSync(join(room, 'BRIEF.md'), readerBrief({ n, code: join(room, `code${ext}`), name: lock.symbol ?? lock.export, signature: join(room, 'signature.txt'),
      called: calls.map((dep, k) => join(room, `called-${k + 1}-${basename(dep)}`)), words: composed.map((x) => ({ symbol: x.symbol, word: x.word, description: x.lock.contract?.description ?? null })), reading: join(room, 'read.sir') }));
    readers.push({ i, room: relative(root, room), reading: relative(root, join(room, 'read.sir')) }); }
  writeFileSync(planPath, JSON.stringify({ unit, n, readers, sourceSha: srcSha, contractSha: sha(contract), stagedAt: today() }, null, 1) + '\n');
  console.log(`${lock.export}: staged for ${n} reader(s) who see only ${lock.source}, never its contract or its recorded answers.\n`);
  for (const r of readers) console.log(`  reader ${r.i}: give it ${r.room}/BRIEF.md   (it writes ${r.reading})`);
  console.log(`\nUse an agent that can only read and write files (rederive:sir-reemitter-cr). Do not show a reader the contract, the examples, or another reader's work.${roleNoteText(root, 'reader')}\n\nWhen they have finished: rdv audit ${lock.export} --diff`);
  },
  };
  for (const step of todo.steps) await STEPS[step]();
}
// ---- definitions: what this project's contracts stand on, where each came from, and which words use it.
// rdv defs, as steps: the words defsStart and defsReport say which of these run, and in what order
const DEFS_STEPS = {
  stamp: () => stampDefs(),
  sync: () => syncDefs(),
  read: async (c) => { c.root = opt('--root') ? real(opt('--root')) : findRoot(); const { out, errors, all } = declaredDefs(c.root); c.out = out; c.errors = errors; c.all = all; for (const e of errors) console.error(`cannot be read: ${e}`);
    const root = c.root;
    const users = new Map(all.map((d) => [d.name, []])); for (const u of listUnits(root)) { const l = readLock(root, u); for (const n of Object.keys(l.types)) users.get(n)?.push({ word: l.export, stale: out.has(n) && l.types[n] !== out.get(n).text }); }
    for (const u of listUnits(root)) { const l = readLock(root, u); for (const t of sharedDrift(root, u)) users.get(t.name)?.push({ word: l.export, stale: !t.same, table: true }); }
    c.users = users; c.assumed = all.filter((d) => d.cite.class === 'assumption'); c.moved = all.filter((d) => d.source.state === 'changed'); c.stale = [...users.values()].flat().filter((x) => x.stale).length;
    await runSteps(DEFS_STEPS, defsReport({ defs: all.length, errors: errors.length, assumed: c.assumed.length, moved: c.moved.length, stale: c.stale }), c); },
  sayNone: () => console.log('No definitions are declared. A shape, a pinned value or a table that several words share is declared once, in defs/<name>.def.sir, with where it comes from:\n  TYPE Fighter = record[hp: i64, x: i64, queued: text | none]\n    CITED document docs/DESIGN.md, section "A fighter"\nand a contract\'s SIG then says  f: Fighter.  A record is exact: every field is always there, and "no value" is written none.\nA citation is one of: spec, package, document, decision, assumption. An assumption is allowed and is listed, so it can be found later.'),
  exitByErrors: (c) => process.exit(defsFailed(c.errors.length, 0, 0) ? 1 : 0),
  sayEach: (c) => { for (const d of c.all) { const t = c.out.get(d.name); const us = c.users.get(d.name); const stale = us.filter((x) => x.stale);
    console.log(`${d.name}   ${defKindText(d.kind, t && t.type.k === 'record' ? t.type.fields.length : null, t ? typeText(t.type, { names: true }) : null)}   ${d.file}`);
    console.log(`    from: ${d.cite.class}, ${brief(d.cite.where, 200)}`);
    const said = defSourceLine({ state: d.source.state, name: d.name, what: d.source.src?.what ?? '', asOf: brief(d.cite.asOf ?? '', 60), asOfShort: brief(d.cite.asOf ?? '', 40), now: brief(d.source.src?.now ?? '', 40) }); if (said !== null) console.log(said);
    if (d.kind === 'TYPE' && t?.type.k === 'record') console.log(`    ${brief(t.type.fields.map(([n, ft]) => `${n}: ${typeText(ft, { names: true })}`).join(', '), 300)}`);
    console.log(defUsersLine(us.length, brief(us.map((x) => x.word).join(', '), 200), stale.length, brief(stale.map((x) => x.word).join(', '), 200))); } },
  sayCounts: (c) => console.log(citeCounts(c.all.map((d) => d.cite.class))),
  sayAssumed: (c) => console.log(`Assumed, and confirmed by nobody outside the model (${c.assumed.length}): ${brief(c.assumed.map((d) => d.name).join(', '), 400)}\nWhen one is confirmed, change its line to CITED decision <who> <when>: <what was decided>, or to the document that settles it.`),
  sayMoved: (c) => console.log(`Cited from something that has since changed (${c.moved.length}): ${brief(c.moved.map((d) => d.name).join(', '), 400)}`),
  exitByFindings: (c) => process.exit(defsFailed(c.errors.length, c.moved.length, c.stale) ? 1 : 0),
};
async function cmdDefs() {
  await runSteps(DEFS_STEPS, defsStart(Boolean(flag('--stamp')), opt('--restamp') || null, Boolean(flag('--sync'))), {});
}
// rdv defs --sync <word>: write the declared rows of every shared table into that word's rules file, keeping its heading line, and
// say how to record it. One word at a time, by name: a contract is changed where its author can see it.
// rdv defs --stamp: write the fingerprint of every cited source that is here and has none.   rdv defs --restamp <name>: after
// reading a source that changed, record the definition as cited from what it is now. One at a time, by name: a changed source is
// never waved through in bulk.
// rdv defs --stamp and --restamp, as steps: the word stampPlan says which of these run
const STAMP_STEPS = {
  refuseUnknown: (c) => die(`rdv defs --restamp: no definition is called ${c.one}.`, 1),
  sayNothingToRestamp: (c) => console.log(`${c.one} cites nothing on this machine that can be fingerprinted.`),
  sayAllStamped: () => console.log('Every cited source that can be fingerprinted already is.'),
  rewrite: (c) => { for (const file of new Set(c.todo.map((d) => d.file))) { const path = join(c.root, file);
    const lines = readFileSync(path, 'utf8').split('\n').map((text) => { const k = defLineKind(text); return { text, kind: k.kind, stamp: k.kind === 'head' ? c.todo.find((d) => d.file === file && d.name === k.name)?.source.src.now ?? null : null }; });
    writeFileSync(path, restamped(lines, today()).join('\n')); } },
  sayEach: (c) => { for (const d of c.todo) console.log(`${d.name}: cited from ${d.source.src.what} as of ${brief(d.source.src.now, 50)}`); },
  sayRestamped: (c) => console.log(`\n${c.todo.length} definition(s) re-stamped. The fingerprint is of the source as it is now: commit the definitions file with it.`),
  sayStamped: (c) => console.log(`\n${c.todo.length} definition(s) stamped. The fingerprint is of the source as it is now: commit the definitions file with it.`),
};
async function stampDefs() {
  const root = opt('--root') ? real(opt('--root')) : findRoot(); const { all } = declaredDefs(root); const one = opt('--restamp') || null;
  const todo = all.filter((d) => (one ? d.name === one && d.source.src : d.source.state === 'unstamped'));
  await runSteps(STAMP_STEPS, stampPlan(one, all.some((d) => d.name === one), todo.length), { root, one, todo });
}

// rdv defs --sync, as steps: the word syncPlan says which of these run
const syncLine = (text, drift, shared) => { const name = /^TABLE\b/.test(text) ? tableName(text) : null; return { text, rows: name && drift.some((t) => t.name === name) ? shared.get(name).rows : null, row: /^[ \t]+\S/.test(text) }; };
const SYNC_STEPS = {
  refuseUsage: () => die('usage: rdv defs --sync <word>      bring that word\'s copies of shared tables in step with defs/', 2),
  sayInStep: (c) => console.log(`${c.lock.export}: every shared table it carries is in step with defs/.`),
  refuseNoRules: (c) => die(`${c.lock.export} has no rules file on record to write to.`, 1),
  rewrite: (c) => { const shared = sharedTables(c.root); writeFileSync(c.path, syncedLines(readFileSync(c.path, 'utf8').split('\n').map((text) => syncLine(text, c.drift, shared))).join('\n')); },
  saySynced: ({ lock, drift, root, path }) => console.log(`${lock.export}: ${drift.map((t) => `TABLE ${t.name}`).join(', ')} now ${drift.length === 1 ? 'has' : 'have'} the rows declared in defs/. The contract has changed, so record it and build it again:\n  rdv lock ${lock.export} --rules ${relative(root, path)}`),
};
async function syncDefs() {
  const root = opt('--root') ? real(opt('--root')) : findRoot(); const [named] = positional(); const unit = findUnit(root, named);
  const lock = unit ? readLock(root, unit) : null; const drift = unit ? sharedDrift(root, unit).filter((t) => !t.same) : [];
  const path = lock?.rulesFile?.path ? join(root, lock.rulesFile.path) : null;
  await runSteps(SYNC_STEPS, syncPlan(Boolean(unit), drift.length, path !== null && existsSync(path)), { root, lock, drift, path });
}

// ---- points. Builders and adversaries ask questions: where the rules are silent, open to two readings, or lean on something
// unstated. Almost all of them are answerable from the contract, and answering them is the coding agent's work, not the
// person's: nobody accepts a hundred questions. Each point is settled by naming the line of the contract that answers it
// (a rule, the ENVELOPE, the SCOPE, a TABLE…), which has to exist; a point no line answers gets a rule added for it, marked
// EARNED. Only what is truly a product decision goes to the person, as one plain question, and their answer is recorded.
// A word is not a candidate while any point is open.
const openPoints = (lock) => lock.points.filter((p) => !p.by);
const personPoints = (lock) => lock.points.filter((p) => p.by === 'person' && !p.decided);
function addPoints(lock, from, texts) {
  const points = [...lock.points]; let id = points.reduce((m, p) => Math.max(m, p.id), 0);
  for (const text of pointsToAdd(lock.points, from, texts)) points.push({ id: ++id, from, text });   // which texts become points is the word pointsToAdd: a split report belongs to its own pass
  return exactLock({ ...lock, points });
}
const pointsLine = (lock) => pointsLineOf(pointsTally(lock.points.map((p) => ({ by: p.by ?? null, decided: !!p.decided }))));
// rdv questions, as steps: the word questionsPlan says which of these run, and in what order
const QUESTIONS_STEPS = {
  refuseUsage: () => die('usage: rdv questions <name> [--all]     the points builders and adversaries raised that are not settled yet'),
  refuseNotHeld: (c) => die(`nothing called ${c.named} is held here.`),
  printJson: (c) => console.log(JSON.stringify(c.list, null, 1)),
  sayPoints: ({ lock }) => console.log(pointsLine(lock) || `${lock.export}: no points have been raised.`),
  sayEach: (c) => { for (const p of c.list) console.log(pointText(p.id, p.from, p.text, p.by || null, p.by ? String(p.answer) : null, p.decided || null)); },
  sayHowToAnswer: ({ lock }) => console.log(`\nAnswer every open point yourself, from the contract. Write a JSON list, one entry per point:\n  [{ "q": 3, "by": "R2", "answer": "one sentence saying how that line settles it" }, …]\n"by" names the line of the contract that answers it: a rule (R2), or ENVELOPE, SCOPE, INVARIANT, TABLE, PINNED, OUT-OF-DOMAIN. If no line answers it, add a rule that does, marked EARNED, record the contract again (rdv lock ${lock.export} --rules <file>), and name that rule. Use "by": "person" only for a choice about what the product should do that nothing written decides, with the question in one plain sentence. Then: rdv settle ${lock.export} --answers <file>`),
  exitOpen: () => process.exit(1),
  exitOk: () => process.exit(0),
};
async function cmdQuestions() {
  const [named] = positional(); const root = opt('--root') ? real(opt('--root')) : findRoot(); const unit = findUnit(root, named);
  const lock = unit ? readLock(root, unit) : null; const points = lock?.points ?? [];
  const list = pointsListed(points, Boolean(flag('--all')));
  await runSteps(QUESTIONS_STEPS, questionsPlan({ held: Boolean(unit), named: named || null, json: Boolean(flag('--json')), open: points.filter((p) => !p.by).length }), { named, lock, list });
}
async function cmdSettle() {
  const [named] = positional(); const root = opt('--root') ? real(opt('--root')) : findRoot(); const unit = findUnit(root, named); const file = opt('--answers');
  // rdv settle <name> --stage: a room for one settler, who is given the contract and the open points and never the code. The brief
  // is the tool's, so that what a settler may and may not do is the same every time, and is not whatever the agent that started it wrote.
  if (unit && flag('--stage')) { const lock = readLock(root, unit); const dir = unitDir(root, unit); const open = openPoints(lock); if (!open.length) { console.log(`${lock.export}: no point is open.`); return; }
    const room = join(dir, 'settle'); rmSync(room, { recursive: true, force: true }); mkdirSync(room, { recursive: true }); const deps = dependsOn(root, { ...lock, unit }).filter((x) => !x.missing);
    writeFileSync(join(room, 'contract.sir'), readFileSync(join(dir, 'sir', `${unit}.sir`), 'utf8').split('\n').filter((l) => !/^ORACLE value|^ANCHOR |^PROVENANCE |^NOTE /.test(l)).join('\n'));
    writeFileSync(join(room, 'questions.txt'), open.map((p) => `${p.id}. (${p.from}) ${p.text}`).join('\n') + '\n');
    // what "by" may be is said to the settler from the same source that decides it: the labels of this contract's own lines that the word settleBy takes for a label
    const mayBy = [...new Set(blocksOf(readFileSync(join(room, 'contract.sir'), 'utf8')).map((b) => b.name))].filter((n) => !/^R\d+$/.test(n) && settleBy({ by: n }).label && !(deps.length && n === 'DESCRIPTION'));
    writeFileSync(join(room, 'BRIEF.md'), ['You are settling questions that were raised about one function\'s written contract. You have the contract and the questions, and nothing else. You do not have the code and must not look for it.', '',
      'Read only these two files:', `  ${join(room, 'contract.sir')}     the contract: its SIG (signature and types), ENVELOPE (which inputs it covers), and rules R1, R2, …`, `  ${join(room, 'questions.txt')}    the questions, one per line, each starting with its number`, '',
      'For EACH question decide which ONE of these is true, in this order:',
      ' A. It asks about inputs the contract does not cover: values that are not of the SIG\'s declared types, or inputs the ENVELOPE excludes. Answer with by "SIG" (wrong type) or "ENVELOPE" (excluded by the envelope) and one sentence saying why that input is outside.',
      ...(deps.length ? [` W. This contract is a COMPOSITION of ${deps.map((x) => x.word).join(' and ')}. A question about what one of those words does inside (what it accepts or refuses, what it answers) is not this contract's to answer. Answer with by "DEPENDS-ON <word>", naming the one word whose matter it is (${deps.map((x) => `"DEPENDS-ON ${x.word}"`).join(', ')}), and one sentence saying why it is that word's. A question about the WIRING (what is passed from one word to the next, whether a value survives being handed over, the order of the calls, what happens when a word throws) is this contract's, and goes on to B.`] : []),
      ` B. A line of the contract already decides it. Answer with by set to that line's label exactly as written (R3, ENVELOPE, TABLE, PINNED, SCOPE, SIG, INVARIANT${deps.length ? '' : ', DESCRIPTION'}; never NOTE${deps.length ? ' and never DESCRIPTION: in a composition the description is a note and settles nothing' : ': a NOTE is not a line that decides behaviour'}) and one sentence that says WHAT the line decides for this question, quoting its words. "R3 covers it" is not an answer; "R3 says the cut is at 79 characters and the ellipsis is added after, so 81 becomes 80" is.`,
      ' C. It asks whether the behaviour the contract states is the behaviour that is WANTED (a product choice, "is this intended?"), and the contract does state the behaviour. That is B: name the line that states it. The contract is the statement of what is intended.',
      ' D. No line decides it and the input is covered: two careful programmers following the contract could give different answers. Do NOT invent an answer. Put it in unsettled.txt.', '',
      'Be strict about D. If you had to reason from what an implementation would "probably" do, or from the examples of some other rule, it is D.', '',
      `WHAT "by" MAY BE, and nothing else: the label of a rule as it stands in the contract (R1, R2, …)${mayBy.length ? `, or one of these, written exactly so: ${mayBy.join(', ')}` : ''}${deps.length ? ', or DEPENDS-ON followed by the name of one word' : ''}. An answer with any other "by" is not recorded: not TYPE, not BEHAVIOR, not UNIT, not NOTE, not a label of your own. A question about an input that is not of the SIG's types is settled by "SIG", also when the type it breaks is declared on a TYPE line.`, '',
      'Write two files:', `  ${join(room, 'answers.json')}     a JSON list, one object per settled question: {"q": <number>, "by": "<label>", "answer": "<one sentence, at least 8 words>"}`,
      `  ${join(room, 'unsettled.txt')}    one line per unsettled question: its number, then what the two readings are and an input that would tell them apart. Write the file even if it is empty.`, '',
      'Every question\'s number must appear in exactly one of the two files. Reply with one line: how many settled, how many unsettled.'].join('\n') + '\n');
    console.log(`${lock.export}: ${open.length} open point(s). Start one settler now, knowing nothing but its brief:\n  ${relative(root, join(room, 'BRIEF.md'))}\nUse an agent that can only read and write files (rederive:sir-reemitter-cr). Do not show it ${lock.source}.${roleNoteText(root, 'settler')}\n\nWhen it has finished: rdv settle ${lock.export} --answers ${relative(root, join(room, 'answers.json'))}\nWhat it could not settle is in ${relative(root, join(room, 'unsettled.txt'))}: those are yours. Run the code on the input it names, add a rule that says what happens (marked EARNED), record the contract again, and settle the point by that rule.`); return; }
  if (!unit || !file) die('usage: rdv settle <name> --stage                         a room for a settler: the contract and the open points\n       rdv settle <name> --answers <answers.json>     [{ "q": <point number>, "by": "R2" | "ENVELOPE" | "SCOPE" | … | "person", "answer": "<one sentence>" }]\n       for a point put to the person, once they have answered: { "q": 7, "by": "person", "decided": "<their words>" }');
  const lock = readLock(root, unit); const dir = unitDir(root, unit); let rows; try { rows = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { die(`rdv settle: ${file} is not JSON (${e.message})`); } if (!Array.isArray(rows)) die('rdv settle: the answers file is a JSON list.');
  const names = new Set(blocksOf(readFileSync(join(dir, 'sir', `${unit}.sir`), 'utf8')).map((b) => b.name)); const points = lock.points.map((p) => ({ ...p })); const bad = []; const settleDeps = dependsOn(root, { ...lock, unit }).filter((x) => !x.missing);
  // what a row makes of the point it names is the word settleAnswer, composed from settleBy, sentenceOf, settleRoute, settlePerson, settleDependsOn and settleLine
  for (const r of rows) { const p = points.find((x) => x.id === Number(r?.q));
    if (!p) { bad.push(`${JSON.stringify(r?.q)}: there is no point with that number`); continue; }
    const o = settleAnswer(r, { id: p.id, text: p.text, answer: p.answer ?? null }, settleDeps.map((x) => ({ word: x.word, name: x.name })), [...names]);
    if (o.bad !== null) { bad.push(o.bad); continue; }
    p.by = o.by; p.answer = o.answer; if (o.decided === null) delete p.decided; else p.decided = o.decided; }
  // whether the file is recorded whole, in part or not at all, and what is said of the answers left out, is the word settleRecorded
  const rec = settleRecorded(rows.length, bad); if (!rec.record) { for (const l of rec.says) console.error(l); process.exit(rec.exit); }
  const next = exactLock({ ...lock, points }); writeLock(root, unit, next); writeDictionary(root);
  console.log(pointsLine(next)); const mine = personPoints(next);
  if (mine.length) { console.log(`\nFor the person to decide (${mine.length}). Put these to them, in these words, and record what they say (rdv settle ${lock.export} --answers … with "decided"):`); for (const p of mine) console.log(`  ${p.id}. ${p.answer}`); }
  if (openPoints(next).length) console.log(`\n${openPoints(next).length} point(s) are still open: rdv questions ${lock.export}`);
  console.log(''); console.log(receiptText(root, unit, await gradeUnit(root, unit)).split('\n').slice(0, 4).join('\n'));
  for (const l of rec.says) console.error(l); process.exitCode = rec.exit;
}

// ---- accept: the one thing only a person can do. "It works as I expect" is a declaration, by name, on a date. It locks the
// rules. It is not offered for a word that nothing has yet tried to break.
// THE PAGE AND THE PASTE. One page of every word that has earned a declaration, written from the lock files (accept-page.mjs); the
// person rules on it and pastes the rulings back; the word acceptRulings reads them against what is held at that moment. A word is
// named at its stamp (its rules, its signature and the build it was judged by), so a ruling on a word that has moved is refused.
const acceptStamp = (root, unit, lock) => { let sig = ''; try { sig = readJson(join(unitDir(root, unit), 'oracles', `${unit}.json`)).sig; } catch { /* no recorded signature */ } return sha([...lock.rules, sig, lock.verified?.sourceSha ?? ''].join('\n')).slice(0, 10); };
async function acceptPage(root, names) {
  const units = names.length ? names.map((n) => findUnit(root, n) ?? die(`nothing called ${n} is held here.`)) : listUnits(root); const words = [];
  for (const unit of units) { const lock = readLock(root, unit); const standing = labelOf(root, lock); if (!earnedDeclaration(standing)) { if (names.length) die(`${lock.export} cannot be declared working as expected yet: it stands as ${standing}.`, 1); continue; }
    const g = await gradeUnit(root, unit); if (g.state !== 'ok') { if (names.length) die(stopText(g), 1); continue; }
    const receipt = receiptText(root, unit, g);
    words.push({ name: lock.export, source: lock.source, standing, stamp: acceptStamp(root, unit, lock), about: lock.contract?.description ?? '',
      evidence: evidenceLines(receipt),
      questions: personPoints(lock).map((q) => q.answer ?? q.text), rules: lock.rules, receipt }); }
  if (!words.length) die('No word here has earned a declaration yet: a word is put to a person when it is a candidate or verified (rdv status).', 1);
  words.sort((x, y) => pageWordOrder(x.source, x.name, y.source, y.name));
  const data = { project: basename(root), builtAt: today(), by: (opt('--by') ?? '').trim(), words };
  if (flag('--wait')) return servePage(root, data);
  const out = opt('--out') ? resolve(opt('--out')) : join(root, '.rederive', 'review', 'accept.html'); mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, acceptPageHtml(data));
  console.log(`Wrote ${out}: ${words.length} word(s) for a person to rule on.\nOpen it for them (open on macOS, start on Windows, xdg-open on Linux). They choose for each word, copy the rulings and paste them into the chat. (To spare them the copying: rdv accept --page --wait serves the page and records what they press back.)\nSave what they paste, exactly as pasted, to a file, and record it: rdv accept --rulings <file>\nNever write or change a rulings text yourself: it is their declaration.`);
}
/** Record a rulings text as it was given. → { refused: [...] } with nothing recorded, or { summary } of what was. */
async function applyRulings(root, text) {
  const byName = new Map(); const words = []; for (const unit of listUnits(root)) { const lock = readLock(root, unit); byName.set(lock.export, unit); words.push({ name: lock.export, stamp: acceptStamp(root, unit, lock), standing: labelOf(root, lock) }); }
  const r = acceptRulings(text, words);
  // each word about to be declared must still give its recorded answers; one that does not is a refusal like any other
  for (const a of r.accepted) { const g = await gradeUnit(root, byName.get(a.name)); if (g.state !== 'ok') r.refused.push(`${a.name} no longer gives its recorded answers (run rdv)`); }
  if (r.refused.length) return { refused: r.refused };
  for (const a of r.accepted) { const unit = byName.get(a.name); const lock = readLock(root, unit); const mine = personPoints(lock);
    writeLock(root, unit, (exactLock({ ...lock, attested: undefined, accepted: { by: r.by, at: today(), was: labelOf(root, lock), note: a.line, points: lock.points.length, ...(mine.length ? { undecided: mine.length } : {}) } }))); rewriteContract(root, unit, readLock(root, unit)); }
  if (r.accepted.length) writeDictionary(root);
  // every rulings text is kept, as given, in a file of its own: a second page on the same day never writes over the first
  const keptAs = (n) => join(root, '.rederive', 'review', keptRulingsName(today(), n)); let nth = 1; while (existsSync(keptAs(nth))) nth++;
  const kept = keptAs(nth); mkdirSync(dirname(kept), { recursive: true }); writeFileSync(kept, text);
  return { summary: rulingsSummary(r.by, relative(root, kept), r.accepted.map((a) => a.name), r.already, r.notAccepted, r.notRuled) };
}
async function acceptFromRulings(root, file) {
  let text; try { text = readFileSync(file, 'utf8'); } catch { die(`rdv accept --rulings: ${file} cannot be read.`); }
  const r = await applyRulings(root, text);
  if (r.refused) { console.error(`Nothing was recorded. The rulings cannot stand as pasted:\n${r.refused.map((x) => `  ${x}`).join('\n')}\nBuild the page again (rdv accept --page) and put it to the person; do not mend the text.`); process.exit(1); }
  console.log(r.summary);
}
// THE PAGE, SERVED AND WAITED ON. So that nobody copies anything: rdv serves the page on this machine alone, opens it, and waits. The
// person presses one button and the page sends its rulings straight back here, with a token only the page was given; they are read
// and recorded exactly as a pasted text is. The rulings never pass through the agent that started the wait.
async function servePage(root, data) {
  const token = randomBytes(24).toString('hex'); const html = acceptPageHtml({ ...data, submit: { token } }); const hours = Number(opt('--hours') ?? 4);
  await new Promise((done) => {
    const server = createServer((req, res) => { const say = (code, body, type = 'application/json') => { res.writeHead(code, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store' }); res.end(body); };
      const here = [`127.0.0.1:${server.address().port}`, `localhost:${server.address().port}`];
      if (!here.includes(req.headers.host ?? '')) return say(403, '{}');   // asked for by another name: not this page
      const route = pageRoute(req.method, req.url);
      if (route === 'page') return say(200, html, 'text/html');
      if (route === 'none') return say(404, '{}');
      if (req.headers.origin && !here.map((h) => `http://${h}`).includes(req.headers.origin)) return say(403, '{}');   // another site's page may not post here
      let body = ''; req.on('data', (c) => { body += c; if (body.length > 2_000_000) req.destroy(); });
      req.on('end', async () => { let msg; try { msg = JSON.parse(body); } catch { return say(400, '{}'); }
        if (!rulingsPostOk(msg, token)) return say(403, '{}');
        const r = await applyRulings(root, msg.text);
        if (r.refused) return say(200, JSON.stringify({ ok: false, refused: r.refused }));
        say(200, JSON.stringify({ ok: true, summary: r.summary })); console.log(`\n${r.summary}`); server.close(); server.closeAllConnections?.(); done(); }); });
    server.listen(Number(opt('--port') ?? 0), '127.0.0.1', () => { const url = `http://127.0.0.1:${server.address().port}/`;
      console.log(`The page is at ${url} : ${data.words.length} word(s) for a person to rule on. Waiting for them to press "Record my rulings" (up to ${hours} hour(s)); this ends when they do.`);
      if (!flag('--no-open')) { const how = openCommand(process.platform, url); try { spawn(how.cmd, how.args, { stdio: 'ignore', detached: true, windowsHide: true }).on('error', () => console.log(`It could not be opened from here: open ${url} for them.`)).unref(); } catch { console.log(`Open ${url} for them.`); } } });
    setTimeout(() => { console.log(`\nNobody ruled within ${hours} hour(s). Nothing was recorded.`); server.close(); server.closeAllConnections?.(); process.exitCode = 1; done(); }, hours * 3600_000).unref();
  });
}
async function cmdAccept() {
  if (flag('--page')) return acceptPage(opt('--root') ? real(opt('--root')) : findRoot(), positional());
  if (opt('--rulings')) return acceptFromRulings(opt('--root') ? real(opt('--root')) : findRoot(), resolve(opt('--rulings')));
  const [named] = positional(); const root = opt('--root') ? real(opt('--root')) : findRoot(); const unit = findUnit(root, named); const by = (opt('--by') ?? '').trim();
  const usage = 'usage: rdv accept --page --wait [name …]   serve the page of words that have earned a declaration, open it, and record what the person presses back\n       rdv accept --page [name …]      the same page as a file, for them to copy their rulings out of\n       rdv accept --rulings <file>     record the rulings they pasted back from that page, exactly as pasted\n       rdv accept <name> --by <who> [--note "<their words>"]      a person declares it working as expected; the rules lock\n       rdv accept <name> --reopen --by <who> --reason "<why>"     unlock the rules to change them';
  if (!unit) die(named ? `nothing called ${named} is held here.\n${usage}` : usage);
  if (!by || by.startsWith('--')) die(`A declaration is made by a named person.\n${usage}`);
  const lock = readLock(root, unit); const dir = unitDir(root, unit); const label = labelOf(root, lock); const save = (next) => { writeLock(root, unit, next); rewriteContract(root, unit, next); writeDictionary(root); };
  if (flag('--reopen')) { const reason = (opt('--reason') ?? '').trim(); if (!lock.accepted) die(`${lock.export} is not accepted, so there is nothing to reopen.`, 1); if (!reason) die('Reopening needs --reason "<why>". It stays in the record.');
    save(exactLock({ ...lock, accepted: undefined, history: [...lock.history, { reopened: today(), by, reason, was: lock.accepted }] })); console.log(`${lock.export} is reopened by ${by}: "${reason}". Its rules can be changed again, and it is no longer declared working as expected.`); return; }
  if (label === 'ACCEPTED') { console.log(`${lock.export} was already declared working as expected by ${lock.accepted.by} on ${lock.accepted.at}.`); return; }
  if (!earnedDeclaration(label)) die(notYetText(lock.export, label), 1);
  const now = await gradeUnit(root, unit); if (now.state !== 'ok') die(stopText(now), 1);
  const mine = personPoints(lock);
  if (mine.length && !flag('--as-is')) { console.error(`${lock.export} has ${mine.length} question(s) that are yours to decide before you declare it:`); for (const p of mine) console.error(`  ${p.id}. ${p.answer}`); console.error(`Tell the agent your answers and it will record them; or, to declare it working as it is now: rdv accept ${lock.export} --by "${by}" --as-is`); process.exit(1); }
  const all = lock.points.length;
  save(exactLock({ ...lock, attested: undefined, accepted: { by, at: today(), was: label, ...(opt('--note') ? { note: opt('--note') } : {}), points: all, ...(mine.length ? { undecided: mine.length } : {}) } }));
  console.log(`${lock.export}: declared working as expected by ${by}. The rules are locked.${all ? ` ${pointsLine(lock)}` : ''}\n`); console.log(receiptText(root, unit, await gradeUnit(root, unit)));
}

/** rdv attest <name> --note "<why>": where the project lets the coding agent attest (declare.by agent), record that it did, with the
 *  date and its reason. The word stands as ATTESTED (by the coding agent, no person has declared it) until it is built again or a
 *  person declares it. Whether it may is the word attestRefusal. */
async function cmdAttestWord() {
  const root = opt('--root') ? real(opt('--root')) : findRoot(); const [named] = positional(); const unit = named ? findUnit(root, named) : null;
  if (!named) die('usage: rdv attest <name> --note "<why>"', 2); if (!unit) die(`nothing called ${named} is held here.`, 2);
  const lock = readLock(root, unit); const label = labelOf(root, lock); const note = opt('--note') ?? '';
  const refused = attestWhyNot(root, lock.export, label, earnedDeclaration(label), note); if (refused !== null) die(refused, 2);
  const now = await gradeUnit(root, unit); if (now.state !== 'ok') die(stopText(now), 1);
  const next = exactLock({ ...lock, attested: { at: today(), note: note.trim() } }); writeLock(root, unit, next); rewriteContract(root, unit, next); writeDictionary(root);
  console.log(`${lock.export}: attested by the coding agent: "${note.trim()}". No person has declared it working as expected; a person declares it with rdv accept ${lock.export} --by <name>.\n`); console.log(receiptText(root, unit, await gradeUnit(root, unit)));
}

// bare `rdv`: where this project stands. The one thing a person might type.
// rdv status, as steps: the words statusStart and statusReport say which of these run, and in what order
const standingOfResult = (c, r) => labelOf(c.root, r.lock).split(',')[0].toLowerCase();
const STATUS_STEPS = {
  sayMode: (c) => console.log(modeLine(c.mode || null)),
  sayNothingLocked: () => console.log('\nNothing is locked here yet. In Claude Code, just ask for a change. By hand: rdv lock <file> <function> --inputs <inputs.json>\nEvery command: rdv --help'),
  refuseRequire: () => die(`--require takes one of: ${REQUIRE.join(', ')}`),
  grade: async (c) => { for (const u of c.units) c.results.push(await gradeUnit(c.root, u)); c.results = c.results.filter((r) => c.under === null || underHolds(r.lock.source, c.under)); c.stops = c.results.filter((r) => r.state !== 'ok');
    await runSteps(STATUS_STEPS, statusReport({ held: c.results.length, under: c.under, need: c.need }), c); },
  refuseUnder: (c) => die(`nothing is held under ${c.under}`),
  sayHeld: (c) => console.log(heldLine(c.results.length, c.stops.length)),
  sayStops: (c) => { const byType = new Map(); for (const r of c.stops) if (r.state === 'types') (byType.get(r.typeName) ?? byType.set(r.typeName, []).get(r.typeName)).push(r);
    for (const [name, rs] of byType) console.log(typeStopText(name, rs[0].why, rs.map((r) => r.lock.export)));
    for (const r of c.stops) if (r.state !== 'types') console.log(stopText(r) + '\n'); },
  sayRows: (c) => { c.w = Math.max(...c.results.map((r) => r.lock.export.length), 8);
    for (const r of c.results) { const st = strengthNow(c.root, r.lock); console.log(statusRow(r.state === 'ok', r.lock.export, c.w, standingOfResult(c, r), r.total, strengthCell(st ? { caught: st.caught, total: st.total } : null), r.lock.source)); } },
  sayRungs: (c) => { const standings = c.results.map((r) => standingOfResult(c, r)); const count = (names) => standingCounts(standings, names);
    const rungs = [['Held as it is, no written rules yet:', count(['locked', 'recorded'])], ['Built to written rules, not hardened yet:', count(['draft', 'pending', 'candidate'])], ['Attested by the coding agent, no person has declared it:', count(['attested by the coding agent'])], ['Hardened:', count(['accepted', 'verified'])]].filter(([, n]) => n);
    console.log(''); for (const [t, n] of rungs) console.log(`  ${t.padEnd(42)} ${n}`); },
  sayReady: (c) => { c.short = c.results.filter((r) => !meets(c.root, r.lock, c.need)); console.log(readyText(c.short.length, c.results.length, c.under, c.need)); for (const r of c.short) console.log(`  ${r.lock.export.padEnd(c.w)}  ${standingOfResult(c, r).padEnd(9)} ${r.lock.source}`); },
  sayDebt: (c) => { let items = 0, words = 0, ruled = 0; for (const r of c.results) { if (!r.lock.rules.length) continue; ruled++; const n = contractDebt(c.root, r.unit, r.lock).length; if (n) { items += n; words++; } } const debt = debtSummary(items, words, ruled); if (debt !== null) console.log(debt); },
  sayComposed: (c) => { const comp = c.results.filter((r) => dependsOn(c.root, { ...r.lock, unit: r.unit }).length); if (comp.length) { const cap = composerCap(c.root); const at = (r) => r.lock.extra?.composedAt; const looser = comp.filter((r) => Number.isInteger(at(r)) && at(r) > cap);
    console.log(`  Composed from other words: ${comp.length} (${brief(comp.map((r) => r.lock.export).join(', '), 160)}). A composition here may decide ${times(cap)}${looser.length ? `; ${looser.length} were built at a looser setting (${brief(looser.map((r) => `${r.lock.export} at ${at(r)}`).join(', '), 120)})` : ''}. To split finer or coarser: composition.decisions in .rederive/config.json.`); } },
  sayGlue: (c) => { const line = glueSummary(c.root); if (line) console.log(`\n  ${line}`); },
  sayShape: (c) => { try { const sh = projectShape(c.root, heldFns(c.root)).judged; const shape = shapeLine(sh.filter((f) => f.kind === 'misfit').length, sh.length); if (shape !== null) console.log(shape); } catch { /* the measure never blocks status */ } },
  sayVerifier: (c) => { const v = verifierFor(c.root); if (v) console.log(`  Held-out verifier: ${(() => { try { return new URL(v.url).host; } catch { return v.url; } })()}${v.token ? '   (rdv replay asks it)' : '   (no token found)'}`); },
  sayLegend: () => console.log('\nlocked: it still does what it did.   draft: written once to written rules, unchecked.\npending or candidate: built to written rules, with no outside evidence yet (not verified).\nverified: judged on answers from outside the model.   accepted: a person declared it working as expected.\nOne function in full: rdv show <name>     Every word the project has: rdv show'),
  exitByStanding: (c) => process.exit(c.stops.length || c.short.length ? 1 : 0),
};
async function cmdStatus() {
  const root = opt('--root') ? real(opt('--root')) : findRoot();
  const c = { root, mode: modeFor(root), units: listUnits(root), need: opt('--require') ?? null, under: opt('--under')?.replace(/^\.\//, '').replace(/\/$/, '') || null, results: [], stops: [], short: [], w: 8 };
  await runSteps(STATUS_STEPS, statusStart(c.units.length, c.need, REQUIRE), c);
}

// ---- replay: a differential audit. Run what each word did at an earlier commit and what it does now on cases the agent
// has never seen and cannot predict (replay.mjs), and report what changed. Nothing is stored: the earlier commit IS the
// oracle, recomputed each time, so the only secret is the seed. --coarse is what an agent may be shown (counts and case
// ids); the full form, with the calls and both answers, is for a person, and a case shown to anyone is spent.
function checkout(root, ref) {
  const ok = spawnSync('git', ['-C', root, 'rev-parse', '--verify', '--quiet', `${ref}^{commit}`], { encoding: 'utf8' }); if (ok.status !== 0) die(`rdv replay: ${ref} is not a commit in this repository.`, 2);
  const dir = mkdtempSync(join(tmpdir(), 'rdv-replay-')); const tar = spawnSync('git', ['-C', root, 'archive', '--format=tar', ok.stdout.trim()], { maxBuffer: 1024 * 1024 * 1024 });
  if (tar.status !== 0 || spawnSync('tar', ['-x', '-C', dir], { input: tar.stdout }).status !== 0) die(`rdv replay: could not read the files of ${ref}.`, 1);
  if (existsSync(join(root, 'node_modules')) && !existsSync(join(dir, 'node_modules'))) { try { symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules')); } catch { /* it will say what it cannot load */ } }
  // a Dart package runs by what `pub get` resolved, which is never committed: carry it over for each package of the commit, and
  // date it after the pubspec it sits beside, or Dart takes it for stale and goes to fetch
  const carry = (rel, depth) => { let names = []; try { names = readdirSync(join(dir, rel), { withFileTypes: true }); } catch { return; }
    if (names.some((n) => n.name === 'pubspec.yaml')) { for (const f of ['.dart_tool/package_config.json', '.dart_tool/package_graph.json', 'pubspec.lock']) { const from = join(root, rel, f), to = join(dir, rel, f); if (existsSync(from) && !existsSync(to)) { try { mkdirSync(dirname(to), { recursive: true }); copyFileSync(from, to); const t = new Date(Date.now() + 2000); utimesSync(to, t, t); } catch { /* it will say what it cannot run */ } } } }
    if (depth < 4) for (const n of names) if (n.isDirectory() && !n.name.startsWith('.') && n.name !== 'node_modules' && n.name !== 'build') carry(join(rel, n.name), depth + 1); };
  carry('', 0);
  return real(dir);
}
// A MOVED WORD IS THE SAME WORD. An earlier commit holds it at the address it had then, which its history names (rdv move writes it):
// the earlier version is read from the first of those addresses that the earlier files have (the word earlierAddresses gives them in order).
const sourceAt = (dir, lock) => earlierAddresses(lock.source, lock.history.filter((h) => typeof h?.moved === 'string' && typeof h?.from === 'string').map((h) => ({ moved: h.moved, from: h.from, to: String(h.to ?? ''), at: typeof h.at === 'string' ? h.at : null }))).find((p) => existsSync(join(dir, p))) ?? lock.source;
async function replayOne(root, unit, baseDir, headDir, seed, round, n) {
  const lock = readLock(root, unit); const out = { unit, word: lock.export, source: lock.source, ran: 0, skipped: 0, differ: [] };
  // a word in another language is called by its recorded signature, which is read here and not from the earlier commit
  let sig; if (isGo(lock.source) || isDart(lock.source)) { try { sig = readJson(join(unitDir(root, unit), 'oracles', `${unit}.json`)).sig; } catch { /* loadFn says so */ } }
  let was, now; try { now = await loadFn(headDir, lock, sig); } catch (e) { return { ...out, status: 'gone', why: e.message }; }
  try { was = await loadFn(baseDir, { ...lock, source: sourceAt(baseDir, lock) }, sig); } catch { return { ...out, status: 'new' }; }   // a word that was moved since is read where it stood then
  const cases = hiddenCases(flatten(readBatches(root, unit)).inputs, seed, `${unit}\n${round}`, n); const clock = lock.clock ? Date.parse(lock.clock) : CLOCK;
  const show = (o) => ('threw' in o ? `FAILS (${brief(o.threw, 70)})` : (() => { try { return brief(JSON.stringify(encodeLegacy(o.value)) ?? 'undefined', 160) + (o.changed?.some(Boolean) ? `   and leaves its arguments as ${brief(JSON.stringify(encodeLegacy(o.live)), 120)}` : ''); } catch { return '(a value that cannot be shown)'; } })());
  for (const raw of cases) {
    let args; try { args = decodeLegacy(raw); } catch { out.skipped++; continue; }
    const a = await settled(runOnce(was, args, clock), clock), b = await settled(runOnce(now, args, clock), clock);
    if (!sameAnswer(a, await settled(runOnce(was, args, clock), clock))) { out.skipped++; continue; }   // nothing stable to compare
    out.ran++; if (!sameAnswer(a, b)) out.differ.push({ id: sha(`${seed}\n${JSON.stringify(raw)}`).slice(0, 8),   // salted with the seed: an id cannot be matched to a guessed input
       call: call(lock, raw.map((x) => JSON.stringify(x) ?? '{"__t":"undef"}')), was: show(a), now: show(b) });
  }
  return { ...out, status: out.differ.length ? 'changed' : 'same' };
}
// The same audit, judged somewhere this machine cannot see into. Each word's two versions and its recorded inputs are sent;
// the verifier draws the cases from a seed only it holds and answers yes or no per word. No case, count or answer comes back.
const VERIFIER_MOST = 60;   // what the held-out verifier accepts in one request ("send between 1 and 60 words")
const VERIFIER_UNITS = 4000000;   // and how much text one request carries: the door it is behind takes 6 MB
// The other files a word's file needs, found by following the relative imports it names (the word importsOf) from file to file:
// [{ path, text }], paths from the root, the word's own file left out. A name that is no file here is passed over: if the word
// truly needs it, the verifier will say it could not run the word.
function companionFiles(dir, source) {
  const seen = new Map(), todo = [source];
  while (todo.length) { const at = todo.pop(); let text; try { text = seen.has(at) ? null : readFileSync(join(dir, at), 'utf8'); } catch { text = null; }
    if (text === null) continue; seen.set(at, text);
    for (const spec of importsOf(text)) if (spec.startsWith('.')) { const to = posix.normalize(posix.join(posix.dirname(at), spec)); if (!to.startsWith('..')) todo.push(to); } }
  seen.delete(source); return [...seen].map(([path, text]) => ({ path, text }));
}
async function replayRemote(root, units, baseDir, headDir, base, round, url, token) {
  if (!token) die('rdv replay: the verifier\'s token is missing. Give --token <token>, set RDV_VERIFIER_TOKEN, or check the token file named by: rdv setup --status', 2);
  const words = [], local = [];
  for (const u of units) { const lock = readLock(root, u); const read = (dir, source = lock.source) => { try { return readFileSync(join(dir, source), 'utf8'); } catch { return null; } };
    const head = read(headDir), was = read(baseDir, sourceAt(baseDir, lock));
    const can = remoteSendable(head, was);   // the word remoteSendable: gone, sent on its own, or (notSent) in need of other files
    if (can === 'gone') { local.push({ name: lock.export, verdict: 'gone' }); continue; }
    const wire = { name: lock.export, exportName: lock.symbol ?? lock.export, ext: extname(lock.source).slice(1) || 'mjs', clock: lock.clock ? Date.parse(lock.clock) : null, recorded: flatten(readBatches(root, u)).inputs, base: was, head };
    const texts = new Map(); let units = head.length + (was ?? '').length;
    if (can === 'notSent') {   // it goes together with the files it needs, each text under a key so that one many words need is sent once
      const keyed = (files) => files.map((f) => { const key = sha(f.text); texts.set(key, f.text); return [f.path, key]; });
      const hf = companionFiles(headDir, lock.source), bf = was === null ? [] : companionFiles(baseDir, sourceAt(baseDir, lock));
      Object.assign(wire, { headPath: lock.source, headFiles: keyed(hf) }, was === null ? {} : { basePath: sourceAt(baseDir, lock), baseFiles: keyed(bf) });
      for (const t of texts.values()) units += t.length;
      const why = bundleVerdict(Math.max(hf.length, bf.length), units);   // the word bundleVerdict: too many files or too much text is not sent, and says why
      if (why !== null) { local.push({ name: lock.export, verdict: 'not sent', why }); continue; } }
    words.push({ wire, texts, size: units + JSON.stringify(wire.recorded).length }); }
  // how the words are cut into requests, by count and by size, is the word replayBatches; what comes back is reported together
  const answer = { ok: true, words: [] };
  for (const g of replayBatches(words.map((w) => w.size), VERIFIER_MOST, VERIFIER_UNITS)) { let res, part; const part0 = words.slice(g.from, g.to); const blobs = Object.fromEntries(part0.flatMap((w) => [...w.texts]));
    try { res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ round, blobs, words: part0.map((w) => w.wire) }) }); } catch (e) { die(`rdv replay --remote: could not reach ${url} (${String(e?.cause?.code ?? e?.message ?? e)})`, 1); }
    try { part = await res.json(); } catch { die(`rdv replay --remote: ${url} did not answer in JSON (HTTP ${res.status})`, 1); }
    if (!res.ok || !Array.isArray(part.words)) die(`rdv replay --remote: the verifier refused the request (HTTP ${res.status}${part?.error ? `: ${part.error}` : ''})`, 1);
    answer.words.push(...part.words); }
  const all = [...answer.words, ...local].sort((a, b) => (a.name < b.name ? -1 : 1)); const w = Math.max(...all.map((r) => r.name.length), 8);
  const WORDS = { yes: 'yes       ', no: 'NO        ', new: 'new       ', gone: 'GONE      ', refused: 'not judged', 'not sent': 'not sent  ' };
  const WHY = { yes: 'behaves as it did, on cases held where this machine cannot see them', no: 'does not behave as it did', new: `not in ${base}: nothing to compare it with`, gone: 'its file is missing', refused: 'the verifier could not run it' };
  console.log(`Held-out audit by ${new URL(url).host}: ${base} against ${opt('--head') ?? 'the files as they are now'}.\n`);
  for (const r of all) console.log(`  ${WORDS[r.verdict] ?? r.verdict}  ${r.name.padEnd(w)}  ${r.why ?? WHY[r.verdict] ?? ''}`);
  const bad = all.some((r) => r.verdict === 'no' || r.verdict === 'gone');
  console.log(bad ? '\nThe cases are held by the verifier and are not available here. If the change was meant to keep behaviour, find what it broke in general. If it was meant to change behaviour, say so to the person.' : '\nNothing sent behaves differently on the held-out cases.');
  return bad ? 1 : 0;
}
const HELD_OUT_ASKS = 3;   // per word, between commits: a yes-or-no that can be asked without limit can be searched against
async function heldOutCheck(root) {
  const v = verifierFor(root); if (!v?.token) return null;
  const git = (...a) => spawnSync('git', ['-C', root, ...a], { encoding: 'utf8' }); const head = git('rev-parse', '--verify', '--quiet', 'HEAD'); if (head.status !== 0) return null;
  const memo = join(tmpdir(), `rdv-heldout-${sha(root).slice(0, 16)}.json`); let asked = { head: null, units: {} }; try { const m = JSON.parse(readFileSync(memo, 'utf8')); if (m.head === head.stdout.trim()) asked = m; } catch { /* nothing asked yet */ }
  asked.head = head.stdout.trim();
  const changed = listUnits(root).filter((u) => { const l = readLock(root, u); if (recordedOnly(l)) return false; const answers = join('.rederive', 'units', u, 'oracles');
    return git('cat-file', '-e', `HEAD:${l.source}`).status === 0 && git('diff', '--quiet', 'HEAD', '--', l.source).status === 1 && git('diff', '--quiet', 'HEAD', '--', answers).status === 0 && git('ls-files', '--others', '--exclude-standard', '--', answers).stdout.trim() === '' && asked.units[u]?.sha !== fileSha(root, readLock(root, u)); });
  // a word the recorded answers already caught is in STOP: the agent has been told, and asking the verifier would spend a check to learn nothing
  for (const u of [...changed]) { let ok = false; try { ok = (await gradeUnit(root, u)).state === 'ok'; } catch { /* cannot tell: leave it out */ } if (!ok) changed.splice(changed.indexOf(u), 1); }
  const turn = (u) => heldOutTurn(asked.units[u]?.asks, asked.units[u]?.told, HELD_OUT_ASKS);
  const spent = changed.filter((u) => turn(u) === 'spent'); const due = changed.filter((u) => turn(u) === 'due');
  const out = [];
  if (due.length) { const r = spawnSync(process.execPath, [...process.execArgv, process.argv[1], 'replay', 'HEAD', ...due, '--root', root], { encoding: 'utf8', timeout: 45000 });
    if (r.status === 0 || r.status === 1) { for (const u of due) asked.units[u] = { sha: fileSha(root, readLock(root, u)), asks: (asked.units[u]?.asks ?? 0) + 1 };
      if (r.status === 1) out.push(heldOutNote(r.stdout, due.length, HELD_OUT_ASKS)); } }
  if (spent.length) { for (const u of spent) asked.units[u].told = true; out.push(`HELD-OUT CHECK USED UP  ${spent.map((u) => readLock(root, u).export).join(', ')}: changed again after being checked ${HELD_OUT_ASKS} times since the last commit, and will not be checked again until the next one. Tell the person this version has not been checked.`); }
  try { writeFileSync(memo, JSON.stringify(asked)); } catch { /* best effort */ }
  return out.length ? out.join('\n\n') : null;
}
async function cmdReplay() {
  const root = opt('--root') ? real(opt('--root')) : findRoot();
  if (opt('--one')) { const r = await replayOne(root, opt('--one'), opt('--base-dir'), opt('--head-dir'), process.env.RDV_REPLAY_SEED, opt('--round') ?? '1', parseInt(opt('--n') ?? '200', 10)); console.log(JSON.stringify(r)); return; }
  // rdv replay [base] [names…]: with no base it is the last commit. A first word that is a held name, not a commit, is a name.
  let [base, ...names] = positional(); const isCommit = (ref) => spawnSync('git', ['-C', root, 'rev-parse', '--verify', '--quiet', `${ref}^{commit}`], { encoding: 'utf8' }).status === 0;
  if (base && !isCommit(base) && findUnit(root, base)) { names = [base, ...names]; base = undefined; } base ??= 'HEAD';
  const only = names.map((nm) => findUnit(root, nm) ?? die(`nothing called ${nm} is held here. held: ${lockedNames(root)}`));
  const units = (only.length ? only : listUnits(root)).filter((u) => !recordedOnly(readLock(root, u)));
  const given = opt('--seed') ?? process.env.RDV_REPLAY_SEED; const seed = given ?? randomBytes(24).toString('hex'); const round = opt('--round') ?? '1'; const n = countOption(opt('--n') ?? null, 200, 1);
  const set = verifierFor(root); const remote = replayVerifier(opt('--remote') ?? null, flag('--local'), Boolean(given), set?.url ?? null);   // a verifier that was set up is asked, unless a seed is given or --local says not to
  // THE FLOW IS A PLAN. What is to be replayed, and where, is gathered once; the word replayPlan answers the refusal that stops the command or
  // the steps it takes, in order, and each step is one of the small functions below.
    // the held-out verifier runs JavaScript. A word whose home is Dart or Go is not sent to be marked "not judged": it is judged
    // on this machine, on hidden cases drawn from a seed that is not kept, and said to have been
  const foreign = units.filter((u) => { const src = readLock(root, u).source; return isGo(src) || isDart(src); }); const sent = units.filter((u) => !foreign.includes(u));
  const todo = replayPlan({ units: units.length, remote: remote || null, foreign: foreign.length, json: flag('--json') });
  if (todo.refusal !== null) die(todo.refusal, 1);
  let baseDir = root, headDir = root, code = 0; const results = [];   // what the steps hand on to each other
  const STEPS = {
  checkOut: () => { baseDir = checkout(root, base); headDir = opt('--head') ? checkout(root, opt('--head')) : root; },
  askVerifier: async () => {
    try { if (sent.length) code = await replayRemote(root, sent, baseDir, headDir, base, round, remote, opt('--token') || process.env.RDV_VERIFIER_TOKEN || set?.token); } finally { for (const d of [baseDir, headDir]) if (d !== root) rmSync(d, { recursive: true, force: true }); }
  },
  judgeForeignHere: () => {
    if (foreign.length) { console.log(`${sent.length ? '\n' : ''}${foreign.length} word(s) are not JavaScript, which is all the held-out verifier runs. They are judged on this machine instead:\n`);
      const r = spawnSync(process.execPath, [...process.execArgv, process.argv[1], 'replay', base, ...foreign.map((u) => readLock(root, u).export), '--local', '--root', root, '--round', round, '--n', String(n), ...(opt('--head') ? ['--head', opt('--head')] : [])], { stdio: 'inherit' }); code = Math.max(code, r.status ?? 1); }
  },
  runHere: () => {
  try {
    for (const u of units) {
      const r = spawnSync(process.execPath, [...process.execArgv, process.argv[1], 'replay', '--root', root, '--one', u, '--base-dir', baseDir, '--head-dir', headDir, '--round', round, '--n', String(n)], { encoding: 'utf8', timeout: 90000, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, RDV_REPLAY_SEED: seed } });
      let one = null; try { one = JSON.parse(r.stdout.trim().split('\n').at(-1)); } catch { /* it did not finish */ }
      results.push(one ?? { unit: u, word: readLock(root, u).export, source: readLock(root, u).source, status: r.status === null ? 'hung' : 'broke', why: brief((r.stderr ?? '').trim().split('\n')[0] ?? '', 120), ran: 0, differ: [] });
    }
  } finally { for (const d of [baseDir, headDir]) if (d !== root) rmSync(d, { recursive: true, force: true }); }
  code = results.some((r) => !['same', 'new'].includes(r.status)) ? 1 : 0;
  },
  printJson: () => {
  { console.log(JSON.stringify(flag('--coarse') ? results.map(({ differ, ...r }) => ({ ...r, differ: differ.map((d) => d.id) })) : results, null, 1)); }
  },
  printReport: () => {
  {
    const coarse = flag('--coarse'); const w = Math.max(...results.map((r) => r.word.length), 8);
    console.log(`Differential audit: ${base} against ${opt('--head') ?? 'the files as they are now'}. Up to ${n} hidden cases per word, round ${round}, drawn from ${given ? 'the seed given' : 'a one-time seed that is not kept'}.\n`);
    // what each word's line says, the lines for a word that changed, and the last paragraph are words (replayLine, replayChangedLines, replayClosing)
    for (const r of results) {
      const head = `${r.word.padEnd(w)}  `; const line = replayLine({ status: r.status, head, ran: r.ran, why: String(r.why), base });
      if (line !== null) { console.log(line); continue; }
      for (const l of replayChangedLines({ head, ran: r.ran, coarse, differ: r.differ.map((d) => ({ id: d.id, call: d.call, was: d.was, now: d.now })) })) console.log(l);
    }
    const bad = results.filter((r) => !['same', 'new'].includes(r.status)).length;
    console.log(replayClosing(bad > 0, coarse, Number(round) + 1 || 2));
  }
  },
  leave: () => { process.exit(code); },
  };
  for (const step of todo.steps) await STEPS[step]();
}

// ---- sweep: what code that runs at once can reach. Words are sequential; two things run at once only where the glue starts them
// (a go statement, a handler handed to a server). So the question is asked of the glue: for everything it starts, what state can
// each reach, and where do two of them reach the same thing with one of them writing. What is printed is of three kinds: a place
// that is RAISED (read it), and two kinds of CLAIM that the code relies on and nothing states (one entry owns this; this is written
// once and then only shared). A claim is for a contract to say and a checker to check. Go only, for now.
async function cmdSweep() {
  const start = opt('--root') ? real(opt('--root')) : real(positional()[0] ?? process.cwd()); const mod = goModuleAt(start);
  if (!mod) die('rdv sweep: there is no Go module here (no go.mod at or above this directory). The sweep reads Go, for now.', 2);
  const r = sweepGo(mod); process.stdout.write(r.out); process.exit(r.code);
}

// ---- glue: the logic that is in no word. See glue.mjs for what is counted and why.
// A word is sometimes held THROUGH a few lines that reach the real function (it is handed a buffer, or answers a set, which no
// recorded answer can hold, so a small adapter turns the values). The contract then states what the real function decides, and the
// measure of what is stated must count it. The project says so, word by word, in .rederive/config.json:
//   "standsFor": { "languagesOf": ["cli/features.mjs#languagesOf"] }
// Only a held word may be named, and only a file that is there; anything else is reported, never counted.
function standsFor(root) { let cfg = {}; try { cfg = JSON.parse(readFileSync(join(root, '.rederive', 'config.json'), 'utf8')).standsFor ?? {}; } catch { /* no config */ }
  const words = new Set(listUnits(root).map((u) => readLock(root, u).export)); const fns = [], bad = [];
  for (const [word, list] of Object.entries(cfg)) { if (!words.has(word)) { bad.push(`${word} is not a held word`); continue; }
    for (const ref of Array.isArray(list) ? list : []) { const [source, fn] = String(ref).split('#'); if (!fn || !existsSync(join(root, source))) { bad.push(`${word}: ${ref} is not a function in a file that is here`); continue; } fns.push({ source, fn, word }); } }
  return { fns, bad }; }
const heldFns = (root) => [...listUnits(root).map((u) => { const l = readLock(root, u); return { source: l.source, fn: l.symbol ?? l.export }; }), ...standsFor(root).fns];
const gluePath = (root) => join(root, '.rederive', 'glue.json');
const GLUE_STEP = 4;   // a function has to gain this many decisions and calculations in one turn to be worth a word about
function glueSummary(root) { const g = projectLogic(root, heldFns(root)); if (!g.glue.length && !g.wordScore) return ''; const all = g.glueScore + g.wordScore; const pct = all ? Math.round((g.wordScore / all) * 100) : 0; const other = unmeasuredFiles(root);
  return `Stated: ${pct}% of this project's decisions are in a word (${g.wordScore} of ${all}); ${g.glueScore} in ${g.glue.length} function(s) are in none. To see where: rdv glue${other.length ? `\n  Not measured: ${other.length} source file(s) in a language this measure does not read (${brief(other.slice(0, 4).join(', '), 120)}${other.length > 4 ? ', …' : ''}). What they decide is counted nowhere.` : ''}`; }
const SHAPE_WHY = { much: ['decides too much', (max) => `more than ${max} decisions in one function. Split it into named words, each small enough to say in a sentence`],
  mixed: ['decides and composes', () => 'it makes decisions of its own and calls other functions of the project. Move the deciding into a leaf with a name, and leave the calls here'],
  outside: ['mixes the outside with logic', () => 'it reads or writes the outside world and decides things. Work out what to show or do in one function, and do it in another'],
  top: ['logic at the top of a file', () => 'decisions that sit in no function at all. Give them a name'] };
// rdv glue --shape, as steps: the word shapePlan says which of these run, and in what order
const SHAPE_STEPS = {
  printJson: ({ sh }) => console.log(JSON.stringify(sh, null, 1)),
  saySummary: ({ sh, fit, not }) => { const n = (k) => fit.filter((f) => f.kind === k).length; const lists = fit.filter((f) => f.list).length;
    console.log(shapeSummary({ judged: sh.judged.length, words: sh.words, fit: fit.length, leaf: n('leaf'), composite: n('composite'), lists, edge: n('edge'), misfits: not.length })); },
  sayMisfits: ({ not, max }) => { const top = flag('--all') ? Infinity : countOption(opt('--top') ?? null, 12, 1);
  for (const [why, [title, say]] of Object.entries(SHAPE_WHY)) { const these = not.filter((f) => f.why === why); if (!these.length) continue;
    console.log(`  ${title} (${these.length}): ${say(max)}.`); console.log('      decides  calls  outside   where');
    for (const f of these.slice(0, top)) console.log(shapeRow(f.decisions, f.calls.length, f.outside, f.file, f.line, f.fn));
    { const more = moreNote(these.length, Math.min(top, these.length), '      ', '--all'); if (more !== null) console.log(more); } console.log(''); } },
  sayUnread: ({ sh }) => console.log(`Could not be read, so not judged: ${sh.unread.join(', ')}\n`),
  sayLegend: ({ max }) => console.log(`A function does one of three things. It DECIDES: at most ${max} decisions, calling nothing else of this project. It COMPOSES: it calls this project's words and decides at most once itself (best written as a list: export const update = seq(readInput, think, advance)). Or it touches the OUTSIDE (keys, the screen, the clock, randomness) and decides at most once. Held words are leaves by contract and are not judged.`),
  exitMisfits: () => process.exit(1),
  exitOk: () => process.exit(0),
};
async function cmdShape(root) {
  const max = countOption(opt('--max') ?? null, 6, 1); const sh = projectShape(root, heldFns(root), { max }); const fit = sh.judged.filter((f) => f.kind !== 'misfit'), not = sh.judged.filter((f) => f.kind === 'misfit');
  await runSteps(SHAPE_STEPS, shapePlan({ json: Boolean(flag('--json')), misfits: not.length, unread: sh.unread.length }), { sh, fit, not, max });
}
// ---- a hand translation. Asked for the project in another language, an agent reads the original and writes the new one itself,
// word by word; being told not to does not stop it (tried: the instruction was delivered and ignored). So it is looked for:
// a source file in another language that defines a function with a held word's name, when that word has no graded port to
// that language, is a word translated by hand. Which files belong to a language, and what counts as defining a function in
// one, are the language driver's to say. Said once for each.
async function handPorts(root) {
  const words = listUnits(root).map((u) => readLock(root, u)).filter((l) => !recordedOnly(l)); if (!words.length) return []; const found = [];
  for (const d of await allDrivers()) {
    const want = new Map(); for (const l of words) if (!l.ports[d.id]?.verified) want.set(snake(l.export), l.export); if (!want.size) continue;
    const g = spawnSync('git', ['-C', root, 'ls-files', '-co', '--exclude-standard', '--', ...d.files], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }); let files;
    if (g.status === 0) files = g.stdout.split('\n').filter(Boolean);
    else { files = []; const ends = d.files.map((f) => f.replace(/^\*/, '')); const walk = (dir, depth) => { if (depth > 8) return; for (const n of readdirSync(dir, { withFileTypes: true })) { if (['node_modules', 'target', '.git', '.rederive', '__pycache__', '.venv'].includes(n.name)) continue; const p = join(dir, n.name); if (n.isDirectory()) walk(p, depth + 1); else if (ends.some((e) => n.name.endsWith(e))) files.push(relative(root, p)); } }; try { walk(root, 0); } catch { /* unreadable: nothing found */ } }
    for (const f of files.filter((x) => !x.startsWith('.rederive/')).slice(0, 3000)) { let text; try { text = readFileSync(join(root, f), 'utf8'); } catch { continue; } if (text.length > 400000) continue;
      let names = []; try { names = d.defines(text); } catch { /* a driver that cannot read a file found nothing in it */ }
      for (const n of new Set(names)) if (want.has(snake(n))) found.push({ word: want.get(snake(n)), file: f, lang: d.id, name: d.name }); }
  }
  return found;
}
async function handPortNotice(root) {
  const found = await handPorts(root); if (!found.length) return null; const memo = join(tmpdir(), `rdv-handport-${sha(root).slice(0, 16)}.json`); let told = []; try { told = JSON.parse(readFileSync(memo, 'utf8')); } catch { /* first time */ }
  const fresh = found.filter((x) => !told.includes(`${x.file}#${x.word}`)); if (!fresh.length) return null; try { writeFileSync(memo, JSON.stringify([...told, ...fresh.map((x) => `${x.file}#${x.word}`)])); } catch { /* best effort */ }
  const w = Math.max(...fresh.map((x) => x.word.length)); const langs = [...new Set(fresh.map((x) => x.name))].join(' and '); const id = fresh[0].lang;
  return `HAND PORT  ${fresh.length} of this project's words ${fresh.length === 1 ? 'has' : 'have'} been written in ${langs} by hand:\n${fresh.slice(0, 12).map((x) => `    ${x.word.padEnd(w)}  ${x.file}`).join('\n')}${fresh.length > 12 ? `\n    …and ${fresh.length - 12} more` : ''}\n\n`
    + `A word is not translated by hand. Whoever translates it has the original in front of them, and nothing checks the result against answers it was not shown. For each word above: rdv port <name> --lang ${id}, start the independent builders it names (they are given the contract, never the existing code), then rdv port <name> --lang ${id} --grade, and use what was graded as it is. If rdv port refuses a word, do what it says and port it then. Take the hand-written versions out. What is not a word (the loop, drawing, input) is yours to write, calling the ported words. This is said once for each.`;
}

// The shape of the code is watched without anyone asking. When a session starts, the functions that already fit no shape, and
// the small deciding functions nobody holds, are noted as the starting point. At the end of each turn the same is measured
// again, and the agent is told about what that turn added or made worse, once. What was already there is left alone.
const shapePath = (root) => join(tmpdir(), `rdv-shape-${sha(root).slice(0, 16)}.json`);
function shapeNow(root) {
  const out = {}; for (const f of projectShape(root, heldFns(root)).judged) { const key = `${f.file}#${f.fn}`;
    const watch = shapeWatch(f.kind, f.why, f.list, f.decisions, f.calculations); if (watch) out[key] = { ...f, ...watch }; }
  return out;
}
function shapeStart(root) { try { writeFileSync(shapePath(root), JSON.stringify(Object.fromEntries(Object.entries(shapeNow(root)).map(([k, f]) => [k, [f.tag, f.weight]])))); } catch { /* best effort */ } }
function shapeWorse(root) {
  const now = shapeNow(root); let base = null; try { base = JSON.parse(readFileSync(shapePath(root), 'utf8')); } catch { /* no starting point: take this as one */ }
  const flat = Object.fromEntries(Object.entries(now).map(([k, f]) => [k, [f.tag, f.weight]])); try { writeFileSync(shapePath(root), JSON.stringify(flat)); } catch { /* best effort */ }
  if (!base) return [];
  return Object.entries(now).filter(([k, f]) => !(k in base) || base[k][0] !== f.tag || f.weight > base[k][1] + 1).map(([, f]) => f).sort((a, b) => b.decisions - a.decisions);
}
const SHAPE_SAYS = { much: (f) => `decides ${f.decisions} things in one function`, mixed: (f) => `decides ${f.decisions} things and also calls ${f.calls.length} of this project's functions`, outside: (f) => `touches the outside (${f.outside.slice(0, 2).join(', ')}) and decides ${f.decisions} things`, top: (f) => `${f.decisions} decisions at the top of the file, in no function`, unheld: (f) => `decides ${f.decisions} and calculates ${f.calculations}, and is not a held word` };
// rdv glue, as steps: the word gluePlan says which of these run, and in what order
const GLUE_STEPS = {
  warnStandIns: ({ sf }) => { for (const b of sf.bad) console.error(`standsFor in .rederive/config.json: ${b}. It is not counted.`); },
  sayStandIns: ({ sf }) => console.log(`Counted as stated because the project says a word stands for it (.rederive/config.json, standsFor): ${brief(sf.fns.map((f) => `${f.source} ${f.fn} (${f.word})`).join(', '), 600)}\n`),
  printJson: ({ g }) => console.log(JSON.stringify(g, null, 1)),
  sayNone: () => console.log('No decisions or calculations were found outside the held words.'),
  saySummary: ({ root }) => console.log(`${glueSummary(root).replace(' To see where: rdv glue', '') || 'Nothing here decides anything yet.'}\n`),
  sayHeader: () => console.log('  decides  calculates  where'),
  sayRows: ({ g, top }) => { for (const e of g.glue.slice(0, top)) console.log(glueRow(e.decisions, e.calculations, e.file, e.line, e.fn, Boolean(e.flutter))); },
  sayMore: ({ g, top }) => { const more = moreNote(g.glue.length, Math.min(top, g.glue.length), '  ', 'rdv glue --all'); if (more !== null) console.log(more); },
  sayUnread: ({ g }) => console.log(`\nCould not be read, so not counted: ${g.unread.join(', ')}`),
  sayFlutter: ({ g }) => { const note = flutterNote(g.flutterScore || 0, g.glueScore); if (note !== null) console.log(note); },
  sayLegend: () => console.log('\nDecides: if, ?:, switch cases, && || ??, comparisons. Calculates: arithmetic with a constant, Math calls.\nNot all of it needs a name: drawing and wiring are glue. A rule of the product is not: a price, a rate, a limit, a formula, or the condition for something to happen. A function that mostly decides is the first place to look.'),
};
async function cmdGlue() {
  const root = opt('--root') ? real(opt('--root')) : findRoot(); if (flag('--shape')) return cmdShape(root);
  const g = projectLogic(root, heldFns(root)); const sf = standsFor(root); const top = flag('--all') ? Infinity : countOption(opt('--top') ?? null, 25, 1);
  await runSteps(GLUE_STEPS, gluePlan({ json: Boolean(flag('--json')), standIns: sf.fns.length, glue: g.glue.length, unread: g.unread.length }), { root, g, sf, top });
}
// What grew since the last time this was asked. The first time, everything already here is taken as the starting point.
function glueGrowth(root) {
  const now = {}; for (const e of projectLogic(root, heldFns(root)).glue) now[`${e.file}#${e.fn}`] = e;
  let base = null; try { base = JSON.parse(readFileSync(gluePath(root), 'utf8')); } catch { /* first time */ }
  const flat = Object.fromEntries(Object.entries(now).map(([k, e]) => [k, e.score]));
  const grown = base ? Object.entries(now).filter(([k, e]) => e.score - (base[k] ?? 0) >= GLUE_STEP).map(([k, e]) => ({ ...e, by: e.score - (base[k] ?? 0), isNew: !(k in base) })).sort((a, b) => b.by - a.by) : [];
  if (!base || JSON.stringify(base) !== JSON.stringify(flat)) { try { mkdirSync(join(root, '.rederive'), { recursive: true }); writeFileSync(gluePath(root), JSON.stringify(flat, null, 1) + '\n'); } catch { /* best effort */ } }
  return grown;
}

async function cmdReceipt() {
  const root = opt('--root') ? real(opt('--root')) : findRoot(); const [one] = positional(); const named = one ? findUnit(root, one) : null; const units = named ? [named] : listUnits(root);
  if (one && !named) die(`nothing called ${one} is locked. locked: ${lockedNames(root)}`);
  if (!units.length) { console.log('Nothing is locked yet.'); return; }
  const parts = []; for (const u of units) parts.push(receiptText(root, u, await gradeUnit(root, u)));
  console.log(parts.join('\n\n'));
}


// Claude Code hook (PostToolUse on Edit/Write): if the edited file holds a locked function, check it now. A Stop goes to
// stderr with exit 2, which Claude Code feeds back to the agent. The check runs in a child with a timeout: a module that
// hangs on import must never hang the session.
// The rule for a STOP. The person is the authority on what they asked for, so a change they asked for is recorded on their
// words and reported, never held up for a second permission. Anything their request does not explain is a mistake or a
// question, and is never recorded on the agent's own judgment.
const WHAT_NOW = 'If every changed answer is what the person asked for, record it with their own words as the reason (rdv relock <name> --accept --reason "<their words>"; a word with written rules also needs its rules updated and given with --rules), add inputs for the new behavior, and tell them which answers changed. If any changed answer is NOT explained by what they asked, do not record anything: fix the edit, or show them that answer and ask.';
async function cmdHook() {
  let input = ''; for await (const c of process.stdin) input += c;
  let payload = {}; try { payload = JSON.parse(input) ?? {}; } catch { /* not a hook payload */ }
  // THE FLOW IS A PLAN. What the hook was called for is gathered once. The word hookEventSteps answers the steps for a session's start or a
  // turn's end, and for anything else (a tool being used) the word hookEditSteps does; each step is one of the small functions below, and a
  // step that finds there is nothing more to look at answers 'done'.
  if (payload.hook_event_name === 'PreToolUse') { denyBeforeEdit(payload); return; }
  const event = payload.hook_event_name ?? null; const session = event === 'SessionStart' || event === 'Stop';
  const sroot = session ? findRoot(payload.cwd ?? process.cwd()) : null; const mode = session ? modeFor(sroot) : null; const file = payload.tool_input?.file_path;
  const steps = hookEventSteps({ event, mode, builds: buildsMode(mode), active: Boolean(payload.stop_hook_active) }) ?? hookEditSteps(hookOffSource(payload.tool_name ?? null, file ?? null), payload.tool_name ?? null, file || null);
  let standing = '', t = '', how = '', eroot = null, rel = ''; const said = [];   // what the steps hand on to each other
  const STEPS = {
  findRdv: () => {
    const root = sroot; standing = sessionBrief(modeFor(root), { verifier: Boolean(verifierFor(root)?.token), ...briefSettings(root) }); /* the brief follows the project's settings (rdv config) */ t = dictionaryText(root);
    // The skills say `rdv …`, and the agent's shell runs whatever `rdv` is first on PATH. On a machine with an older install
    // that is not this one, and it answers `rdv lock` with its usage text. Say exactly what to run instead: a session must
    // never be told to use a command that does not work here. (Found on the first real setup, on a machine with legacy.)
    how = '';
    if (standing || t) { try {
      const first = spawnSync('sh', ['-c', 'command -v rdv'], { encoding: 'utf8' }).stdout.trim(); const me = real(process.argv[1]);
      const knows = first && (real(first) === me || /rdv lock/.test(spawnSync(first, ['--help'], { encoding: 'utf8', timeout: 10000 }).stdout ?? ''));
      if (!knows) how = `${first ? `The \`rdv\` first on this machine's PATH (${first}) is an older version without these commands.` : 'There is no `rdv` on this machine\'s PATH.'} In this session, wherever a skill or this note says \`rdv …\`, run this instead:\n    node ${me} …`;
    } catch { /* cannot tell: say nothing rather than guess */ } }
  },
  shapeStart: () => { shapeStart(sroot); },
  sayStart: () => { const root = sroot;
    const told = sessionStartText(standing || '', standing ? languageNote(root) || '' : '', how, t || ''); if (told !== null) console.log(told);   // the word sessionStartText: the parts in order, empty ones left out
    // what a person has said no to here is said to every session, held functions or not
    try { const dl = denialLines(readDenials(root)); if (dl.length) console.log((told !== null ? '\n' : '') + dl.join('\n')); } catch (e) { console.log(String(e.message)); }
  },
  heldOutAlone: async () => { const root = sroot;   // said once; the agent has been told and the person decides, so never loop
      // …except the held-out check: what the agent did in answer to a notice is a new version of the file, and that version
      // has not been checked. It cannot loop: each word may be asked about only a few times between commits.
      if (buildsMode(mode)) { let no = null; try { no = await heldOutCheck(root); } catch { /* the verifier being away never blocks a turn */ } if (no) { console.error(no); process.exit(2); } }
  },
  locksChanged: () => { const root = sroot;   // an edit made through the shell never passes the edit hook: check before the turn ends
    if (listUnits(root).length) { const r = spawnSync(process.execPath, [...process.execArgv, process.argv[1], 'locks', '--root', root, '--quiet'], { encoding: 'utf8', timeout: 60000 });
      if (r.status === 1) said.push(r.stdout.trim() + '\n\nSomething held here changed during this turn and the change is not recorded. ' + WHAT_NOW + ' If you have already asked the person about it, you are done: do not ask again.'); }
  },
  shapeWorse: () => { const root = sroot;
    // the shape of what this turn wrote: named once, so the choice is made on purpose and the person hears about it
    if (buildsMode(mode)) { let worse = []; try { worse = shapeWorse(root); } catch { /* never block a turn on the measure itself */ }
      const misfit = worse.filter((f) => f.tag !== 'unheld'), unheld = worse.filter((f) => f.tag === 'unheld'); const line = (f) => `    ${f.file}:${f.line}  ${f.fn}   ${SHAPE_SAYS[f.tag](f)}`;
      const shape = shapeNotice(misfit.map(line), unheld.map(line)); if (shape !== null) said.push(shape); }   // what is said of them, and how many are listed, is the word shapeNotice
  },
  handPort: async () => { const root = sroot;
    if (buildsMode(mode)) { try { const hp = await handPortNotice(root); if (hp) said.push(hp); } catch { /* never block a turn on the search itself */ } }
  },
  heldOut: async () => { const root = sroot;
    // a word whose file changed since the last commit while its recorded answers did not is a change that claims to keep
    // behaviour. With a verifier set up, that claim is checked where the agent cannot see, once for each version of the file.
    if (!said.some((t) => t.startsWith('STOP')) && buildsMode(mode)) { try { const no = await heldOutCheck(root); if (no) said.push(no); } catch { /* the verifier being away never blocks a turn */ } }
  },
  sayStop: () => {
    // an edit made through the shell never passes the edit hook: what breaks a denial is said before the turn ends (once; the commands are left to rdv denials)
    if (event === 'Stop' && !payload.stop_hook_active) { try { const broke = checkDenials(sroot, readDenials(sroot), { commands: false }).filter((v) => !v.advise);
      if (broke.length) said.push(`DENIED  ${broke.length} place(s) in this project break a denial that stands:\n${broke.slice(0, 10).map((v) => `    ${v.where}: ${v.what}\n        (${v.id}) ${v.rule}   why: ${v.reason}`).join('\n')}\nFix the code. A denial is lifted only by the person: rdv deny --lift <id> --reason "<their words>"`); } catch { /* an unreadable record is said at session start */ } }
    if (said.length) { console.error(said.join('\n\n')); process.exit(2); }
  },
  handPortEdit: async () => {
  { const root = findRoot(payload.cwd ?? process.cwd()); const m = modeFor(root); if (buildsMode(m) && existsSync(unitsDir(root))) { let hp = null; try { hp = await handPortNotice(root); } catch { /* never block on the search */ } if (hp) { console.error(hp); process.exit(2); } } }
  },
  heldFile: () => {
  eroot = findRoot(dirname(real(file))); const root = eroot; if (!existsSync(unitsDir(root))) return 'done';
  rel = relative(root, real(file));
  const kind = hookFileKind(rel, join('.rederive', 'units'));   // the word hookFileKind: recorded answers, another file of rederive's own, or anything else
  if (kind === 'answers') { console.error('STOP  Recorded answers are never edited by hand. Use rdv relock, after the person agrees.'); process.exit(2); }
  if (kind === 'inside') return 'done';
  if (listUnits(root).some((u) => readLock(root, u).source === rel)) {
    const r = spawnSync(process.execPath, [...process.execArgv, process.argv[1], 'locks', '--file', file, '--root', root, '--quiet'], { encoding: 'utf8', timeout: 20000 });
    const says = hookLockSays(r.status, rel, (r.stdout ?? '').trim(), WHAT_NOW); if (says !== null) { console.error(says); process.exit(2); }
  }
  },
  dupes: () => { const root = eroot;
  // a second word for a job the dictionary already names: say so once per session and file, then get out of the way
  if (!/\.[mc]?[jt]sx?$/.test(rel) || !existsSync(file)) return;
  const defined = definedNames(readFileSync(file, 'utf8')); const keys = new Map([...defined].map((n) => [wordKey(n), n]));
  const dupes = dictionaryEntries(root).filter((e) => e.source !== rel && keys.has(wordKey(e.word)));
  if (!dupes.length) return;
  const seenPath = join(tmpdir(), `rdv-dupes-${sha(String(payload.session_id ?? 'none') + root).slice(0, 16)}.json`);
  let seen = []; try { seen = JSON.parse(readFileSync(seenPath, 'utf8')); } catch { /* first one this session */ }
  const fresh = dupes.filter((e) => !seen.includes(`${rel}:${e.word}`)); if (!fresh.length) return;
  try { writeFileSync(seenPath, JSON.stringify([...seen, ...fresh.map((e) => `${rel}:${e.word}`)])); } catch { /* best effort */ }
  console.error(dupeNotice(rel, fresh.map((e) => ({ defined: keys.get(wordKey(e.word)), sig: e.sig, source: e.source, label: e.label, about: e.about || null }))));
  process.exit(2);
  },
  };
  for (const step of steps) if (await STEPS[step]() === 'done') break;
}

// ---- move: a path is an address. Where a word's files stand is how the project is laid out, not what was declared working, so it can
// be changed without building or declaring anything again: rdv move rewrites the addresses and nothing else, and refuses, putting every
// file back, when anything but an address would differ for any held function (move.mjs; what decides is in words).
const MOVE_USAGE = 'usage: rdv move <name> <new path of its code> [--rules <new path of its rules file>] [--inputs <new path of its inputs file>] [--check]\n       rdv move --moves <moves.json> [--check]      [{ "name": "<word>", "to": "<path>", "rules": "<path>", "inputs": "<path>" }, …], all moved or none\n       Paths are written from the root of the project. --check does everything, says what it would say, and puts every file back.';
const MOVE_KIT = { listUnits, readLock, findUnit, unitDir, sameCodeAs, digestOfText: (text) => digestOfText(text), canonicalSha, sha, today, gitHead, lockJson: (lock) => lockJson(lock), wrote: () => { WRITES++; filesWritten(); } };
async function cmdMove() {
  const root = opt('--root') ? real(opt('--root')) : findRoot();
  // rdv move --facts: what every held function gives and where it stands, for the rdv that is moving to compare before with after
  if (flag('--facts')) { const facts = []; for (const u of listUnits(root)) { let g; try { g = await gradeUnit(root, u); } catch { g = { state: 'broke', lock: readLock(root, u) }; } facts.push({ unit: u, state: g.state, standing: labelOf(root, g.lock) }); } console.log(JSON.stringify(facts)); return; }
  const [name, to] = positional(); const file = opt('--moves'); let asked;
  if (file) { try { asked = JSON.parse(readFileSync(resolve(file), 'utf8')); } catch { die(`rdv move: ${file} cannot be read as a JSON list of moves.\n${MOVE_USAGE}`); } if (!Array.isArray(asked)) die(`rdv move: ${file} does not hold a list.\n${MOVE_USAGE}`); }
  else { if (!name || !to) die(MOVE_USAGE); asked = [{ name, to, ...(opt('--rules') ? { rules: opt('--rules') } : {}), ...(opt('--inputs') ? { inputs: opt('--inputs') } : {}) }]; }
  const done = moveWords(MOVE_KIT, root, asked, { check: flag('--check') });
  if (done.refused) { console.error(`Nothing was moved: every file is as it was.\n${done.refused.map((x) => `  ${x}`).join('\n')}`); process.exit(1); }
  if (!done.checked) writeDictionary(root);
  for (const m of done.moved) console.log(`  ${m.name}   ${m.from} -> ${m.to}`);
  console.log(`${done.checked ? 'Checked, and every file put back' : 'Moved'}: ${done.moved.length} word(s), and an import readdressed in ${done.readdressed.length} other file(s). Each of the ${done.held} held function(s) has the rules, the recorded answers, the code and the standing it had; only addresses differ.`);
}

async function cmdDictionary() {
  const root = opt('--root') ? real(opt('--root')) : findRoot(); const t = dictionaryText(root);
  if (!t) { console.log('The dictionary is empty: nothing is locked yet.'); return; }
  writeDictionary(root); console.log(t);
}

// one listing: the STOPs in full, then a line per lock. `--quiet` says nothing when all is well (the hook's use).
const runSteps = async (table, steps, c) => { for (const step of steps) await table[step](c); };
// rdv locks, as steps: the words locksStart and locksPlan say which of these run, and in what order
const LOCKS_STEPS = {
  refuseRequire: () => die(`--require takes one of: ${REQUIRE.join(', ')}`),
  grade: async (c) => { for (const u of c.units) c.results.push(await gradeUnit(c.root, u)); c.results = c.results.filter((r) => c.under === null || underHolds(r.lock.source, c.under)); c.stops = c.results.filter((r) => r.state !== 'ok');
    await runSteps(LOCKS_STEPS, locksPlan({ units: c.units.length, held: c.results.length, stops: c.stops.length, under: c.under, file: c.only || null, json: c.json, quiet: c.quiet }), c); },
  refuseUnder: (c) => die(`nothing is held under ${c.under}`),
  printJson: (c) => console.log(JSON.stringify(c.results.map(({ unit, state, total, missCount, misses, why }) => ({ unit, state, total, missCount, misses, why })), null, 1)),
  exitByStops: (c) => process.exit(c.stops.length ? 1 : 0),
  exitOk: () => process.exit(0),
  sayNothingLocked: () => console.log('Nothing is locked yet.'),
  printStops: (c) => { for (const r of c.stops) console.log(stopText(r) + '\n'); },
  printRows: (c) => { for (const r of c.results) console.log(locksRow(r.state, r.lock.export, r.total, r.lock.source, Number(r.missCount) || 0, String(r.why))); },
  printTally: (c) => console.log(locksTally(c.results.length - c.stops.length, c.results.length, c.quiet)),
};
async function cmdLocks() {
  const root = opt('--root') ? real(opt('--root')) : findRoot(); const only = opt('--file') ? relative(root, real(opt('--file'))) : null;
  const c = { root, only, units: listUnits(root).filter((u) => !only || readLock(root, u).source === only), under: opt('--under')?.replace(/^\.\//, '').replace(/\/$/, '') || null, json: Boolean(flag('--json')), quiet: Boolean(flag('--quiet')), results: [], stops: [] };
  await runSteps(LOCKS_STEPS, locksStart(opt('--require') ?? null, REQUIRE), c);
}

export const LOCK_COMMANDS = ['lock', 'relock', 'build', 'challenge', 'harden', 'accept', 'show', 'status', 'types', 'defs', 'port', 'audit', 'assemble', 'driver', 'questions', 'settle', 'glue', 'replay', 'sweep', 'config', 'attest', 'locks', 'lock-add', 'strength', 'receipt', 'dictionary', 'lock-hook', 'lock-break', 'challenge-run', 'move', 'adapt', 'reach', 'deny', 'denials'];
/** Can the lock commands run on this Node? (bare `rdv` falls back to plain help when they cannot) */
export const lockReady = () => typeof registerHooks === 'function' && typeof stripTypeScriptTypes === 'function';
export const LOCK_USAGE = [
  '  rdv',
  '                where this project stands: what is locked and whether it still matches (exit 1 on a STOP)',
  '  rdv lock <file> <function> --inputs <inputs.json> [--about "<one line>"]',
  '                hold a working function to what it does now: run it over the inputs, record the answers, measure how',
  '                well they would catch a wrong edit, and stop any later edit that changes them. Claims "still does',
  '                what it did", never "is right". No signature needed (--sig "<name(arg: type) -> type>" tightens it).',
  '                --from <lockedParent> takes the inputs from the real calls a locked function makes (Node 22.15+)',
  '  rdv lock <file> <function> --rules <rules.txt> --inputs <inputs.json>      (or, once held: rdv lock <name> --rules <rules.txt>)',
  '                a DRAFT: code written once to written rules, held to what it does. Harden it later with: rdv build <name>',
  '  rdv lock <name> --inputs <more.json>',
  '                more recorded answers for a function already locked; refuses if a recorded answer would change',
  '  rdv relock <name> [--accept --reason "<why>"]',
  '                show what would change; with --accept, record it (the reason stays on the receipt)',
  '  rdv harden <name> [--rules <rules.txt>] [--effort small|full]',
  '                the whole of a word\'s hardening in one command, run again each time the agents it names have finished: builders,',
  '                adversaries and readers are staged together, then the differ and the settler, then everything is graded. How many',
  '                agents a word gets is the project\'s setting (.rederive/config.json, "effort": a small word gets fewer).',
  '  rdv build <name> [--rules <rules.txt>] [--into <file>] [--n 3]     then, after the builders: rdv build <name> --grade',
  '                a new function from written rules: stage clean rooms for independent builders, grade what they wrote',
  '                against the held-back answers, install the winner unchanged. For a draft or a locked function, no',
  '                --into: its own answers are the test and it stays in place. Otherwise the answers come from a reference:',
  '                rdv lock <referenceFile> <function> --name <name> --inputs <inputs.json>',
  '  rdv challenge <name>     then, after the adversaries: rdv challenge <name> --grade',
  '                an adversarial pass on a built word: adversaries who see the rules but not the code write attack',
  '                inputs and questions; every build is run on the attacks. A word with no outside evidence is PENDING',
  '                (not verified) until it survives one',
  '  rdv defs',
  '                what this project\'s contracts stand on (defs/*.def.sir: shapes, pinned values, tables), where each came\n                from, the words that use it, and which are assumptions nobody has confirmed',
  '                A contract\'s SIG refers to one by name. A record is exact, and a changed type stops every word that uses it',
  '  rdv audit <name>              then --diff, then --grade',
  '                the round trip: readers who see only the code write down what it does, a differ compares that with the\n                contract, and every place they part becomes a point. Finds what the code does that no rule states',
  '  rdv port <name> --lang <language> [--n 2]    then, after the builders: rdv port <name> --lang <language> --grade',
  '                the same word in another language: writes its language file from the typed signature, stages independent',
  '                builders who see the contract and never the existing code, and grades what they build on the held-back',
  '                answers. Needs a typed SIG, and a driver for the language',
  '  rdv assemble --lang <language> --out <folder>   one package (a crate, a module folder) holding every graded word, unchanged,',
  '                and the named types once: what a project in that language uses. --check: has anything in it been edited',
  '  rdv driver [list]             the languages a word can be ported to on this machine',
  '  rdv driver add <folder | package>            install a language driver (one zero-dependency package) for every project',
  '  rdv questions <name>          then: rdv settle <name> --answers <answers.json>',
  '                the points builders and adversaries raised. They are the coding agent\'s to answer: each is settled by',
  '                naming the line of the contract that answers it, or by a new rule marked EARNED. Only a real product',
  '                decision is put to the person. A word is not a candidate while a point is open',
  '  rdv accept <name> --by <who> [--note "…"]      (--reopen --by <who> --reason "…" unlocks)',
  '                a person declares a candidate or verified word working as expected; that locks its rules',
  '  rdv lock <name> --anchors <file> --cite "<where from>"',
  '                real answers from outside ([{"args": […], "expected": …}]): the code must give them, and they are the',
  '                strongest evidence a word can have. --source/--cite name where any other inputs came from',
  '  rdv status [--require candidate|accepted|verified] [--under <path>]',
  '                every held function and where it stands; with --require, exit 1 unless all of them (under the path)',
  '                have reached that standing. A locked function, with no written rules, never does',
  '  rdv --rescan   (any command; also RDV_RESCAN=1, and always where CI is set)',
  '                work everything out from the files as they are, using nothing kept from an earlier run. In development rdv keeps\n                what it worked out (a contract is valid, a word still gives its answers) in .rederive/cache/ and uses it while the\n                files it came from have the same size and were written at the same moment. Run a rescan nightly and before a release.',
  '  rdv replay [base commit] [name…] [--head <commit>] [--seed <secret>] [--n 200] [--round 1] [--coarse] [--local]',
  '                a differential audit: what each word did at <base> against what it does now, on hidden cases drawn from',
  '                a seed (RDV_REPLAY_SEED, or a one-time one). --coarse shows counts only, for an agent; exit 1 on a change.',
  '                With no base it is the last commit. If a verifier was set up (rdv setup --verifier), or with --remote <url>,',
  '                the cases are held there and the answer is yes or no per word; --local or a seed keeps it on this machine',
  '  rdv glue --shape [--max 6] [--top 12 | --all]',
  '                each function outside the dictionary against three shapes: it decides (a small leaf), it composes (calls',
  '                words, decides at most once), or it touches the outside (and decides at most once). Exit 1 if any fit none',
  '  rdv glue [--top 25 | --all]',
  '                the logic that is in no word: every function outside the dictionary, by how much it decides and calculates',
  ...CONFIG_USAGE,
  '  rdv move <name> <new path> [--rules <new path>] [--inputs <new path>] [--check]   |   rdv move --moves <moves.json>',
  '                change where a word\'s files stand and nothing else: the paths in its record and its contract, and the imports that\n                lead to it. Its rules, answers, build and standing stay; refused, with every file put back, if anything else would change',
  '  rdv lock <file> <function> --inputs <file> --outside <./module | package | fetch>[,...]',
  '                a function that talks to a database or an API: what is named is stood in for (the real module is never loaded).\n                Each input is { "args": [...], "outside": { "<what is called>": [<reply>, ...] } }; each answer holds what it returned and\n                the calls it made. A reply is a value, { "status": 200, "json": {...} }, or { "throws": { "code": "..." } }',
  '      --schema <schema.sql> [--tables a,b] [--sql-reply rows|pg]',
  '                the SQL it sends is run on a real PostgreSQL (RDV_PG=<url of a scratch one>; every run is rolled back) over states of\n                the database enumerated from the schema. Inputs are then just the arguments: nobody writes a row',
  '      --api <openapi.yaml|json> --operation <id | "GET /path"> [--real <responses.json>]',
  '                the replies fetch is given are enumerated from the document (every status, each optional key missing, each nullable\n                null); a real response that does not fit the document refuses the lock; a new version of the document stops it',
  '  rdv reach [file | name] [--all] [--strict] [--json]',
  '                what touches the outside (credentials, the network, other programs, routes, a database, files), read from the text,\n                and whether it is held: the functions nobody holds that touch the outside come first. --strict exits 1 if there are any',
  '  rdv deny "<what must not happen>" --reason "<the person\'s words>" [--forbid <pattern> [--in <paths>] | --protect <paths> | --require-test <file[::name]> | --command "<cmd>"]',
  '                a "no" that outlives the session: kept in the project, shown to every session, and an edit that breaks it is refused\n                before it lands.   rdv deny --lift <id> --reason "<the person\'s words>"   lifts one, and only a person does',
  '  rdv denials',
  '                every denial, checked against the project as it is (exit 1 when one that stands is broken)',
  '  rdv adapt <name> --to react [--out <file>] [--force]',
  '                the glue around a locked function, written out: a React hook in a plain file beside it (a remembered value,\n                state with one action for a function that changes its input, or data/error/loading for an async one). Not locked',
  '  rdv show [name]',
  '                every word the project has, or one function\'s receipt in plain words',
  '                (older spellings still work: locks, lock-add, strength, receipt, dictionary)',
];
/** Run one lock command. `process.argv` is read as rdv gives it: [node, rdv, <cmd>, ...]. */
export async function runLock(cmd) {
  argv = process.argv.slice(2); start();
  const table = { config: () => { const at = argv.indexOf('--root'); const root = opt('--root') ? real(opt('--root')) : findRoot(); process.exit(cmdConfig(argv.slice(1).filter((_, i) => at < 0 || (i + 1 !== at && i !== at)), root)); },
    attest: cmdAttestWord, sweep: cmdSweep, build: cmdBuild, challenge: cmdChallenge, harden: cmdHarden, accept: cmdAccept, lock: cmdLock, locks: cmdLocks, relock: cmdRelock, show: cmdShow, adapt: cmdAdapt, reach: cmdReach, deny: cmdDeny, denials: cmdDenials, status: cmdStatus, types: cmdDefs, defs: cmdDefs, port: cmdPort, audit: cmdAudit, assemble: cmdAssemble, driver: cmdDriver, questions: cmdQuestions, settle: cmdSettle, glue: cmdGlue, replay: cmdReplay, strength: cmdStrength, receipt: cmdReceipt, dictionary: cmdDictionary, move: cmdMove, 'lock-hook': cmdHook,
    'lock-add': async () => { const root = opt('--root') ? real(opt('--root')) : findRoot(); const [named] = positional(); const unit = findUnit(root, named); if (!unit || !opt('--inputs')) die('usage: rdv lock <name> --inputs <more.json>'); await addInputs(root, unit, opt('--inputs')); },
    'challenge-run': async () => { const [u, i] = positional(); await runAttacks(opt('--root') ? real(opt('--root')) : findRoot(), u, Number(i)); },
    'lock-break': async () => { const [u, i] = positional(); await runOneBreak(opt('--root') ? real(opt('--root')) : findRoot(), u, Number(i)); } };
  // a word whose outside is stood in for is locked and held; a build of it from written rules would have to call the same outside, and a builder writes one file with no imports
  if (['build', 'port', 'harden', 'challenge'].includes(cmd)) { let unit = null, root = null; try { root = opt('--root') ? real(opt('--root')) : findRoot(); unit = findUnit(root, positional()[0]); } catch { /* not a word: the command says so itself */ }
    if (unit && observedOf(root, unit).outside.length) die(`${readLock(root, unit).export} calls the outside (${observedOf(root, unit).outside.join(', ')}). It is locked and held with the outside stood in for; building or porting it from written rules is not there yet. What it decides can be split into a function of its own and built.`, 1); }
  await table[cmd]();
  // The person's file was loaded into this process. If it started a timer or a server, Node would wait on it for ever after the
  // receipt was printed (a lock of a function beside an http server never returned). What was asked for is done: say it and end.
  if (ENDS.has(cmd)) await new Promise(() => process.stdout.write('', () => process.stderr.write('', () => process.exit(process.exitCode ?? 0))));
}
const ENDS = new Set(['lock', 'lock-add', 'relock', 'show', 'receipt', 'status', 'locks', 'lock-hook', 'adapt', 'reach', 'deny', 'denials']);
