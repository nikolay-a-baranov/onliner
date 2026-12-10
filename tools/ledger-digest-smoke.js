const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { digest, files, source } = require("./ledger-digest.js");
const yearSmoke = require("./ledger-year-smoke.js");

const smoke = {
  directory(datasets, withDigests) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ledger-digest-"));
    datasets.forEach((data) => fs.writeFileSync(path.join(directory, `${data.period}.json`), JSON.stringify(data)));
    const index = { schema: "onliner-ledger-local-index", schema_version: 1, datasets: datasets.map((data) => ({ period: data.period, file: `${data.period}.json` })) };
    fs.writeFileSync(path.join(directory, "index.json"), JSON.stringify(index));
    if (withDigests) digest.rebuild(directory);
    return directory;
  },
  fetcher(directory, requests) {
    return async (url) => {
      const name = path.basename(new URL(String(url)).pathname);
      requests.push(name);
      const filename = path.join(directory, name);
      if (!fs.existsSync(filename)) return { ok: false };
      return { ok: true, json: async () => JSON.parse(fs.readFileSync(filename, "utf8")) };
    };
  },
  async view(directory) {
    const requests = [];
    const page = yearSmoke.page({ hostname: "localhost", fetch: smoke.fetcher(directory, requests) });
    await yearSmoke.flush();
    const initial = yearSmoke.snapshot(page);
    yearSmoke.click(page, "[data-metric]", { metric: "count" });
    const count = yearSmoke.snapshot(page);
    yearSmoke.click(page, "[data-proofreader]", { proofreader: "vs" });
    const person = yearSmoke.snapshot(page);
    yearSmoke.click(page, "[data-filter]", { filter: "section", value: "sport" });
    const filtered = yearSmoke.snapshot(page);
    page.get("yearSelect").listeners.change({ target: { value: "2025" } });
    const previous = yearSmoke.snapshot(page);
    return { requests, result: { initial, count, person, filtered, previous } };
  },
  async run() {
    const datasets = yearSmoke.fixtures();
    const full = smoke.directory(datasets, false);
    const summarized = smoke.directory(datasets, true);
    try {
      const index = JSON.parse(fs.readFileSync(path.join(summarized, "index.json"), "utf8"));
      assert.deepEqual(index.digests.map((item) => [item.year, item.periods.join(",")]), [["2025", "202512"], ["2026", "202607,202608,202609"]]);
      assert.deepEqual(digest.stale(index, source.hash()), []);
      assert.deepEqual(digest.stale(index, "other"), ["2025", "2026"]);
      assert.deepEqual(digest.stale({ ...index, datasets: [...index.datasets, { period: "202610", file: "202610.json" }] }, source.hash()), ["2026"]);
      const content = fs.readFileSync(path.join(summarized, "year-2026.json"), "utf8");
      ["Материал", "revisions", "title", "post_id"].forEach((value) => assert.ok(!content.includes(value), `Сводка содержит ${value}.`));
      assert.ok(content.length < 1500, `Сводка слишком большая: ${content.length}.`);
      assert.equal(fs.statSync(path.join(summarized, "year-2026.json")).mode & 0o777, 0o600);
      assert.deepEqual(files.staleArchives(summarized), []);
      assert.equal(fs.statSync(path.join(summarized, "year-2026.json.gz")).mode & 0o777, 0o600);
      fs.appendFileSync(path.join(summarized, "202608.json"), " ");
      assert.deepEqual(files.staleArchives(summarized), ["202608.json"]);
      fs.writeFileSync(path.join(summarized, "202608.json"), fs.readFileSync(path.join(full, "202608.json")));
      assert.deepEqual(files.staleArchives(summarized), []);

      const direct = await smoke.view(full);
      const cached = await smoke.view(summarized);
      assert.deepEqual(cached.result, direct.result, "Сводка меняет результат годовой страницы.");
      assert.ok(cached.requests.every((name) => !/^2026\d\d\.json$/.test(name) && name !== "202512.json"), "Сводка загрузила полные месяцы.");
      assert.ok(direct.requests.includes("202607.json"));

      const stale = JSON.parse(JSON.stringify(index));
      stale.digests[1].periods = ["202607"];
      fs.writeFileSync(path.join(summarized, "index.json"), JSON.stringify(stale));
      const fallback = await smoke.view(summarized);
      assert.deepEqual(fallback.result, direct.result, "Откат на полные месяцы меняет результат.");
      assert.ok(fallback.requests.includes("202607.json") && fallback.requests.includes("202609.json"));
      console.log("ledger digest smoke: ok");
    } finally {
      fs.rmSync(full, { recursive: true, force: true });
      fs.rmSync(summarized, { recursive: true, force: true });
    }
  },
};

module.exports = smoke;

if (require.main === module) {
  smoke.run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
