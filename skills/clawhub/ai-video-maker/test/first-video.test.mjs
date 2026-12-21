import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, writeFile, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { firstVideoPayload } from "../scripts/first-video.mjs";

const workflow = fileURLToPath(new URL("../scripts/run-workflow.mjs", import.meta.url));
const flow = "38bfe3d9-b03e-45c3-9e05-88cb5a7f7ad7";

test("product guide accepts canonical URL/data URI, rejects missing, invalid and legacy image fields", () => {
  for (const imageUrl of ["https://example.test/lamp.png", "data:image/png;base64,aGVsbG8="])
    assert.equal(
      firstVideoPayload("product", { content: "Show lamp", imageUrl }).imageUrl,
      imageUrl,
    );
  for (const imageUrl of [undefined, null, "", [], "./lamp.png"])
    assert.throws(() => firstVideoPayload("product", { content: "Show lamp", imageUrl }));
  assert.throws(
    () =>
      firstVideoPayload("product", {
        content: "Show lamp",
        image: "https://example.test/lamp.png",
      }),
    /imageUrl, not image/,
  );
  assert.equal(firstVideoPayload("social", { content: "My idea" }).aspectRatio, "9:16");
});

test("product CLI sends the same image to quote/create and enforces approval, budget and stable retry", async () => {
  const dir = await mkdtemp(join(tmpdir(), "product-guide-"));
  try {
    const log = join(dir, "calls.jsonl");
    const mock = join(dir, "fetch.mjs");
    await writeFile(
      mock,
      `
      import {appendFileSync} from 'node:fs';
      globalThis.fetch=async(url,options)=>{
        const path=new URL(url).pathname;
        const payload=JSON.parse(options.body);
        if(payload.imageUrl!=='https://example.test/lamp.png'||payload.image!==undefined) throw new Error('image lost');
        appendFileSync(${JSON.stringify(log)},JSON.stringify({path,key:options.headers['Idempotency-Key'],payload})+'\\n');
        if(path.includes('/quote/')) return Response.json({credits:15,affordable:true,billable:false});
        if(path.includes('/generate/')) return Response.json({taskId:'product-task',status:'SUBMITTED'});
        throw new Error('unexpected request');
      };`,
    );
    const base = [
      "--firstVideoFlow",
      flow,
      "--scenario",
      "product",
      "--payload",
      JSON.stringify({ content: "Show lamp", imageUrl: "https://example.test/lamp.png" }),
    ];
    const run = (args) =>
      spawnSync(process.execPath, ["--import", mock, workflow, ...base, ...args], {
        encoding: "utf8",
        env: { ...process.env, AIVIDEO_API_KEY: "test-only", AIVIDEO_MAX_RETRIES: "0" },
      });
    assert.equal(run(["--action", "quote"]).status, 0);
    assert.equal(run(["--maxCredits", "15"]).status, 1);
    assert.equal(run(["--approved", "true", "--maxCredits", "14"]).status, 1);
    for (let i = 0; i < 2; i++) {
      const result = run(["--approved", "true", "--maxCredits", "15", "--autoPoll", "false"]);
      assert.equal(result.status, 0, result.stdout);
      assert.equal(JSON.parse(result.stdout).idempotencyKey, `first-video:${flow}`);
    }
    const creates = (await readFile(log, "utf8"))
      .trim()
      .split("\n")
      .map(JSON.parse)
      .filter((x) => x.path.includes("/generate/"));
    assert.equal(creates.length, 2);
    assert.ok(creates.every((x) => x.key === `first-video:${flow}`));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("a single selected opening requires a usable ad reference and no frame inputs", () => {
  for (const referenceVideoUrl of [
    null,
    "ad.mp4",
    "https://",
    "ftp://example.test/ad",
    "https://name:pass@example.test/ad.mp4",
  ]) {
    assert.throws(() =>
      firstVideoPayload("hook", { content: "Show the result", referenceVideoUrl }),
    );
  }
  const referenceVideoUrl = "https://example.test/ad.mp4";
  assert.throws(() => firstVideoPayload("hook", { content: " ", referenceVideoUrl }));
  assert.throws(() =>
    firstVideoPayload("hook", {
      content: "Reveal",
      referenceVideoUrl,
      imageUrl: "https://example.test/frame.jpg",
    }),
  );
});

test("two opening quotes cannot become a submission and only the selected clip can be approved", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hook-guide-"));
  try {
    const log = join(dir, "calls.jsonl");
    const mock = join(dir, "fetch.mjs");
    await writeFile(
      mock,
      `
      import {appendFileSync} from 'node:fs';
      globalThis.fetch=async(url,options)=>{
        const path=new URL(url).pathname;
        const payload=JSON.parse(options.body);
        appendFileSync(${JSON.stringify(log)},JSON.stringify({path,payload,key:options.headers['Idempotency-Key']})+'\\n');
        if(path.includes('/quote/') && payload.content==="missing price") return Response.json({billable:false});
        if(path.includes('/quote/')) return Response.json({
          credits:17,listPriceUsd:0.17,currentBalance:Number(process.env.BALANCE),
          affordable:Number(process.env.BALANCE)>=17,billable:payload.content==="bad quote"
        });
        if(path.includes('/generate/')) return Response.json({taskId:'opening',status:'SUBMITTED'});
        throw new Error('unexpected request');
      };`,
    );
    const run = (payload, args, balance = 20) =>
      spawnSync(
        process.execPath,
        ["--import", mock, workflow, "--payload", JSON.stringify(payload), ...args],
        {
          encoding: "utf8",
          env: {
            ...process.env,
            AIVIDEO_API_KEY: "test-only",
            AIVIDEO_MAX_RETRIES: "0",
            BALANCE: String(balance),
          },
        },
      );
    const calls = async () => (await readFile(log, "utf8")).trim().split("\n").map(JSON.parse);
    const shared = {
      referenceVideoUrl: "https://example.test/ad.mp4?token=private",
      aspectRatio: "9:16",
    };
    const openings = ["Show the problem", "Reveal the result"];
    const pair = { ...shared, openings };
    const compare = ["--action", "quoteHooks"];
    const approval = ["--approved", "true", "--maxCredits", "17", "--autoPoll", "false"];
    const result = run(pair, [...compare, ...approval]);
    assert.equal(result.status, 0, result.stdout);
    const prices = JSON.parse(result.stdout);
    assert.deepEqual(
      prices.options,
      [1, 2].map((opening) => ({ opening, credits: 17, listPriceUsd: 0.17, affordable: true })),
    );
    assert.equal(prices.totalCredits, 34);
    assert.equal(prices.totalListPriceUsd, 0.34);
    assert.equal(prices.affordableTogether, false);
    assert.equal(prices.billable, false);
    assert.ok(!prices.topUpUrl && !result.stdout.includes("private"));
    const compared = await calls();
    assert.deepEqual(
      compared.map(({ path }) => path),
      ["/api/v1/quote/minimax", "/api/v1/quote/minimax"],
    );
    assert.deepEqual(
      compared.map(({ payload }) => payload),
      openings.map((content) => ({
        ...shared,
        content,
        duration: 5,
        resolution: "720p",
        tier: "turbo",
      })),
    );
    for (const invalid of [
      { openings },
      { ...pair, openings: ["one", " one"] },
      { ...pair, openings: ["a"] },
      { ...pair, imageUrl: "https://example.test/frame.jpg" },
    ])
      assert.equal(run(invalid, compare).status, 1);
    assert.equal(run({ ...pair, content: "A" }, ["--model", "minimax", ...approval]).status, 1);
    assert.equal((await calls()).length, 2);
    assert.ok(JSON.parse(run(pair, compare, 3).stdout).topUpUrl);
    assert.equal(run({ ...pair, openings: ["one", "bad quote"] }, compare).status, 1);
    const chosen = { ...shared, content: openings[1] };
    const select = ["--firstVideoFlow", flow, "--scenario", "hook"];
    assert.equal(run(chosen, ["--scenario", "hook", "--model", "minimax", ...approval]).status, 1);
    assert.equal(run(chosen, select).status, 1);
    for (const content of ["missing price", "bad quote"]) {
      const invalid = run({ ...shared, content }, [...select, ...approval]);
      assert.equal(invalid.status, 1, invalid.stdout);
      assert.equal(JSON.parse(invalid.stdout).errorCode, "INVALID_RESPONSE");
    }
    assert.ok((await calls()).every(({ path }) => path.includes("/quote/")));
    assert.equal(run(chosen, [...select, "--action", "quote"]).status, 0);
    assert.equal(run(chosen, [...select, ...approval]).status, 0);
    const creates = (await calls()).filter(({ path }) => path.includes("/generate/"));
    assert.equal(creates.length, 1);
    assert.equal(creates[0].key, `first-video:${flow}`);
    assert.deepEqual(creates[0].payload, compared[1].payload);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
