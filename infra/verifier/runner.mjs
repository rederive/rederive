// Lambda: the runner. No secrets, a role that can do nothing, and (in template.yaml) a network with no route out.
import { runCode } from '../../cli/remote/runner.mjs';
export const handler = (job) => runCode(job, { timeoutMs: 20000 });
