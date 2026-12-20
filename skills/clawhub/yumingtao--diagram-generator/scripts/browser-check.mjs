// Run only on trusted local diagrams. No server or network required.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
const [file, dir] = process.argv.slice(2);
if (!file) throw Error('Usage: browser-check.mjs file.html [screenshots-directory]');
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.DG_PLAYWRIGHT || 'playwright-core');
const browser = await chromium.launch(
  process.env.DG_CHROME ? { executablePath: process.env.DG_CHROME } : { channel: 'chrome' },
);
try {
  if (dir) mkdirSync(dir, { recursive: true });
  for (const width of [1440, 1280, 1920, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : width === 1920 ? 1080 : 900 },
      offline: true,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(pathToFileURL(resolve(file)).href);
    const report = await page.evaluate(async () => {
      await document.fonts.ready;
      const svg = document.querySelector('#system-map'),
        errors = [];
      let min = Infinity,
        title = Infinity;
      const boxes = [],
        labels = [];
      function overlap(a, b) {
        return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      }
      function inside(a, b) {
        return (
          a.left >= b.left - 1 &&
          a.right <= b.right + 1 &&
          a.top >= b.top - 1 &&
          a.bottom <= b.bottom + 1
        );
      }
      for (const n of svg.querySelectorAll('[data-node-id]')) {
        const r = n.querySelector('rect')?.getBoundingClientRect();
        if (!r) continue;
        if (boxes.some((b) => overlap(b, r))) errors.push('Node overlap ' + n.dataset.nodeId);
        boxes.push(r);
        for (const t of n.querySelectorAll('text'))
          if (!inside(t.getBoundingClientRect(), r)) errors.push('Overflow ' + t.textContent);
      }
      for (const t of svg.querySelectorAll('text')) {
        if (!t.textContent.trim()) continue;
        const size = parseFloat(getComputedStyle(t).fontSize) * t.getScreenCTM().a;
        const heading = t.closest('[data-node-id]')?.querySelector('text') === t;
        if (heading) title = Math.min(title, size);
        min = Math.min(min, size);
        if (size < (heading ? 13 : 11) - 0.01) errors.push('Small ' + t.textContent);
        const r = t.getBoundingClientRect();
        if (!inside(r, svg.getBoundingClientRect())) errors.push('Clipped ' + t.textContent);
        if (labels.some((b) => overlap(b, r))) errors.push('Text overlap ' + t.textContent);
        if (!t.closest('[data-node-id]') && boxes.some((b) => overlap(b, r)))
          errors.push('Text over node ' + t.textContent);
        labels.push(r);
      }
      for (const g of svg.querySelectorAll('[data-link]')) {
        const t = g.querySelector('text');
        if (!t) continue;
        const path = g.querySelector('path'),
          box = t.getBBox();
        let distance = Infinity;
        for (let i = 0; i <= path.getTotalLength(); i += 2) {
          const p = path.getPointAtLength(i);
          distance = Math.min(
            distance,
            Math.hypot(p.x - box.x - box.width / 2, p.y - box.y - box.height / 2),
          );
        }
        if (distance > 16) errors.push('Detached ' + t.textContent);
      }
      if (!Number.isFinite(title) || !Number.isFinite(min)) errors.push('Missing visible node text');
      if (document.documentElement.scrollWidth > innerWidth) errors.push('Page overflows');
      return { min: +min.toFixed(1), title: +title.toFixed(1), errors };
    });
    errors.push(...report.errors);
    if (dir) await page.screenshot({ path: resolve(dir, width + '.png') });
    if (await page.locator('#flows').count()) {
      for (const b of await page.locator('[data-flow]').all()) {
        await b.click();
        const active = await b.getAttribute('data-flow');
        // A viewer that leaves all paths active must fail this check too.
        const correct = await page.evaluate(async (id) => {
          const transitions = document.getAnimations().filter((a) => a.transitionProperty === 'opacity');
          await Promise.allSettled(transitions.map((a) => a.finished));
          const ir = JSON.parse(document.querySelector('#diagram-ir').textContent);
          const path = ir.flows?.find((f) => f.id === id)?.path;
          if (id && !path) return false;
          const links = [...document.querySelectorAll('[data-link]')];
          return (
            links.length === ir.edges.length &&
            ir.edges.every((edge) => {
              const expected = !path || path.some((n, i) => n === edge.from && path[i + 1] === edge.to);
              const el = links.find((link) => link.dataset.link === edge.id);
              return el && (Number(getComputedStyle(el).opacity) === 1) === expected;
            })
          );
        }, active);
        if (active && width === 390 && (await page.locator('#reader').count())) {
          const readable = await page.evaluate((id) => {
            const ir = JSON.parse(document.querySelector('#diagram-ir').textContent);
            const list = document.querySelector('#steps');
            const path = ir.flows.find((f) => f.id === id).path;
            return (
              !list.hidden &&
              list.scrollWidth <= list.clientWidth + 1 &&
              list.children.length === path.length &&
              path.every(
                (key, i) =>
                  list.children[i].querySelector('strong').textContent ===
                  ir.nodes.find((n) => n.id === key).label,
              )
            );
          }, active);
          if (!readable) errors.push('Invalid step reader for ' + active);
        }
        if (!correct) errors.push('Incorrect highlighted links for ' + active);
        if ((await b.getAttribute('aria-pressed')) !== 'true') errors.push('Inactive view');
      }
      await page.locator('[data-flow=""]').click();
      await page.click('#notes');
      if (!(await page.locator('aside').isVisible())) errors.push('Notes failed');
      await page.click('#close');
      await page.click('#fit');
      if (
        !(await page.evaluate(() => {
          const v = document.querySelector('#viewport');
          return v.scrollWidth <= v.clientWidth + 1 && v.scrollHeight <= v.clientHeight + 1;
        }))
      )
        errors.push('Map does not fit the viewport');
      await page.locator('[data-flow=""]').click();
      if (width === 1440) {
        const first = page.locator('[data-node-id]').first();
        if (await page.locator('#motion').count()) {
          await first.hover();
          if (
            (await page.locator('#reader').count()) &&
            (await page.evaluate(() =>
              [...document.querySelectorAll('[data-edge-id]')].some((el) => el.style.stroke),
            ))
          )
            errors.push('Hover changed role color');
          if (!(await first.evaluate((el) => el.hasAttribute('data-emphasis'))))
            errors.push('No hover preview');
          await page.mouse.move(1, 1);
          if (await first.evaluate((el) => el.hasAttribute('data-emphasis')))
            errors.push('Preview not cleared');
          await first.click();
          await page.mouse.move(1, 1);
          if ((await first.getAttribute('aria-pressed')) !== 'true') errors.push('Pin lost');
          if (await page.evaluate(() => /class="signal"|data-emphasis/.test(serializeSVG())))
            errors.push('Transient highlights in export');
          await page.keyboard.press('Escape');
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await page.waitForFunction(
            () => document.getElementById('motion').getAttribute('aria-pressed') === 'false',
            null,
            { timeout: 2000 },
          );
          await first.hover();
          if (await page.locator('.signal').count()) errors.push('Reduced motion ignored');
        }
        await first.click();
        if (!(await page.locator('#status').innerText())) errors.push('Empty node detail');
        const before = await page.locator('#system-map').boundingBox();
        await page.click('#plus');
        if ((await page.locator('#system-map').boundingBox()).width <= before.width)
          errors.push('Zoom failed');
        await page.click('#fit');
        if (
          !(await page.evaluate(async () => {
            const svg = serializeSVG();
            if (new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror'))
              return false;
            const canvas = await renderCanvas();
            if (document.querySelector('#export-frame')) {
              const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
              const box = doc.documentElement.viewBox.baseVal;
              if (
                !doc.querySelector('#export-legend') ||
                doc.querySelector('text')?.textContent !== document.title ||
                canvas.width !== box.width * 2 ||
                canvas.height !== box.height * 2
              )
                return false;
            }
            return canvas.width > 0 && canvas.toDataURL().startsWith('data:image/png');
          }))
        )
          errors.push('SVG or PNG export failed');
      }
    }
    console.log(width, report.title, report.min, errors.slice(0, 6));
    if (errors.length) process.exitCode = 1;
    await page.close();
  }
} finally {
  await browser.close();
}
