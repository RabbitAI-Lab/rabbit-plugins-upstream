const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const {
  buildEnvelope,
  publicErrorCode,
  ERROR_CODES,
  HTTP_CODE_PATTERN,
} = require("../scripts/utils/output");
const {
  passesNodeEngine,
  skillVersion,
  httpsStatusOk,
  DOCTOR_PROBE_PATHS,
} = require("../scripts/utils/cliGates");
const pkg = require("../package.json");

const root = path.join(__dirname, "..");
const noteId = "6a0123456789abcdef012345";
const noteUrl = `https://www.xiaohongshu.com/explore/${noteId}`;
const profileUrl = `https://www.xiaohongshu.com/user/profile/${noteId}`;
const SAMPLE_ID = "123e4567-e89b-42d3-a456-426614174000";

function runCli(script, args, env = {}) {
  return spawnSync(process.execPath, [path.join(root, "scripts/xiaohongshu", script), ...args], {
    encoding: "utf8",
    env: { ...process.env, GUAIKEI_API_TOKEN: "", ...env },
  });
}

function parseStdout(r) {
  const text = String(r.stdout || "").trim();
  assert.ok(text, `expected JSON stdout, stderr=${r.stderr}`);
  return JSON.parse(text);
}

describe("buildEnvelope / skillVersion", () => {
  it("includes skill_version metadata", () => {
    const env = buildEnvelope({
      status: "dry_run",
      errorCode: "DRY_RUN_OK",
      message: "ok",
      request: { command: "search" },
      startTime: Date.now(),
    });
    assert.equal(env.status, "dry_run");
    assert.equal(env.error_code, "DRY_RUN_OK");
    assert.equal(env.metadata.skill_version, pkg.version);
  });

  it("skillVersion matches package.json", () => {
    assert.equal(skillVersion(), pkg.version);
  });

  it("passesNodeEngine accepts engine floor", () => {
    assert.equal(passesNodeEngine("16.14.0", 16, 14), true);
    assert.equal(passesNodeEngine("16.13.0", 16, 14), false);
    assert.equal(passesNodeEngine("18.0.0", 16, 14), true);
  });
});

describe("publicErrorCode", () => {
  it("keeps stable and HTTP codes and folds unregistered codes", () => {
    assert.equal(publicErrorCode("HTTP_418"), "HTTP_418");
    assert.equal(publicErrorCode("HTTP_5xx"), "HTTP_5xx");
    assert.equal(publicErrorCode("ENOENT"), "UNKNOWN");
    assert.equal(publicErrorCode("PATH_INVALID"), "UNKNOWN");
  });

  it("matches the envelope schema", () => {
    const schema = require("../assets/output_envelope.schema.json");
    const [stable, http] = schema.properties.error_code.anyOf;
    assert.deepEqual(stable.enum, ERROR_CODES);
    assert.equal(http.pattern, HTTP_CODE_PATTERN);
    assert.equal(schema.properties.request.additionalProperties, false);
  });

  it("covers every command's request keys in the envelope schema", () => {
    const schema = require("../assets/output_envelope.schema.json");
    const allowed = schema.properties.request.properties;
    const runs = {
      search: ["--keyword", "露营"],
      detail: ["--url", noteUrl],
      comment: ["--url", noteUrl],
      post: ["--url", profileUrl],
    };
    for (const [name, args] of Object.entries(runs)) {
      const r = runCli(`${name}-cli.js`, [...args, "--dry-run"]);
      assert.equal(r.status, 0, `${name}: ${r.stdout}`);
      for (const key of Object.keys(parseStdout(r).request)) {
        assert.ok(allowed[key], `${name}: ${key}`);
      }
    }
  });
});

describe("httpsStatusOk", () => {
  it("accepts 2xx/3xx and rejects 404", () => {
    assert.equal(httpsStatusOk(200), true);
    assert.equal(httpsStatusOk(301), true);
    assert.equal(httpsStatusOk(404), false);
    assert.equal(httpsStatusOk(500), false);
  });
});

describe("DOCTOR_PROBE_PATHS", () => {
  it("covers all four commands", () => {
    assert.deepEqual(Object.keys(DOCTOR_PROBE_PATHS).sort(), [
      "comment",
      "detail",
      "post",
      "search",
    ]);
    assert.equal(
      DOCTOR_PROBE_PATHS.search,
      "/api/xiaohongshu/note-search/info",
    );
  });
});

describe("cli --version", () => {
  for (const script of [
    "search-cli.js",
    "detail-cli.js",
    "comment-cli.js",
    "post-cli.js",
  ]) {
    it(`${script} --version`, () => {
      const r = runCli(script, ["--version"]);
      assert.equal(r.status, 0, r.stderr);
      assert.equal(r.stdout.trim(), pkg.version);
    });
  }
});

describe("cli --version / --doctor exclusivity", () => {
  const cases = [
    ["--json-args", '{"keyword":"AI"}', "--version"],
    ['--json-args={"keyword":"AI"}', "-V"],
    ["--doctor", "--json-args", '{"keyword":"AI"}'],
    ["--doctor", "--dry-run"],
    ["--version", "--doctor"],
    ["--keyword", "AI", "--version"],
  ];
  for (const args of cases) {
    it(`rejects ${args.join(" ")}`, () => {
      const r = runCli("search-cli.js", args);
      assert.equal(r.status, 2, r.stdout);
      const json = parseStdout(r);
      assert.equal(json.error_code, "INVALID_ARGS");
      assert.match(json.message, /混用/);
    });
  }

  it("treats --version after -- as a positional keyword", () => {
    const r = runCli("search-cli.js", ["--dry-run", "--", "--version"]);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(parseStdout(r).request.keyword, "--version");
  });
});

describe("cli dry-run success (runCommand rewrite)", () => {
  it("search keeps normalized fields in request", () => {
    const r = runCli("search-cli.js", [
      "--keyword",
      "  露营  ",
      "--type",
      "2",
      "--sort",
      "2",
      "--time",
      "2",
      "--limit",
      "5",
      "--dry-run",
    ]);
    assert.equal(r.status, 0, r.stderr);
    const json = parseStdout(r);
    assert.equal(json.status, "dry_run");
    assert.equal(json.error_code, "DRY_RUN_OK");
    assert.equal(json.request.command, "search");
    assert.equal(json.request.keyword_raw, "  露营  ");
    assert.equal(json.request.keyword, "露营");
    assert.equal(json.request.type, 2);
    assert.equal(json.request.sort, 2);
    assert.equal(json.request.time, 2);
    assert.equal(json.request.limit, 5);
    assert.equal(json.metadata.skill_version, pkg.version);
    assert.doesNotMatch(r.stderr, /\x1b\[|╔/);
  });

  it("search --json-args dry-run", () => {
    const r = runCli("search-cli.js", [
      "--json-args",
      JSON.stringify({ keyword: "露营装备", sort: 1, limit: 8, dry_run: true }),
    ]);
    assert.equal(r.status, 0, r.stderr);
    const json = parseStdout(r);
    assert.equal(json.status, "dry_run");
    assert.equal(json.request.keyword, "露营装备");
    assert.equal(json.request.sort, 1);
    assert.equal(json.request.limit, 8);
  });

  it("detail dry-run normalizes note url", () => {
    const r = runCli("detail-cli.js", ["--url", noteUrl, "--dry-run"]);
    assert.equal(r.status, 0, r.stderr);
    const json = parseStdout(r);
    assert.equal(json.request.command, "detail");
    assert.equal(json.request.url, noteUrl);
    assert.equal(json.request.url_raw, noteUrl);
  });

  it("comment dry-run fills expired_at default", () => {
    const r = runCli("comment-cli.js", [
      "--url",
      noteUrl,
      "--limit",
      "5",
      "--dry-run",
    ]);
    assert.equal(r.status, 0, r.stderr);
    const json = parseStdout(r);
    assert.equal(json.request.command, "comment");
    assert.equal(json.request.url, noteUrl);
    assert.equal(json.request.limit, 5);
    assert.equal(typeof json.request.expired_at, "string");
    assert.match(json.request.expired_at, /^\d{4}-\d{2}-\d{2} /);
  });

  it("post dry-run accepts profile url and limit", () => {
    const r = runCli("post-cli.js", [
      "--url",
      profileUrl,
      "--limit",
      "10",
      "--dry-run",
    ]);
    assert.equal(r.status, 0, r.stderr);
    const json = parseStdout(r);
    assert.equal(json.request.command, "post");
    assert.equal(json.request.url, profileUrl);
    assert.equal(json.request.limit, 10);
  });
});

describe("cli validate-before-task (fail-fast)", () => {
  it("empty argv → INVALID_ARGS exit 2", () => {
    const r = runCli("search-cli.js", []);
    assert.equal(r.status, 2);
    const json = parseStdout(r);
    assert.equal(json.error_code, "INVALID_ARGS");
    assert.match(json.message, /缺少命令参数/);
  });

  it("illegal search enum → INVALID_ARGS", () => {
    const r = runCli("search-cli.js", [
      "--keyword",
      "露营",
      "--sort",
      "9",
      "--dry-run",
    ]);
    assert.notEqual(r.status, 0);
    const json = parseStdout(r);
    assert.equal(json.error_code, "INVALID_ARGS");
    assert.equal(json.request.command, "search");
  });

  it("invalid keyword → INVALID_KEYWORD (no dry_run success)", () => {
    const r = runCli("search-cli.js", ["--keyword", "bad<", "--dry-run"]);
    assert.equal(r.status, 1);
    const json = parseStdout(r);
    assert.equal(json.error_code, "INVALID_KEYWORD");
    assert.equal(json.request.keyword_raw, "bad<");
  });

  it("detail invalid url → INVALID_URL before dry-run ok", () => {
    const r = runCli("detail-cli.js", ["--url", "hello", "--dry-run"]);
    assert.notEqual(r.status, 0);
    const json = parseStdout(r);
    assert.equal(json.error_code, "INVALID_URL");
    assert.equal(json.request.command, "detail");
  });

  it("comment invalid url → INVALID_URL", () => {
    const r = runCli("comment-cli.js", ["--url", "not-a-note", "--dry-run"]);
    assert.notEqual(r.status, 0);
    const json = parseStdout(r);
    assert.equal(json.error_code, "INVALID_URL");
  });

  it("post note url rejected as profile → INVALID_URL", () => {
    const r = runCli("post-cli.js", ["--url", noteUrl, "--dry-run"]);
    assert.notEqual(r.status, 0);
    const json = parseStdout(r);
    assert.equal(json.error_code, "INVALID_URL");
  });

  it("post illegal limit → INVALID_ARGS", () => {
    const r = runCli("post-cli.js", [
      "--url",
      profileUrl,
      "--limit",
      "-1",
      "--dry-run",
    ]);
    assert.equal(r.status, 2);
    const json = parseStdout(r);
    assert.equal(json.error_code, "INVALID_ARGS");
  });

  it("missing token without dry-run → AUTH_REQUIRED exit 3", () => {
    const r = runCli("detail-cli.js", ["--url", noteUrl], {
      GUAIKEI_API_TOKEN: "",
    });
    assert.equal(r.status, 3);
    const json = parseStdout(r);
    assert.equal(json.error_code, "AUTH_REQUIRED");
    assert.doesNotMatch(r.stderr, /\x1b\[|╔/);
    assert.equal(json.request.command, "detail");
    assert.equal(json.request.url, noteUrl);
  });
});

describe("empty result logging", () => {
  const fs = require("node:fs");
  const os = require("node:os");
  const mock = `
    const https = require("https");
    const { EventEmitter } = require("events");
    https.request = (_o, cb) => {
      const req = new EventEmitter();
      req.write = () => {};
      req.destroy = () => {};
      req.end = () => setImmediate(() => {
        const res = new EventEmitter();
        res.statusCode = 200;
        res.setEncoding = () => {};
        cb(res);
        res.emit("data", JSON.stringify({ errcode: 0, data: [] }));
        res.emit("end");
      });
      return req;
    };`;

  function run(extraArgs, enableLog) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "xhs-empty-"));
    try {
      const argv = [path.join(root, "scripts/xiaohongshu/search-cli.js"), "--id", SAMPLE_ID, ...extraArgs];
      const r = spawnSync(
        process.execPath,
        ["-e", `${mock}\nprocess.argv = [process.argv[0], ...${JSON.stringify(argv)}]; require(process.argv[1]);`],
        {
          encoding: "utf8",
          env: {
            ...process.env,
            GUAIKEI_API_TOKEN: "abcdefghijklmnop",
            GUAIKEI_ENABLE_LOG: enableLog,
            TEMP: tmp,
            TMP: tmp,
            TMPDIR: tmp,
          },
        },
      );
      assert.equal(r.status, 0, r.stderr);
      const out = parseStdout(r);
      assert.equal(out.status, "empty");
      assert.deepEqual(out.request, { command: "search", id: SAMPLE_ID });
      const logs = path.join(tmp, "xiaohongshu-guaikei", "logs");
      const files = fs.existsSync(logs)
        ? fs.readdirSync(logs).flatMap((d) => fs.readdirSync(path.join(logs, d)).map((f) => path.join(logs, d, f)))
        : [];
      return { out, saved: files.map((f) => JSON.parse(fs.readFileSync(f, "utf8"))) };
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }

  it("saves the same empty envelope with --save or GUAIKEI_ENABLE_LOG=1", () => {
    for (const { out, saved } of [run(["--save"], ""), run([], "1")]) {
      assert.equal(saved.length, 1);
      assert.deepEqual(saved[0], out);
    }
  });

  it("does not save by default", () => {
    assert.equal(run([], "").saved.length, 0);
  });
});

describe("cli --id resume dry-run", () => {
  it("search --id alone dry-run only validates uuid", () => {
    const r = runCli("search-cli.js", ["--id", SAMPLE_ID, "--dry-run"]);
    assert.equal(r.status, 0, r.stderr);
    const json = parseStdout(r);
    assert.equal(json.status, "dry_run");
    assert.equal(json.request.command, "search");
    assert.equal(json.request.id, SAMPLE_ID);
    assert.equal(json.request.keyword, undefined);
  });

  it("rejects --id mixed with keyword", () => {
    const r = runCli("search-cli.js", [
      "--id",
      SAMPLE_ID,
      "--keyword",
      "露营",
      "--dry-run",
    ]);
    assert.notEqual(r.status, 0);
    const json = parseStdout(r);
    assert.equal(json.error_code, "INVALID_ARGS");
  });

  it("rejects illegal --id", () => {
    const r = runCli("search-cli.js", ["--id", "not-a-uuid", "--dry-run"]);
    assert.notEqual(r.status, 0);
    const json = parseStdout(r);
    assert.equal(json.error_code, "INVALID_ARGS");
  });

  it("json-args resume dry-run uses id only", () => {
    const r = runCli("detail-cli.js", [
      "--json-args",
      JSON.stringify({ id: SAMPLE_ID, dry_run: true }),
    ]);
    assert.equal(r.status, 0, r.stderr);
    const json = parseStdout(r);
    assert.equal(json.request.command, "detail");
    assert.equal(json.request.id, SAMPLE_ID);
    assert.equal(json.request.url, undefined);
  });

  it("search without keyword or id → INVALID_ARGS", () => {
    const r = runCli("search-cli.js", ["--limit", "5", "--dry-run"]);
    assert.notEqual(r.status, 0);
    const json = parseStdout(r);
    assert.equal(json.error_code, "INVALID_ARGS");
    assert.match(json.message, /缺少必填参数/);
  });
});

describe("cli --doctor envelope", () => {
  it("fails with unified envelope when TOKEN is missing", () => {
    const r = runCli("search-cli.js", ["--doctor"]);
    assert.equal(r.status, 1);
    const json = parseStdout(r);
    assert.equal(json.status, "error");
    assert.equal(json.error_code, "DOCTOR_FAIL");
    assert.equal(json.results, null);
    assert.equal(json.request.command, "search");
    assert.equal(json.request.mode, "doctor");
    assert.equal(typeof json.timestamp, "string");
    assert.equal(json.metadata.skill_version, pkg.version);
    assert.equal(typeof json.metadata.doctor.ok, "boolean");
    assert.equal(json.metadata.doctor.ok, false);
    assert.equal(json.metadata.doctor.checks.token.ok, false);
    assert.equal(json.metadata.doctor.checks.token.verified, false);
    assert.equal(
      json.metadata.doctor.checks.https.path,
      "/api/xiaohongshu/note-search/info",
    );
  });

  it("passes with success + OK when TOKEN format is valid", () => {
    const r = runCli("search-cli.js", ["--doctor"], {
      GUAIKEI_API_TOKEN: "abcdefghijklmnop",
    });
    const json = parseStdout(r);
    assert.equal(json.results, null);
    assert.equal(json.request.mode, "doctor");
    assert.equal(typeof json.metadata.doctor.ok, "boolean");
    assert.equal(json.metadata.doctor.checks.token.verified, false);
    assert.equal(
      json.metadata.doctor.checks.https.path,
      "/api/xiaohongshu/note-search/info",
    );
    if (json.metadata.doctor.ok) {
      assert.equal(r.status, 0);
      assert.equal(json.status, "success");
      assert.equal(json.error_code, "OK");
      assert.match(json.message, /未验证 TOKEN 有效性/);
      assert.equal(json.metadata.doctor.checks.https.ok, true);
      assert.match(json.metadata.doctor.checks.https.detail, /^HTTP [23]\d\d$/);
    } else {
      assert.equal(r.status, 1);
      assert.equal(json.status, "error");
      assert.equal(json.error_code, "DOCTOR_FAIL");
    }
  });
});
