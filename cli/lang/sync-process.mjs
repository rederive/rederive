// A LONG-LIVED PROGRAM, CALLED LIKE A FUNCTION. rdv records a word by calling it, thousands of times, and everything that does so
// expects a plain function that answers when called. A word in another language lives in another process. Starting that process for
// every call costs from a few milliseconds (Go) to half a second (Dart), which turns one lock into minutes. So the program is
// started once and kept: a worker thread owns it and talks to it line by line, and the caller waits on a shared flag for the answer.
// To the caller it is a function: one line in, one line out, in order.
import { Worker } from 'node:worker_threads';

const WORKER = `
(async () => {   // dynamic imports: this text is run as a module from a module and as a script from the built bundle
const { parentPort, workerData } = await import('node:worker_threads');
const { spawn } = await import('node:child_process');
const flag = new Int32Array(workerData.flag); const bytes = new Uint8Array(workerData.bytes);
let child = null, pending = '', waiting = false, errText = '';
const answer = (text) => { const b = Buffer.from(text, 'utf8'); const n = Math.min(b.length, bytes.length); bytes.set(b.subarray(0, n)); Atomics.store(flag, 1, b.length > bytes.length ? -1 : n); Atomics.store(flag, 0, 1); Atomics.notify(flag, 0); waiting = false; };
const start = () => { errText = ''; pending = '';
  const me = spawn(workerData.cmd, workerData.args, { cwd: workerData.cwd, env: workerData.env, stdio: ['pipe', 'pipe', 'pipe'] }); child = me;
  const gone = (why) => { if (child !== me) return; child = null; if (waiting) answer(JSON.stringify({ __stopped: why + (errText.trim() ? ': ' + errText.trim().split('\\n').slice(-3).join(' | ') : '') })); };
  me.stdin.on('error', () => {});   // a program that has stopped is found out by its exit, not by the write that came too late
  me.stdout.on('data', (d) => { if (child !== me) return; pending += d.toString('utf8'); const i = pending.indexOf('\\n'); if (i >= 0 && waiting) { const line = pending.slice(0, i); pending = pending.slice(i + 1); answer(line); } });
  me.stderr.on('data', (d) => { errText = (errText + d.toString('utf8')).slice(-2000); });
  me.on('error', (e) => gone('it could not be started: ' + e.message));
  me.on('exit', (code, signal) => gone(signal ? 'the process was killed (' + signal + ')' : 'the process stopped (exit ' + code + ')')); };
parentPort.on('message', (m) => {
  if (m.kill) { if (child) child.kill('SIGKILL'); child = null; return; }
  if (m.close) { if (child) { try { child.stdin.end(); } catch {} } process.exit(0); }
  waiting = true; if (!child) start();
  const i = pending.indexOf('\\n'); if (i >= 0) { const line = pending.slice(0, i); pending = pending.slice(i + 1); answer(line); return; }
  try { child.stdin.write(m.line + '\\n'); } catch (e) { answer(JSON.stringify({ __stopped: 'it could not be written to: ' + e.message })); }
});
})();
`;

/** Start a program that answers one line for each line it is given. → { call(line) → line, close() }.
 *  A program that stops answers that call with {"__stopped": why} and is started again for the next one. */
export function syncProcess({ cmd, args = [], cwd, env = process.env, timeout = 120000, maxBytes = 64 << 20 }) {
  const flag = new SharedArrayBuffer(8); const bytes = new SharedArrayBuffer(maxBytes); const f = new Int32Array(flag); const b = new Uint8Array(bytes);
  const worker = new Worker(WORKER, { eval: true, workerData: { cmd, args, cwd, env: { ...env }, flag, bytes } }); worker.unref();
  return {
    call(line) {
      Atomics.store(f, 0, 0); worker.postMessage({ line });
      if (Atomics.wait(f, 0, 0, timeout) === 'timed-out') { worker.postMessage({ kill: true }); return JSON.stringify({ __stopped: `it did not answer within ${Math.round(timeout / 1000)} seconds` }); }
      const n = Atomics.load(f, 1); if (n < 0) return JSON.stringify({ __stopped: `its answer is larger than ${maxBytes >> 20} MB` });
      return Buffer.from(b.subarray(0, n)).toString('utf8');
    },
    close() { try { worker.postMessage({ close: true }); } catch { /* already gone */ } },
  };
}
