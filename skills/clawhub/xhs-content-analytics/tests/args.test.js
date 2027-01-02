const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  parseArgs,
  parseCliArgs,
  parseBooleanFlagValue,
  buildHelp,
  META_FLAGS,
} = require("../scripts/utils/args");

const schema = {
  flags: {
    "--keyword": { alias: "-k", key: "keyword", type: "string", required: true, desc: "kw" },
    "--limit": { alias: "-l", key: "limit", type: "number", default: 10, transform: (v) => Number(v), desc: "n" },
    "--save": { key: "save", type: "boolean", default: false, desc: "save" },
    "--dry-run": { key: "dry_run", type: "boolean", default: false, desc: "dry" },
  },
};

describe("parseBooleanFlagValue / parseArgs", () => {
  it("bare dry-run is true", () => {
    const p = parseArgs(["--keyword", "AI", "--dry-run"], schema);
    assert.equal(p.dry_run, true);
  });
  it("save=false works", () => {
    const p = parseArgs(["--keyword", "AI", "--save=false"], schema);
    assert.equal(p.save, false);
  });
  it("json-args works", () => {
    const p = parseCliArgs(['--json-args', '{"keyword":"AI","dry_run":true}'], schema);
    assert.equal(p.dry_run, true);
  });
  it("flags before -- still work; flags after -- are rejected", () => {
    const positional = {
      ...schema,
      positionalKey: "keyword",
      flags: {
        ...schema.flags,
        "--keyword": { ...schema.flags["--keyword"], required: false },
      },
    };
    const p = parseArgs(["--dry-run", "--", "-AI"], positional);
    assert.equal(p.keyword, "-AI");
    assert.equal(p.dry_run, true);
    assert.throws(
      () => parseArgs(["--", "-AI", "--dry-run"], positional),
      /`--` 之后不能再写选项/,
    );
  });
});

describe("buildHelp", () => {
  it("lists every meta flag and --dry-run once", () => {
    const text = buildHelp(schema, "node scripts/xiaohongshu/search-cli.js");
    for (const flag of Object.values(META_FLAGS).flat()) {
      assert.ok(text.includes(flag), flag);
    }
    assert.equal((text.match(/--dry-run/g) || []).length, 1);
  });
});
