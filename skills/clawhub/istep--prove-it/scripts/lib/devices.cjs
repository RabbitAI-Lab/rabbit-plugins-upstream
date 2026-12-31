'use strict';

// Device profiles. proof.py KNOWN_PROFILES must match this table (a test checks it).
// Playwright built-in descriptors where they exist; fallback viewports otherwise.
const DEVICE_DEFS = {
  'iphone-15': { label: 'iPhone 15', kind: 'phone', pw: 'iPhone 15', fb: { viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } },
  'iphone-15-pro-max': { label: 'iPhone 15 Pro Max', kind: 'phone', pw: 'iPhone 15 Pro Max', fb: { viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } },
  'ipad-portrait': { label: 'iPad portrait', kind: 'tablet', pw: 'iPad Pro 11', fb: { viewport: { width: 834, height: 1194 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
  'ipad-landscape': { label: 'iPad landscape', kind: 'tablet', pw: 'iPad Pro 11 landscape', fb: { viewport: { width: 1194, height: 834 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
  'pixel-7': { label: 'Pixel 7', kind: 'phone', pw: 'Pixel 7', fb: { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true } },
  desktop: { label: 'Desktop 1440', kind: 'desktop', pw: null, fb: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false } },
};
const DEVICE_IDS = Object.keys(DEVICE_DEFS);

function contextOptions(pw, def) {
  const base = def.pw && pw.devices && pw.devices[def.pw] ? { ...pw.devices[def.pw] } : { ...def.fb };
  delete base.defaultBrowserType; // we always run chromium
  return base;
}

module.exports = { DEVICE_DEFS, DEVICE_IDS, contextOptions };
