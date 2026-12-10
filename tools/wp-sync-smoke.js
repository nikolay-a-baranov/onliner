const assert = require("node:assert/strict");
const core = require("./wp-sync/core.js");

const now = new Date("2026-12-10T10:00:00Z");
const sample = {
  title: "Заголовок материала",
  slug: "zagolovok-materiala",
  seo_title: "",
  excerpt: "Короткое описание",
  favourite_title: "",
  content_html: "<p>Первый абзац.</p>\n<p>Второй абзац.</p>",
  rotation_titles: ["Один", "Два"],
  categories: ["Люди", "Город"],
  tags: ["вычитка", "тест"],
};
const take = (fields = sample) =>
  core.post.take({ host: "people.onliner.by", postId: "0267075", url: "https://people.onliner.by/wp-admin/post.php?post=267075&action=edit", status: "draft", fields, now });

// Key: host and post id only, leading zeros dropped, foreign hosts rejected.
assert.equal(core.key.make("People.onliner.by", "0267075"), "people.onliner.by/267075");
assert.equal(core.key.make("example.com", "1"), "");
assert.equal(core.key.make("people.onliner.by", "abc"), "");
assert.equal(core.key.valid("people.onliner.by/267075"), true);
assert.equal(core.key.valid("people.onliner.by/0267075"), false);

// Revision: stable under line endings, edge whitespace and list order of categories and tags.
const base = take();
assert.equal(base.key, "people.onliner.by/267075");
assert.match(base.rev, /^r1:[0-9a-f]{28}$/);
assert.deepEqual(core.post.check(base), []);
const noisy = {
  ...sample,
  title: `  ${sample.title}\r\n`,
  content_html: sample.content_html.replace(/\n/g, "\r\n"),
  categories: [...sample.categories].reverse(),
  tags: [...sample.tags, "тест", ""],
};
assert.equal(core.rev(noisy), base.rev);
assert.notEqual(core.rev({ ...sample, title: "Другой" }), base.rev);
assert.notEqual(core.rev({ ...sample, rotation_titles: ["Два", "Один"] }), base.rev);
assert.equal(core.fields.normalize(core.fields.normalize(noisy)).title, core.fields.normalize(noisy).title);

// Snapshot checks: tampered revision, wrong key parts, oversize content.
assert.ok(core.post.check({ ...base, rev: "r1:00000000000000000000000000ff" }).includes("rev"));
assert.ok(core.post.check({ ...base, host: "tech.onliner.by" }).includes("key-parts"));
const huge = { ...sample, content_html: "я".repeat(core.limits.contentBytes) };
assert.ok(core.post.check(take(huge)).includes("content-size"));
assert.equal(core.post.take({ host: "example.com", postId: "1", fields: sample, now }), null);

// Edit: scalar spans, list changes, only changed fields in the result.
const fixed = {
  ...sample,
  title: "Заголовок материала!",
  content_html: "<p>Первый абзац.</p>\n<p>Второй абзац, исправленный.</p>",
  tags: ["вычитка", "исправлено"],
};
const change = core.edit.make({ base, fields: fixed, author: "reader", now });
assert.equal(change.schema, "edit-set.v1");
assert.equal(change.base_rev, base.rev);
assert.deepEqual(change.ops.map((op) => op.field), ["title", "content_html", "tags"]);
assert.deepEqual(Object.keys(change.result.fields).sort(), ["content_html", "tags", "title"]);
const contentOp = change.ops.find((op) => op.field === "content_html");
assert.equal(base.fields.content_html.slice(contentOp.at, contentOp.at + contentOp.from.length), contentOp.from);
assert.ok(contentOp.from.length < base.fields.content_html.length);
assert.deepEqual(core.edit.check(change), []);
assert.deepEqual(core.edit.check(change, base), []);

// Identity: the same edit gets the same id, no change gives no edit.
assert.equal(core.edit.make({ base, fields: fixed, now: new Date("2026-12-11T00:00:00Z") }).id, change.id);
assert.equal(core.edit.make({ base, fields: sample, now }), null);

// Corrupted edits are caught against the base.
assert.ok(core.edit.check({ ...change, base_rev: "r1:bad" }, base).includes("base-rev"));
assert.ok(core.edit.check({ ...change, ops: [{ ...contentOp, from: "нет такого" }, ...change.ops.filter((op) => op !== contentOp)] }, base).includes("op-from"));
assert.ok(core.edit.check({ ...change, result: { fields: { title: "Иной" } } }, base).includes("result-fields"));
assert.ok(core.edit.check({ ...change, ops: [] }).includes("ops"));
assert.ok(core.edit.check({ ...change, ops: [{ field: "password", from: "", to: "x", at: 0 }] }).includes("field"));

// Apply plan: apply once, then applied; changed page gives a conflict and nothing to write.
const first = core.apply.plan(sample, change);
assert.equal(first.status, "apply");
assert.deepEqual(Object.keys(first.set).sort(), ["content_html", "tags", "title"]);
assert.equal(first.set.title, "Заголовок материала!");
const after = { ...sample, ...first.set };
assert.equal(first.after, core.rev(after));
assert.equal(core.apply.plan(after, change).status, "applied");
assert.deepEqual(core.apply.plan(after, change).set, {});
const moved = core.apply.plan({ ...sample, excerpt: "Изменили в админке" }, change);
assert.equal(moved.status, "conflict");
assert.equal(moved.expected, base.rev);
assert.deepEqual(moved.fields.sort(), ["content_html", "tags", "title"]);
assert.equal(moved.set, undefined);

// Emoji and astral characters survive a span cut (no split surrogate pairs).
const emoji = take({ ...sample, title: "Тест 😀 конец" });
const emojiEdit = core.edit.make({ base: emoji, fields: { title: "Тест 😁 конец" }, now });
const emojiOp = emojiEdit.ops[0];
assert.equal(emojiOp.from, "😀");
assert.equal(emojiOp.to, "😁");
assert.deepEqual(core.edit.check(emojiEdit, emoji), []);

// Oversize edit result is rejected.
const bigEdit = core.edit.make({ base, fields: { content_html: "я".repeat(core.limits.contentBytes) }, now });
assert.ok(core.edit.check(bigEdit).includes("content-size"));

console.log("wp-sync smoke ok");
