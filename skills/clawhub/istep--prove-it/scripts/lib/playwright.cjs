'use strict';

// Finds Playwright. Part of device_check.cjs (see ../device_check.cjs).
const INSTALL_HELP =
  'Playwright is not installed.\n' +
  '  Install it:   npm i -D playwright@1.62.1 && npx playwright@1.62.1 install chromium\n' +
  '  Or point at an existing copy: PLAYWRIGHT_PATH=/path/to/node_modules/playwright node device_check.cjs <url>';

function loadPlaywright() {
  const tried = [];
  const cands = [process.env.PLAYWRIGHT_PATH, 'playwright', 'playwright-core'].filter(Boolean);
  for (const c of cands) {
    try { return require(c); } catch (e) { tried.push(c); }
  }
  // Last try: resolve from the current project, not from this script's folder.
  try { return require(require.resolve('playwright', { paths: [process.cwd()] })); } catch (e) { /* fall through */ }
  const err = new Error(INSTALL_HELP + `\n  (tried: ${tried.join(', ')})`);
  err.code = 'NO_PLAYWRIGHT';
  throw err;
}

module.exports = { loadPlaywright, INSTALL_HELP };
