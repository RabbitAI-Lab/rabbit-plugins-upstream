const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { keepObjectItems } = require("../scripts/utils/results");
const { processCommentResults } = require("../scripts/api/comment");
const { processPost } = require("../scripts/api/post");

describe("keepObjectItems", () => {
  it("drops null, string, and nested arrays", () => {
    const kept = keepObjectItems([
      { id: "n1" },
      null,
      "x",
      ["nested"],
      { id: "n2" },
    ]);
    assert.deepEqual(kept, [{ id: "n1" }, { id: "n2" }]);
  });

  it("non-array becomes empty list", () => {
    assert.deepEqual(keepObjectItems(null), []);
    assert.deepEqual(keepObjectItems({ id: "n1" }), []);
  });
});

describe("processCommentResults", () => {
  it("filters dirty comments and sub_comments", () => {
    const kept = processCommentResults([
      { id: "c1", sub_comments: [{ id: "r1" }, null, "bad"] },
      null,
      "x",
    ]);
    assert.equal(kept.length, 1);
    assert.equal(kept[0].id, "c1");
    assert.deepEqual(kept[0].sub_comments, [{ id: "r1" }]);
  });
});

describe("processPost", () => {
  it("filters dirty note items", () => {
    const result = processPost({
      note: [{ id: "p1" }, null, "x", { id: "p2" }],
      user: { nickname: "a" },
    });
    assert.deepEqual(result.note, [{ id: "p1" }, { id: "p2" }]);
    assert.equal(result.user.nickname, "a");
  });

  it("all-dirty notes without user is empty", () => {
    assert.equal(processPost({ note: [null, "x"] }), null);
  });
});
