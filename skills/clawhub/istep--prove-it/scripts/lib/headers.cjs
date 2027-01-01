'use strict';

// Request headers: secret-name refusal, --header-env, origin-only sending. Part of device_check.cjs.

// Header names that normally carry a credential (case-insensitive). --header and PROVEIT_HEADERS refuse them:
// the value would sit in a command line or in the agent's context. --header-env is the way in.
const SECRET_HEADER_EXACT = ['authorization', 'proxy-authorization', 'cookie', 'x-api-key'];
const SECRET_HEADER_WORDS = ['token', 'secret', 'key', 'auth'];
function isSecretHeader(name) {
  const n = String(name).trim().toLowerCase();
  return SECRET_HEADER_EXACT.includes(n) || SECRET_HEADER_WORDS.some((w) => n.includes(w));
}
function secretHeaderMessage(source, name) {
  return `${source} ${JSON.stringify(String(name).trim())} looks like a credential header, and a value given here would sit in the command line, the process list and the agent's context. Ask the user to set an environment variable in their own shell and use --header-env instead, e.g. --header-env ${String(name).trim()}=MY_PREVIEW_TOKEN. The value is not shown here.`;
}

// --header-env NAME: the user sets an environment variable; the value is read here and never appears in a command.
//   NAME              the variable holds the whole header as name:value
//   Header-Name=NAME  the variable holds only the value
// Errors name the variable, never its value.
function headerFromEnv(spec, env) {
  env = env || process.env;
  const eq = spec.lastIndexOf('=');
  const header = eq >= 0 ? spec.slice(0, eq).trim() : null;
  const name = (eq >= 0 ? spec.slice(eq + 1) : spec).trim();
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error('--header-env needs an environment variable NAME (letters, digits, underscore)');
  // The value is sent to the URL being checked, so only a variable made for this may be named (see proof.py header_env_name_ok).
  if (!/^PROVEIT_|PREVIEW|BYPASS|STAGING/i.test(name)) throw new Error(`--header-env ${name}: only a variable made for this may be sent to a page (its name starts with PROVEIT_ or contains PREVIEW, BYPASS or STAGING), so no other secret can be sent by mistake. Ask the user to set one, e.g. export PROVEIT_AUTH='x-bypass: <value>' in their own shell, then use --header-env PROVEIT_AUTH`);
  const raw = env[name];
  if (!raw || !raw.trim()) throw new Error(`--header-env ${name}: the environment variable ${name} is not set (or is empty). Ask the user to set it in their own shell.`);
  if (header === null) {
    const k = raw.indexOf(':');
    if (k < 1) throw new Error(`--header-env ${name}: the variable must hold name:value (or use --header-env Header-Name=${name} when it holds only the value)`);
    return [raw.slice(0, k).trim(), raw.slice(k + 1).trim()];
  }
  if (!header || header.includes(':')) throw new Error("--header-env Header-Name=ENVVAR needs a plain header name before the '='");
  return [header, raw.trim()];
}

// Headers go to the target's origin only. Returns the headers to add for this request URL, or null.
function headersFor(requestUrl, targetOrigin, headers) {
  if (!headers || !Object.keys(headers).length) return null;
  let origin;
  try { origin = new URL(requestUrl).origin; } catch (e) { return null; }
  return origin === targetOrigin ? headers : null;
}

// Remove the configured header names from a header map (case-insensitive). Used on every request that is NOT to the
// target origin: after a redirect, the browser can carry the custom header over to the new origin, so we strip it.
function withoutHeaders(reqHeaders, headers) {
  const drop = new Set(Object.keys(headers || {}).map((k) => k.toLowerCase()));
  const out = {};
  for (const [k, v] of Object.entries(reqHeaders || {})) if (!drop.has(k.toLowerCase())) out[k] = v;
  return out;
}

// Local and private-network hosts. A page fulfilled by us loses its "local" address space, and Chromium then blocks
// it from calling other localhost services, so for these hosts we only probe for redirects and let the browser load.
function isLocalHost(hostname) {
  const h = String(hostname).toLowerCase().replace(/^\[|\]$/g, '');
  return h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h === '::1' ||
    /^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || /^169\.254\./.test(h);
}

// Playwright does not call the route handler again for a redirect hop, and Chromium keeps a header that was added with
// route.continue({headers}) on the redirected request, even when it goes to another origin. So for requests to the
// target origin we look at the response first: a 3xx is handed back to the browser as it is (never followed by us), and
// the browser then requests the new location as a fresh request that is judged by its own origin.
async function attachHeaders(ctx, targetOrigin, headers) {
  if (!headers || !Object.keys(headers).length) return;
  const targetLocal = isLocalHost(new URL(targetOrigin).hostname);
  await ctx.route('**/*', async (route) => {
    const req = route.request();
    const extra = headersFor(req.url(), targetOrigin, headers);
    if (!extra) {
      // Other origin: make sure the custom headers do not ride along.
      const clean = withoutHeaders(req.headers(), headers);
      const carried = Object.keys(clean).length !== Object.keys(req.headers()).length;
      return carried ? route.continue({ headers: clean }) : route.continue();
    }
    const merged = { ...withoutHeaders(req.headers(), headers), ...extra };
    const probeOnly = targetLocal && req.resourceType() === 'document' && (req.method() === 'GET' || req.method() === 'HEAD');
    try {
      // Fetch with redirects OFF for every method (a POST included), so the header can never follow a redirect.
      const resp = await route.fetch({ headers: merged, maxRedirects: 0 });
      const isRedirect = resp.status() >= 300 && resp.status() < 400 && resp.headers()['location'];
      // Only a local page document is loaded by the browser itself (see isLocalHost); that is a GET, so it is probed first.
      if (isRedirect || !probeOnly) return route.fulfill({ response: resp });
      return route.continue({ headers: merged });
    } catch (e) {
      return route.abort();
    }
  });
}

// PROVEIT_HEADERS: JSON object of header name -> value. Explicit --header values win.
function envHeaders(env) {
  const raw = (env || process.env).PROVEIT_HEADERS;
  if (!raw) return {};
  let parsed;
  try { parsed = JSON.parse(raw); } catch (e) { throw new Error('PROVEIT_HEADERS must be a JSON object'); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('PROVEIT_HEADERS must be a JSON object');
  const out = {};
  for (const [k, v] of Object.entries(parsed)) {
    if (isSecretHeader(k)) throw new Error(secretHeaderMessage('PROVEIT_HEADERS', k));
    out[String(k)] = String(v);
  }
  return out;
}

module.exports = { isSecretHeader, secretHeaderMessage, headerFromEnv, headersFor, withoutHeaders, isLocalHost, attachHeaders, envHeaders };
