import {execFileSync} from 'node:child_process';
import {existsSync, mkdtempSync, mkdirSync, renameSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const commit = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim();
const output = join(root, '.cloudflare-build');
const temp = mkdtempSync(join(root, '.cloudflare-stage-'));
const stage = join(temp, 'site');

try {
  mkdirSync(stage);
  execFileSync('/bin/bash', ['-o', 'pipefail', '-c',
    'git archive "$1" | tar -xf - -C "$2"', 'stage', commit, stage], {cwd: root});
  const former = join(temp, 'previous');
  if (existsSync(output)) renameSync(output, former);
  try { renameSync(stage, output); }
  catch (error) {
    if (existsSync(former)) renameSync(former, output);
    throw error;
  }
  console.log(JSON.stringify({portfolio: commit}));
} finally {
  rmSync(temp, {recursive: true, force: true});
}
