#!/usr/bin/env node
/**
 * 安装 Git pre-commit 钩子：提交前只检查本次变更，几秒内拦截明显问题。
 *
 * 用法:
 *   node install-hooks.mjs              # 安装 pre-commit（doctor --changed）
 *   node install-hooks.mjs --full       # 钩子跑完整 doctor
 *   node install-hooks.mjs --dry-run    # 只显示将写入的内容
 *   node install-hooks.mjs --uninstall  # 卸载（只删除本工具生成的钩子）
 *   node install-hooks.mjs --force      # 覆盖已存在的其他 pre-commit
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  targetDir, report, hasFlag, findGitRoot, run, c } from './_lib.mjs';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const cwd = targetDir();
const r = report('🪝 Git pre-commit 钩子');

const root = findGitRoot(cwd);
if (!root) {
  r.fail('当前目录不在 Git 仓库内');
  r.done();
  process.exit(1);
}

const hooksDirResult = run('git', ['rev-parse', '--git-path', 'hooks'], { cwd: root });
if (!hooksDirResult.ok) {
  r.fail(`无法定位 hooks 目录: ${hooksDirResult.stderr.split('\n')[0]}`);
  r.done();
  process.exit(1);
}
const hooksDir = path.resolve(root, hooksDirResult.stdout.trim());
const hookFile = path.join(hooksDir, 'pre-commit');
const MARKER = '# fullstack-dev-assistant pre-commit';

r.info(`仓库: ${root}`);
r.info(`钩子: ${hookFile}`);
// 2026-12-22 修（ClawHub 复审）：core.hooksPath 指向仓库外（全局/共享钩子目录）时，
// 安装会改写本机所有仓库共用的钩子——直接拒绝，除非显式加 --allow-external-hooks。
// 用 path.relative 判定包含关系（字符串前缀会把 /repo 与 /repo-other 混为一谈）。
const relHooks = path.relative(root, hooksDir);
const hooksOutside = relHooks.startsWith('..') || path.isAbsolute(relHooks);
if (hooksOutside) {
  if (!hasFlag('allow-external-hooks')) {
    r.fail(`hooks 目录在仓库外（${hooksDir}）：core.hooksPath 指向全局/共享钩子目录，安装会影响本机所有仓库。` +
      '确需安装请加 --allow-external-hooks，或先修正 core.hooksPath 指向仓库内。');
    r.done();
    process.exit(1);
  }
  r.warn('core.hooksPath 指向仓库外（全局钩子目录），安装会影响本机所有仓库（已显式授权）');
}

const shQuote = (text) => `'${String(text).replace(/'/g, `'\\''`)}'`;
const doctorPath = path.join(scriptDir, 'doctor.mjs').split(path.sep).join('/');
const args = hasFlag('full') ? '' : ' --changed';
const content = `#!/bin/sh
${MARKER}
# 由 fullstack-dev-assistant 生成；删除本文件或重命名即可停用
exec node ${shQuote(doctorPath)}${args} --no-color
`;

if (hasFlag('uninstall')) {
  if (!fs.existsSync(hookFile)) {
    r.info('没有已安装的 pre-commit 钩子');
  } else {
    const current = fs.readFileSync(hookFile, 'utf8');
    if (!current.includes(MARKER)) {
      r.warn('现有 pre-commit 不是本工具生成的，未删除');
    } else if (hasFlag('dry-run')) {
      r.info(`将删除 ${hookFile}`);
    } else {
      fs.rmSync(hookFile);
      r.ok(`已删除 ${hookFile}`);
    }
  }
  r.done({ failExit: false });
  process.exit(0);
}

if (hasFlag('dry-run')) {
  r.note('将写入:');
  content.split('\n').forEach((line) => r.note(`  ${line}`));
  r.done({ failExit: false });
  process.exit(0);
}

if (fs.existsSync(hookFile)) {
  const current = fs.readFileSync(hookFile, 'utf8');
  if (current.includes(MARKER)) {
    r.info('更新已有钩子（本工具生成的）');
  } else if (hasFlag('force')) {
    // --force 覆盖前先把原钩子备份，避免把别人的钩子静默丢掉
    const backup = hookFile + '.bak-' + new Date().toISOString().replace(/[:.]/g, '-');
    fs.copyFileSync(hookFile, backup);
    r.info(`按 --force 覆盖现有钩子（原钩子已备份到 ${backup}）`);
  } else {
    r.fail('已存在其他 pre-commit 钩子；确认可覆盖后加 --force（原钩子会先备份）');
    r.done();
    process.exit(1);
  }
}

fs.mkdirSync(hooksDir, { recursive: true });
fs.writeFileSync(hookFile, content, 'utf8');
try {
  fs.chmodSync(hookFile, 0o755);
} catch {
  /* Windows 上可能不支持，Git 仍可执行 */
}

r.ok(`已安装 pre-commit（${hasFlag('full') ? '完整 doctor' : '只检查变更文件'}）`);
r.done({
  failExit: false,
  extra: [
    '',
    '验证方式:',
    `  sh "${hookFile.split(path.sep).join('/')}"`,
    '  # 或直接 git commit 一次，观察钩子输出',
    '',
    c.gray('提示：钩子只做快速检查；完整构建/测试仍建议在 CI 跑。'),
  ],
});
