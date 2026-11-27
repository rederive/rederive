// Lambda: the judge. Holds the seed and the caller's token; has a function URL. Runs nothing itself when RUNNER_FUNCTION is
// set: each version of each word is run by the runner function, which has no secrets, no permissions and no way out.
import { handle } from '../../cli/remote/verifier.mjs';
import { runCode } from '../../cli/remote/runner.mjs';

let lambda = null;
async function runRemote(job) {
  const { LambdaClient, InvokeCommand } = await import('@aws-sdk/client-lambda');   // provided by the Lambda runtime
  lambda ??= new LambdaClient({});
  try { const r = await lambda.send(new InvokeCommand({ FunctionName: process.env.RUNNER_FUNCTION, Payload: Buffer.from(JSON.stringify(job)) })); if (r.FunctionError) return { error: 'the runner failed' }; return JSON.parse(Buffer.from(r.Payload).toString('utf8')); }
  catch { return { error: 'the runner could not be reached' }; }
}
export async function handler(event) {
  const out = await handle({ method: event.requestContext?.http?.method ?? 'POST', authorization: event.headers?.authorization, body: event.isBase64Encoded ? Buffer.from(event.body ?? '', 'base64').toString('utf8') : event.body },
    { seed: process.env.RDV_REPLAY_SEED, token: process.env.RDV_VERIFIER_TOKEN, run: process.env.RUNNER_FUNCTION ? runRemote : runCode, n: Number(process.env.RDV_CASES) || 200 });
  return { statusCode: out.status, headers: { 'content-type': 'application/json' }, body: JSON.stringify(out.body) };
}
