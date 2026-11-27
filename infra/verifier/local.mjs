// The verifier on this machine, for trying it out and for the tests. NOT a hiding place: anything on this machine can read
// the seed. usage: RDV_REPLAY_SEED=… RDV_VERIFIER_TOKEN=… node infra/verifier/local.mjs [port]
import { createServer } from 'node:http';
import { handle } from '../../cli/remote/verifier.mjs';
import { runCode } from '../../cli/remote/runner.mjs';
const server = createServer(async (req, res) => {
  let body = ''; for await (const c of req) body += c;
  const out = await handle({ method: req.method, authorization: req.headers.authorization, body }, { seed: process.env.RDV_REPLAY_SEED, token: process.env.RDV_VERIFIER_TOKEN, run: runCode, n: Number(process.env.RDV_CASES) || 200 });
  res.writeHead(out.status, { 'content-type': 'application/json' }); res.end(JSON.stringify(out.body));
});
server.listen(Number(process.argv[2]) || 0, '127.0.0.1', () => console.log(`listening http://127.0.0.1:${server.address().port}`));
