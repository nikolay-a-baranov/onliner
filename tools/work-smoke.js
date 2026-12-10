const assert = require("node:assert/strict");
const fs = require("node:fs");
const work = require("./work.js");

const sample = [
  "---",
  "id: TXT-001",
  "title: Пример | с чертой и <span>",
  "area: TXT",
  "type: bug",
  "status: accepted",
  "created: 2026-12-10",
  "links: package.json, https://example.com/page",
  "---",
  "",
  "Текст",
  "",
].join("\n");
const item = work.parse("TXT-001-sample.md", sample);
assert.equal(item.fields.id, "TXT-001");
assert.equal(item.body, "Текст");
assert.deepEqual(work.problems(item), []);

const broken = (patch) => work.parse("TXT-001-sample.md", sample.replace(patch[0], patch[1]));
assert.ok(work.problems(broken(["status: accepted", "status: nope"])).length === 1);
assert.ok(work.problems(broken(["type: bug", "type: nope"])).length === 1);
assert.ok(work.problems(broken(["area: TXT", "area: LED"])).length === 1);
assert.ok(work.problems(broken(["links: package.json", "links: missing/file.md"])).length === 1);
assert.ok(work.problems(work.parse("TXT-002-sample.md", sample)).length >= 1);
assert.deepEqual(work.duplicates([item, item]), ["duplicate id TXT-001"]);

const table = work.render([item]);
assert.ok(table.includes("Пример \\| с чертой и &lt;span>"));
assert.ok(table.includes("### TXT · Текст редактора"));
assert.equal(work.render([item]), table);

if (fs.existsSync(work.dir)) {
  const items = work.load();
  assert.ok(items.length > 0);
  assert.deepEqual(work.report(items), []);
  assert.equal(fs.readFileSync(work.index, "utf8"), work.render(items));
}

console.log("work smoke ok");
