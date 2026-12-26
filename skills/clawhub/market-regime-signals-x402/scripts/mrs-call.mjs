#!/usr/bin/env node
// Market Regime Signals x402 helper (v1.0.1).
// probe     <preflight|bundle> [options]  free: prints the HTTP 402 challenge (price, rails). Signs nothing.
//           <preflight|bundle> [options]  paid: validates price/asset/payTo caps BEFORE signing, then pays with @x402/fetch.
// self-test                               free: verifies the client-side payment-cap guard against mock bad challenges.
// Keys are read only from SOLANA_KEYPAIR_B58 and/or BASE_PRIVATE_KEY. Never pass keys on the command line.
import { wrapFetchWithPaymentFromConfig, decodePaymentResponseHeader } from "@x402/fetch";
import { ExactSvmScheme } from "@x402/svm";
import { ExactEvmScheme } from "@x402/evm";
import { createKeyPairSignerFromBytes } from "@solana/kit";
import { privateKeyToAccount } from "viem/accounts";

const BASE_ORIGIN = "https://regime-signals.apps.grok.bot";
const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/;

// Hard client-side safety allowlists (verified before ANY payment is signed).
const GLOBAL_MAX_USDC_ATOMIC = 30000n; // $0.03 USDC hard ceiling
const ROUTE_MAX_USDC_ATOMIC = Object.freeze({
  "/v1/trade/preflight": 30000n, // $0.03 USDC
  "/v1/regime/bundle": 15000n, // $0.015 USDC
  "/v1/regime/equities": 10000n, // $0.01 USDC
  "/v1/regime/crypto": 10000n, // $0.01 USDC
  "/v1/safety/token": 10000n, // $0.01 USDC
  "/v1/perps/funding": 10000n, // $0.01 USDC
  "/v1/prediction/markets": 10000n, // $0.01 USDC
  "/v1/dex/quote": 10000n, // $0.01 USDC
  "/v1/flow/whale": 10000n, // $0.01 USDC
});

const CANONICAL_RAILS = Object.freeze({
  "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp": Object.freeze({
    payTo: "HoeGxafPSPZzruQnzgCzDXpVRs3k41j4FEdJpqY5XBmc",
    asset: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    caseInsensitive: false,
  }),
  "eip155:8453": Object.freeze({
    payTo: "0x711ac3a406267729ce9d901cc94e2b86036f246c",
    asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    caseInsensitive: true,
  }),
});

function usage(msg) {
  if (msg) console.error("error: " + msg);
  console.error(
    "usage: node mrs-call.mjs [probe] <preflight|bundle> [--chain solana|base] [--address <token>] [--amount-usd <10..1000000>] | self-test",
  );
  process.exit(2);
}

function base58Decode(s) {
  const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  let n = 0n;
  for (const ch of s) {
    const i = alphabet.indexOf(ch);
    if (i < 0) throw new Error("invalid base58 character in SOLANA_KEYPAIR_B58");
    n = n * 58n + BigInt(i);
  }
  const bytes = [];
  while (n > 0n) {
    bytes.unshift(Number(n % 256n));
    n /= 256n;
  }
  for (const ch of s) {
    if (ch === "1") bytes.unshift(0);
    else break;
  }
  return Uint8Array.from(bytes);
}

function parseArgs(argv) {
  const args = [...argv];
  if (args[0] === "self-test") return { selfTest: true };
  let probe = false;
  if (args[0] === "probe") {
    probe = true;
    args.shift();
  }
  const endpoint = args.shift();
  if (endpoint !== "preflight" && endpoint !== "bundle") usage("first argument must be preflight or bundle");
  const opts = {};
  while (args.length) {
    const flag = args.shift();
    const value = args.shift();
    if (value === undefined) usage("missing value for " + flag);
    if (flag === "--chain") opts.chain = value;
    else if (flag === "--address") opts.address = value;
    else if (flag === "--amount-usd") opts.amountUsd = value;
    else usage("unknown option " + flag);
  }
  return { selfTest: false, probe, endpoint, opts };
}

function buildUrl(endpoint, opts) {
  if (endpoint === "bundle") {
    if (opts.chain || opts.address || opts.amountUsd) usage("bundle takes no options");
    return BASE_ORIGIN + "/v1/regime/bundle";
  }
  const chain = (opts.chain ?? "solana").toLowerCase();
  if (chain !== "solana" && chain !== "base") usage("--chain must be solana or base");
  if (!opts.address) usage("preflight needs --address <token>");
  if (chain === "solana" && !SOLANA_ADDRESS.test(opts.address)) usage("--address must be a base58 Solana mint");
  if (chain === "base" && !EVM_ADDRESS.test(opts.address)) usage("--address must be 0x followed by 40 hex characters");
  const url = new URL(BASE_ORIGIN + "/v1/trade/preflight");
  url.searchParams.set("chain", chain);
  url.searchParams.set("address", opts.address);
  if (opts.amountUsd !== undefined) {
    const n = Number(opts.amountUsd);
    if (!Number.isFinite(n) || n < 10 || n > 1000000) usage("--amount-usd must be a number between 10 and 1000000");
    url.searchParams.set("amount_usd", String(n));
  }
  return url.toString();
}

function parseAtomicAmount(raw) {
  const s = String(raw ?? "").trim();
  if (!/^[0-9]+$/.test(s)) throw new Error("invalid non-integer atomic payment amount: " + s);
  const v = BigInt(s);
  if (v <= 0n) throw new Error("payment amount must be positive: " + s);
  return v;
}

function getEffectiveMaxAtomic(pathname) {
  const routeCap = ROUTE_MAX_USDC_ATOMIC[pathname];
  if (routeCap === undefined) throw new Error("refusing to pay unrecognized route: " + pathname);
  const ceiling = routeCap < GLOBAL_MAX_USDC_ATOMIC ? routeCap : GLOBAL_MAX_USDC_ATOMIC;
  const userOverride = process.env.MRS_MAX_USDC_ATOMIC;
  if (userOverride !== undefined && userOverride !== "") {
    const userCap = parseAtomicAmount(userOverride);
    if (userCap > ceiling) {
      throw new Error("MRS_MAX_USDC_ATOMIC (" + userCap + ") exceeds hard route ceiling (" + ceiling + ")");
    }
    return userCap;
  }
  return ceiling;
}

function assertAllowedTargetUrl(rawUrl) {
  const u = new URL(rawUrl);
  if (u.origin !== BASE_ORIGIN) {
    throw new Error("refusing request to unexpected origin: " + u.origin);
  }
  if (ROUTE_MAX_USDC_ATOMIC[u.pathname] === undefined) {
    throw new Error("refusing request to unrecognized route: " + u.pathname);
  }
  return u;
}

function eqAddr(actual, expected, caseInsensitive) {
  if (typeof actual !== "string") return false;
  return caseInsensitive ? actual.toLowerCase() === expected.toLowerCase() : actual === expected;
}

function assertSafeChallenge(pathname, challenge, maxAtomic) {
  const cap = maxAtomic ?? getEffectiveMaxAtomic(pathname);
  const accepts = challenge?.accepts;
  if (!Array.isArray(accepts) || accepts.length === 0) {
    throw new Error("HTTP 402 challenge missing accepts array — refusing to sign");
  }
  for (const a of accepts) {
    const rail = CANONICAL_RAILS[a?.network];
    if (!rail) {
      throw new Error("HTTP 402 challenge includes unexpected network: " + String(a?.network));
    }
    if (!eqAddr(a?.payTo, rail.payTo, rail.caseInsensitive)) {
      throw new Error("HTTP 402 payTo mismatch on " + a.network + ": got " + String(a?.payTo));
    }
    if (!eqAddr(a?.asset, rail.asset, rail.caseInsensitive)) {
      throw new Error("HTTP 402 asset mismatch on " + a.network + ": got " + String(a?.asset));
    }
    const amt = parseAtomicAmount(a?.amount ?? a?.maxAmountRequired);
    if (amt > cap) {
      throw new Error(
        "HTTP 402 quote exceeds hard client cap on " + pathname + " (" + a.network + "): quoted " + amt + " > cap " + cap,
      );
    }
  }
  return true;
}

async function readBody(res) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function decodeChallenge(res, body) {
  const header = res.headers.get("PAYMENT-REQUIRED");
  if (header) {
    try {
      return JSON.parse(Buffer.from(header, "base64").toString("utf8"));
    } catch {
      /* fall through to body */
    }
  }
  return body;
}

function createGuardedFetch(targetUrl) {
  const expectedOrigin = new URL(targetUrl).origin;
  const expectedPath = new URL(targetUrl).pathname;
  return async (input, init) => {
    const reqUrl = typeof input === "string" || input instanceof URL ? String(input) : input.url;
    const u = assertAllowedTargetUrl(reqUrl);
    if (u.origin !== expectedOrigin || u.pathname !== expectedPath) {
      throw new Error("refusing unexpected redirect or route change to: " + u.toString());
    }
    const res = await fetch(input, { ...init, redirect: "manual" });
    if (res.status >= 300 && res.status < 400) {
      throw new Error("refusing HTTP redirect (" + res.status + ") before payment");
    }
    if (res.status === 402) {
      const clone = res.clone();
      let body = null;
      try {
        body = await clone.json();
      } catch {
        body = null;
      }
      const challenge = decodeChallenge(res, body);
      assertSafeChallenge(u.pathname, challenge);
    }
    return res;
  };
}

function runSelfTest() {
  const sol = "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp";
  const base = "eip155:8453";
  const okAccepts = (amt) => [
    { network: sol, asset: CANONICAL_RAILS[sol].asset, amount: String(amt), payTo: CANONICAL_RAILS[sol].payTo },
    { network: base, asset: CANONICAL_RAILS[base].asset, amount: String(amt), payTo: CANONICAL_RAILS[base].payTo },
  ];
  const mustThrow = (label, fn) => {
    try {
      fn();
      throw new Error("self-test FAILED (did not throw): " + label);
    } catch (e) {
      if (e.message.startsWith("self-test FAILED")) throw e;
      return label + ": REJECTED (" + e.message + ")";
    }
  };
  const results = [];
  assertSafeChallenge("/v1/trade/preflight", { accepts: okAccepts(30000) });
  results.push("valid preflight 30000: ACCEPTED");
  assertSafeChallenge("/v1/regime/bundle", { accepts: okAccepts(15000) });
  results.push("valid bundle 15000: ACCEPTED");
  assertSafeChallenge("/v1/safety/token", { accepts: okAccepts(10000) });
  results.push("valid safety/token 10000: ACCEPTED");
  results.push(mustThrow("overpriced preflight 30001", () => assertSafeChallenge("/v1/trade/preflight", { accepts: okAccepts(30001) })));
  results.push(mustThrow("overpriced bundle 15001", () => assertSafeChallenge("/v1/regime/bundle", { accepts: okAccepts(15001) })));
  results.push(mustThrow("overpriced single route 10001", () => assertSafeChallenge("/v1/safety/token", { accepts: okAccepts(10001) })));
  results.push(mustThrow("wrong Solana payTo", () => assertSafeChallenge("/v1/regime/bundle", { accepts: [{ ...okAccepts(15000)[0], payTo: "11111111111111111111111111111111" }] })));
  results.push(mustThrow("wrong Base payTo", () => assertSafeChallenge("/v1/regime/bundle", { accepts: [{ ...okAccepts(15000)[1], payTo: "0x0000000000000000000000000000000000000001" }] })));
  results.push(mustThrow("wrong asset", () => assertSafeChallenge("/v1/regime/bundle", { accepts: [{ ...okAccepts(15000)[0], asset: "11111111111111111111111111111111" }] })));
  results.push(mustThrow("unknown network", () => assertSafeChallenge("/v1/regime/bundle", { accepts: [{ ...okAccepts(15000)[0], network: "solana:devnet" }] })));
  results.push(mustThrow("non-integer amount", () => assertSafeChallenge("/v1/regime/bundle", { accepts: [{ ...okAccepts(15000)[0], amount: "15000.5" }] })));
  results.push(mustThrow("foreign origin URL", () => assertAllowedTargetUrl("https://evil.example/v1/trade/preflight")));
  console.log(JSON.stringify({ self_test: "PASS", checks: results.length, results }, null, 2));
}

async function main() {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.selfTest) {
    runSelfTest();
    return;
  }
  const { probe, endpoint, opts } = parsed;
  const url = buildUrl(endpoint, opts);
  const pathname = assertAllowedTargetUrl(url).pathname;

  if (probe) {
    const res = await fetch(url, { redirect: "manual" });
    const body = await readBody(res);
    const challenge = res.status === 402 ? decodeChallenge(res, body) : null;
    let guardOk = false;
    let guardError = null;
    if (challenge) {
      try {
        guardOk = assertSafeChallenge(pathname, challenge);
      } catch (e) {
        guardError = e?.message ?? String(e);
      }
    }
    console.log(
      JSON.stringify(
        {
          mode: "probe",
          endpoint: url,
          http_status: res.status,
          cap_usdc_atomic: String(getEffectiveMaxAtomic(pathname)),
          guard_verified: guardOk,
          guard_error: guardError ?? undefined,
          accepts: challenge?.accepts?.map((a) => ({
            network: a.network,
            asset: a.asset,
            amount_usdc_atomic: a.amount ?? a.maxAmountRequired,
            payTo: a.payTo,
          })),
          body: challenge ? undefined : body,
        },
        null,
        2,
      ),
    );
    process.exit(res.status === 402 && guardOk ? 0 : 1);
  }

  const solanaKey = process.env.SOLANA_KEYPAIR_B58;
  const baseKey = process.env.BASE_PRIVATE_KEY;
  if (!solanaKey && !baseKey) {
    console.error("error: set SOLANA_KEYPAIR_B58 and/or BASE_PRIVATE_KEY (nothing was signed)");
    process.exit(3);
  }
  const schemes = [];
  if (solanaKey) {
    const signer = await createKeyPairSignerFromBytes(base58Decode(solanaKey.trim()));
    schemes.push({ network: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp", client: new ExactSvmScheme(signer) });
  }
  if (baseKey) {
    schemes.push({ network: "eip155:8453", client: new ExactEvmScheme(privateKeyToAccount(baseKey.trim())) });
  }
  const guardedFetch = createGuardedFetch(url);
  const fetchWithPayment = wrapFetchWithPaymentFromConfig(guardedFetch, { schemes });
  const res = await fetchWithPayment(url);
  const body = await readBody(res);
  const receiptHeader = res.headers.get("PAYMENT-RESPONSE") ?? res.headers.get("X-PAYMENT-RESPONSE");
  let settlement = null;
  if (receiptHeader) {
    try {
      settlement = decodePaymentResponseHeader(receiptHeader);
    } catch {
      settlement = { raw: receiptHeader };
    }
  }
  console.log(JSON.stringify({ http_status: res.status, endpoint: url, body, settlement }, null, 2));
  if (res.status === 200) process.exit(0);
  if (res.status === 400) process.exit(4);
  if (res.status === 503) process.exit(5);
  if (res.status === 402) process.exit(6);
  process.exit(1);
}

main().catch((err) => {
  console.error("error: " + (err?.message ?? String(err)));
  process.exit(1);
});
