const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const moduleUrl = (file) => pathToFileURL(path.join(__dirname, "..", file)).href;
const memory = () => {
  const data = new Map();
  return {
    getItem: (name) => (data.has(name) ? data.get(name) : null),
    setItem: (name, value) => data.set(name, String(value)),
  };
};

(async () => {
  const { catalog } = await import(moduleUrl("src/core/madtest-catalog.js"));

  assert.deepEqual(catalog.accept({ id: 208832, externalId: "3zWoVQgH" }), {
    id: "208832",
    externalId: "3zWoVQgH",
  });
  assert.equal(catalog.accept({ id: "abc", externalId: "3zWoVQgH" }), null);
  assert.equal(catalog.accept({ id: "1", externalId: "short" }), null);
  assert.equal(catalog.accept({ id: "1", externalId: "bad id!!" }), null);
  assert.equal(catalog.accept(null), null);

  const list = [
    { id: 208832, externalId: "3zWoVQgH", title: "a" },
    { id: 208434, externalId: "a98QNlg6" },
    { id: 1, externalId: "x" },
    { externalId: "NoIdHere1" },
  ];
  assert.deepEqual(catalog.parse(list), { "3zWoVQgH": "208832", a98QNlg6: "208434" });
  assert.deepEqual(catalog.parse({ items: list }), catalog.parse(list));
  assert.deepEqual(catalog.parse({ id: 5, externalId: "SingleAB" }), { SingleAB: "5" });
  assert.deepEqual(catalog.parse("nope"), {});
  assert.deepEqual(catalog.parse({ items: "nope" }), {});
  assert.deepEqual(catalog.parse(null), {});

  assert.deepEqual(catalog.merge({ a1234567: "1" }, { b1234567: "2", a1234567: "3" }), {
    a1234567: "3",
    b1234567: "2",
  });
  assert.deepEqual(catalog.merge(null, null), {});

  const map = catalog.parse(list);
  assert.equal(catalog.find(map, "3zWoVQgH"), "208832");
  assert.equal(catalog.find(map, " 3zWoVQgH "), "208832");
  assert.equal(catalog.find(map, "missing1"), "");
  assert.equal(catalog.find(map, ""), "");
  assert.equal(catalog.find(map, "__proto__"), "");
  assert.equal(catalog.find(map, "constructor"), "");
  assert.equal(catalog.find(null, "3zWoVQgH"), "");

  const storage = memory();
  assert.deepEqual(catalog.read(storage), {});
  assert.equal(catalog.learn([], storage), false);
  assert.equal(catalog.learn(list, storage), true);
  assert.deepEqual(catalog.read(storage), map);
  assert.equal(catalog.learn({ id: 9, externalId: "NewOne123" }, storage), true);
  assert.equal(catalog.find(catalog.read(storage), "NewOne123"), "9");
  assert.equal(catalog.find(catalog.read(storage), "3zWoVQgH"), "208832");
  storage.setItem("madtest:catalog", "{broken");
  assert.deepEqual(catalog.read(storage), {});
  const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
  assert.deepEqual(catalog.read(broken), {});
  assert.equal(catalog.write({}, broken), false);

  const origin = "https://madtest.ru";
  assert.equal(catalog.url("/api/admin/tests?count=1000", origin), true);
  assert.equal(catalog.url("https://madtest.ru/api/admin/tests", origin), true);
  assert.equal(catalog.url("https://other.example/api/admin/tests", origin), false);
  assert.equal(catalog.url("/api/admin/tests/tags?query=", origin), false);
  assert.equal(catalog.method("/api/admin/tests"), "GET");
  assert.equal(catalog.method("/api/admin/tests", { method: "post" }), "POST");
  assert.equal(catalog.method(new Request("https://madtest.ru/api/admin/tests", { method: "POST", body: "{}" })), "POST");

  assert.equal(catalog.edit("208434"), "https://madtest.ru/app/tests/208434/main");
  assert.equal(catalog.origin("https://people.onliner.by/wp-admin/post.php?post=1"), "https://people.onliner.by");
  assert.equal(catalog.origin("https://onliner.by/"), "https://onliner.by");
  assert.equal(catalog.origin("http://people.onliner.by/"), "");
  assert.equal(catalog.origin("https://evilonliner.by/"), "");
  assert.equal(catalog.origin("https://onliner.by.evil.example/"), "");
  assert.equal(catalog.origin("not a url"), "");
  assert.equal(catalog.from("#madtest-find=a98QNlg6&madtest-from=https%3A%2F%2Fpeople.onliner.by"), "https://people.onliner.by");
  assert.equal(catalog.from("#madtest-find=a98QNlg6&madtest-from=https%3A%2F%2Fevil.example"), "");
  assert.equal(catalog.from("#madtest-find=a98QNlg6&madtest-from=%E0%A4%A"), "");
  assert.equal(catalog.from(""), "");
  assert.equal(catalog.target("a98QNlg6", "208434", "https://people.onliner.by"), "https://madtest.ru/app/tests/208434/main");
  assert.equal(catalog.target("a98QNlg6", "", "https://people.onliner.by"), "https://madtest.ru/app/#madtest-find=a98QNlg6&madtest-from=https%3A%2F%2Fpeople.onliner.by");
  assert.equal(catalog.target("a98QNlg6", "", "https://evil.example"), "https://madtest.ru/app/#madtest-find=a98QNlg6");
  assert.equal(catalog.target("", "", "https://people.onliner.by"), "https://madtest.ru/app/");
  assert.deepEqual(catalog.message("a98QNlg6", 208434), { type: "madtest-found", externalId: "a98QNlg6", id: "208434" });
  const good = { origin: "https://madtest.ru", data: catalog.message("a98QNlg6", 208434) };
  assert.deepEqual(catalog.take(good), { id: "208434", externalId: "a98QNlg6" });
  assert.equal(catalog.take({ ...good, origin: "https://evil.example" }), null);
  assert.equal(catalog.take({ ...good, data: { ...good.data, type: "other" } }), null);
  assert.equal(catalog.take({ ...good, data: catalog.message("short", "x") }), null);
  assert.equal(catalog.take(null), null);

  const calls = [];
  const state = { storage: memory() };
  globalThis.location = { origin };
  globalThis.localStorage = state.storage;
  globalThis.window = globalThis;
  globalThis.fetch = async (input, init = {}) => {
    calls.push({ input: String(input), method: init.method || "GET" });
    return new Response(JSON.stringify(list), { status: 200 });
  };
  assert.equal(catalog.watch(), true);
  assert.equal(catalog.watch(), false);
  const post = await fetch("/api/admin/tests", { method: "POST", body: "{}" });
  assert.equal(post.status, 200);
  assert.deepEqual(catalog.read(state.storage), {});
  const tags = await fetch("/api/admin/tests/tags?query=");
  assert.equal(tags.status, 200);
  assert.deepEqual(catalog.read(state.storage), {});
  const response = await fetch("/api/admin/tests?count=1000");
  assert.equal((await response.json()).length, 4);
  assert.equal(catalog.find(catalog.read(state.storage), "a98QNlg6"), "208434");
  assert.equal(calls.length, 3);

  console.log("madtest smoke ok");
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
