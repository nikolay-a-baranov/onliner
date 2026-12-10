const assert = require("node:assert/strict");
const vm = require("node:vm");
const { build } = require("./build.js");

const smoke = {
  record(id, section, layout, words, author, date, extra = {}) {
    return {
      post_id: String(id),
      section,
      layout,
      title: `Материал ${id}`,
      metrics: { words },
      published_at: `${date}T08:30:00`,
      revisions: [{ author, autosave: false, date, time: "09:00" }],
      ...extra,
    };
  },
  dataset(period, records) {
    return {
      schema: "onliner-publications",
      schema_version: 2,
      period,
      sections: ["people", "sport"],
      count: records.length,
      section_results: [
        { section: "people", status: "completed", count: records.filter((item) => item.section === "people").length },
        { section: "sport", status: "completed", count: records.filter((item) => item.section === "sport").length },
      ],
      errors: [],
      records,
    };
  },
  fixtures() {
    const nb = "Николай Баранов";
    const vs = "Вадим Шклярик";
    return [
      smoke.dataset("202512", [smoke.record(1, "people", "news", 10, nb, "2025-12-10")]),
      smoke.dataset("202607", [
        smoke.record(11, "people", "news", 100, nb, "2026-07-10"),
        smoke.record(12, "people", "longread", 300, nb, "2026-07-11", { special_project: true }),
        smoke.record(13, "sport", "news", 50, vs, "2026-07-12"),
      ]),
      smoke.dataset("202608", [
        smoke.record(21, "people", "longread", 400, nb, "2026-08-10", { evergreen: true }),
        smoke.record(22, "sport", "news", 70, vs, "2026-08-11"),
        smoke.record(23, "sport", "news", 30, vs, "2026-08-12"),
      ]),
      smoke.dataset("202609", [
        smoke.record(31, "people", "news", 200, nb, "2026-09-10"),
        smoke.record(32, "people", "news", 200, nb, "2026-09-11"),
        smoke.record(33, "people", "news", 200, nb, "2026-09-12"),
        smoke.record(34, "sport", "news", 100, vs, "2026-09-13"),
      ]),
    ];
  },
  element(id) {
    const listeners = {};
    return {
      id,
      innerHTML: "",
      hidden: false,
      dataset: {},
      children: [],
      listeners,
      addEventListener(type, handler) {
        listeners[type] = handler;
      },
      querySelectorAll() {
        return [];
      },
    };
  },
  script() {
    const html = build.ledger.yearHtml();
    const start = html.lastIndexOf("<script>") + "<script>".length;
    const end = html.lastIndexOf("</script>");
    assert.ok(start > "<script>".length && end > start, "Годовая страница не содержит скрипта.");
    return html.slice(start, end);
  },
  page(options = {}) {
    const { search = "", top = false, hostname = "example.test", fetch = async () => ({ ok: false }) } = options;
    const elements = new Map();
    const documentListeners = {};
    const replaced = [];
    const window = { matchMedia: () => ({ matches: true }) };
    if (top) window.top = window;
    const document = {
      body: { dataset: {} },
      documentElement: { dataset: {} },
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, smoke.element(id));
        return elements.get(id);
      },
      querySelector() {
        return smoke.element("query");
      },
      addEventListener(type, handler) {
        documentListeners[type] = handler;
      },
      createElement() {
        return {};
      },
    };
    const context = {
      document,
      window,
      location: {
        search,
        hostname,
        href: `https://${hostname}/ledger/year/${search}`,
        replace: (value) => replaced.push(value),
      },
      fetch,
      alert: (message) => {
        throw new Error(message);
      },
      console,
      URL,
      URLSearchParams,
    };
    vm.runInNewContext(smoke.script(), context);
    return { document, documentListeners, elements, replaced, get: (id) => document.getElementById(id) };
  },
  async flush() {
    for (let index = 0; index < 5; index += 1) await new Promise((resolve) => setImmediate(resolve));
  },
  async load(page, datasets) {
    const files = datasets.map((data) => ({ text: async () => JSON.stringify(data) }));
    page.get("yearFiles").listeners.change({ target: { files } });
    await smoke.flush();
  },
  click(page, selector, dataset) {
    const target = { closest: (value) => (value === selector ? { dataset } : null) };
    page.documentListeners.click({ target });
  },
  text(value) {
    return String(value).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  },
  snapshot(page) {
    return Object.fromEntries(
      ["yearSelect", "proofreaderSelect", "yearSummary", "metricSwitch", "yearChartPeople", "yearChart", "yearFilters", "yearMix", "yearTeam"].map((id) => [id, page.get(id).innerHTML]),
    );
  },
  async capture() {
    const page = smoke.page();
    await smoke.flush();
    const empty = { empty: page.get("yearEmpty").hidden, content: page.get("yearContent").hidden };
    await smoke.load(page, smoke.fixtures());
    const initial = smoke.snapshot(page);
    smoke.click(page, "[data-metric]", { metric: "count" });
    const count = smoke.snapshot(page);
    smoke.click(page, "[data-metric]", { metric: "average" });
    const average = smoke.snapshot(page);
    smoke.click(page, "[data-proofreader]", { proofreader: "vs" });
    const person = smoke.snapshot(page);
    page.get("yearSelect").listeners.change({ target: { value: "2025" } });
    const previous = smoke.snapshot(page);
    return { empty, initial, count, average, person, previous, loaded: page.document.body.dataset.loaded };
  },
  async run() {
    const result = await smoke.capture();
    assert.deepEqual(result.empty, { empty: false, content: true });
    assert.equal(result.loaded, "true");
    const years = [...result.initial.yearSelect.matchAll(/<option value="(\d{4})"/g)].map((item) => item[1]);
    assert.deepEqual(years, ["2026", "2025"]);
    assert.match(result.initial.yearSelect, /<option value="2026" selected>/);
    assert.match(result.initial.proofreaderSelect, /<option value="nb" selected>Коля<\/option>/);
    assert.match(result.initial.proofreaderSelect, /value="vs"/);
    assert.match(result.initial.metricSwitch, /data-metric="words" data-active="true"/);
    assert.equal((result.initial.metricSwitch.match(/<button/g) || []).length, 3);
    assert.match(result.initial.yearChart, /<svg viewBox="0 0 1000 280"/);
    assert.match(result.initial.yearChart, /chart-line/);
    assert.ok((result.initial.yearChart.match(/class="chart-label"/g) || []).length === 3);
    const summary = smoke.text(result.initial.yearSummary);
    assert.match(summary, /Материалы 6/);
    assert.match(summary, /Общий объём 1400/);
    assert.match(summary, /Средний объём 233/);
    assert.match(summary, /Изменение \+50% по словам/);
    assert.match(smoke.text(result.count.yearSummary), /Изменение \+50% по материалам/);
    assert.match(smoke.text(result.average.yearSummary), /Изменение 0% по среднему/);
    assert.match(result.initial.yearFilters, /data-filter="section"/);
    assert.match(result.initial.yearFilters, /data-filter="layout"/);
    assert.match(result.initial.yearTeam, /data-proofreader="nb"/);
    assert.match(result.initial.yearTeam, /data-proofreader="vs"/);
    assert.ok(result.initial.yearMix.includes("mix-row"));
    assert.match(result.person.proofreaderSelect, /<option value="vs" selected>/);
    assert.match(smoke.text(result.person.yearSummary), /Материалы 4 Общий объём 250 Средний объём 63 Изменение \+100%/);
    assert.match(result.previous.yearSelect, /<option value="2025" selected>/);
    assert.match(smoke.text(result.previous.yearSummary), /Материалы 1 Общий объём 10 Средний объём 10 Изменение —/);
    const index = build.ledger.html();
    assert.match(index, /<iframe id="rawYearFrame"/);
    assert.match(index, /yearView\.show\(value\.slice\(5\)\)/);
    assert.match(index, /\.raw-panel\[data-view="year"\] > :not\(\.raw-head\):not\(\.raw-year\)/);
    assert.match(index, /\.then\(yearView\.restore\)/);
    assert.doesNotMatch(index, /location\.assign\(url\)/);
    const yearPage = build.ledger.yearHtml();
    assert.match(yearPage, /const embedded = new URLSearchParams\(location\.search\)\.has\("embed"\);/);
    assert.match(yearPage, /if \(embedded \|\| window\.top !== window\) globalThis\.__ONLINER_LEDGER_YEAR__\.start\(\);/);
    const direct = smoke.page({ search: "?year=2025", top: true });
    await smoke.flush();
    assert.deepEqual(direct.replaced, ["https://example.test/ledger/?year=2025"]);
    assert.equal(direct.get("yearSelect").innerHTML, "");
    assert.equal(direct.document.documentElement.dataset.embed, undefined);
    const bare = smoke.page({ top: true });
    assert.deepEqual(bare.replaced, ["https://example.test/ledger/"]);
    const embedded = smoke.page({ search: "?year=2025&embed=1" });
    await smoke.flush();
    assert.deepEqual(embedded.replaced, []);
    assert.equal(embedded.document.documentElement.dataset.embed, "");
    assert.equal(embedded.get("yearEmpty").hidden, false);
    const framed = smoke.page({ search: "?year=2025", top: false });
    assert.deepEqual(framed.replaced, []);
    assert.match(yearPage, /html\[data-embed\] \.year-head \.year-picker:first-child \{ display: none; \}/);
    console.log("ledger year smoke: ok");
  },
};

module.exports = smoke;

if (require.main === module) {
  smoke.run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
