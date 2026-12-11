#!/usr/bin/env node
'use strict';

const { spawnSync } = require('node:child_process');
const { checkOutput, writeJSON } = require('./managed-output.cjs');

function runOutput() {
  const forwarded = [];
  let output;
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith('--output=')) output = arg.slice('--output='.length);
    else forwarded.push(arg);
  }
  if (output === undefined) return false;
  checkOutput(output, 'primitive');
  // Run the same CLI in stdout mode. No --output reaches its direct fs writer.
  const child = spawnSync(process.execPath, [__filename, ...forwarded], {
    encoding: 'utf8', shell: false, windowsHide: true,
    maxBuffer: 16 * 1024 * 1024, timeout: 30000,
  });
  if (child.error) throw child.error;
  if (child.stderr) process.stderr.write(child.stderr);
  if (child.status !== 0) {
    process.exitCode = child.status || 1;
    return true;
  }
  const value = JSON.parse(child.stdout);
  writeJSON(output, value, 'primitive');
  return true;
}

try {
  if (!runOutput()) {
    void import('@aceworld/liuyao-algorithm/dist/cli.js').catch(error => {
      process.stderr.write(`六爻排盘失败：${error instanceof Error ? error.message : String(error)}\n`);
      process.exitCode = 1;
    });
  }
} catch (error) {
  process.stderr.write(`六爻排盘失败：${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
