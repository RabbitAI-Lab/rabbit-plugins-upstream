/* Shared output boundary. Personal artifacts require an active private session. */
'use strict';

const path = require('node:path');
const { spawnSync } = require('node:child_process');

function runManaged(action, output, kind, input) {
  if (typeof output !== 'string' || !output.trim()) {
    throw new Error('managed_runtime.py: output path is required');
  }
  if (!['auxiliary', 'primitive'].includes(kind)) {
    throw new Error('managed_runtime.py: unsupported output kind');
  }
  // PYTHON is one executable, including an unquoted path containing spaces.
  // Never split it into arguments, interpret it as a shell, or silently fall back.
  const python = process.env.PYTHON === undefined ? 'python' : process.env.PYTHON;
  if (!python || python !== python.trim() || /[\0\r\n]/.test(python)
      || /^["']|["']$/.test(python)) {
    throw new Error('managed_runtime.py: PYTHON must name one unquoted executable');
  }
  const result = spawnSync(python, [
    path.join(__dirname, 'managed_runtime.py'), action,
    '--output', path.resolve(output), '--kind', kind,
  ], {
    input, encoding: 'utf8', shell: false, windowsHide: true,
    maxBuffer: 16 * 1024 * 1024, timeout: 30000,
    env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONDONTWRITEBYTECODE: '1' },
  });
  if (result.error) {
    throw new Error(`managed_runtime.py: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`managed_runtime.py: ${(result.stderr || result.stdout || 'output refused').trim()}`);
  }
  try {
    return JSON.parse(result.stdout);
  } catch {
    throw new Error('managed_runtime.py: invalid runtime response');
  }
}

function checkOutput(output, kind) {
  return runManaged('check', output, kind);
}

function writeJSON(output, value, kind) {
  const json = JSON.stringify(value);
  if (json === undefined) throw new Error('managed_runtime.py: JSON value is required');
  return runManaged('write', output, kind, json);
}

module.exports = { checkOutput, writeJSON };
