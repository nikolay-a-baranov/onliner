const fs = require("node:fs");
const path = require("node:path");

const work = {
  repo: path.join(__dirname, ".."),
  dir: path.join(__dirname, "..", "docs", "work", "items"),
  index: path.join(__dirname, "..", "docs", "work", "INDEX.md"),
  status: ["proposed", "accepted", "in-progress", "blocked", "done", "dropped"],
  type: ["bug", "feature", "idea", "question", "debt"],
  area: {
    TXT: "Текст редактора",
    MED: "Медиа",
    LED: "Ledger и payroll",
    LPD: "Launchpad",
    VIS: "Режим «Визуальный»",
    PLT: "Платформа",
  },
  parse(name, source) {
    const match = String(source)
      .replace(/^\uFEFF/, "")
      .replace(/\r\n/g, "\n")
      .match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
    if (!match) return { name, fields: {}, body: "" };
    const fields = Object.fromEntries(
      match[1]
        .split("\n")
        .map((line) => line.match(/^([a-z]+):\s*(.*)$/))
        .filter(Boolean)
        .map((pair) => [pair[1], pair[2].trim()]),
    );
    return { name, fields, body: match[2].trim() };
  },
  problems(item) {
    const { name, fields } = item;
    const id = fields.id || "";
    const links = (fields.links || "").split(",").map((value) => value.trim()).filter(Boolean);
    return [
      !/^[A-Z]{3}-\d{3}$/.test(id) && `${name}: bad id`,
      !name.startsWith(`${id}-`) && `${name}: file name must start with id`,
      !work.area[id.slice(0, 3)] && `${name}: unknown area prefix`,
      fields.area !== id.slice(0, 3) && `${name}: area must equal id prefix`,
      !fields.title && `${name}: title is empty`,
      !work.type.includes(fields.type) && `${name}: bad type`,
      !work.status.includes(fields.status) && `${name}: bad status`,
      !/^\d{4}-\d{2}-\d{2}$/.test(fields.created || "") && `${name}: bad created`,
      ...links
        .filter((link) => !/^https?:\/\//.test(link) && !fs.existsSync(path.join(work.repo, link)))
        .map((link) => `${name}: missing link ${link}`),
    ].filter(Boolean);
  },
  duplicates(items) {
    const ids = items.map((item) => item.fields.id);
    return ids
      .filter((id, position) => ids.indexOf(id) !== position)
      .map((id) => `duplicate id ${id}`);
  },
  load() {
    return fs
      .readdirSync(work.dir)
      .filter((name) => name.endsWith(".md"))
      .sort()
      .map((name) => work.parse(name, fs.readFileSync(path.join(work.dir, name), "utf8")));
  },
  cell(value) {
    return String(value).replace(/\|/g, "\\|").replace(/</g, "&lt;");
  },
  table(items) {
    const row = (item) =>
      `| [${item.fields.id}](items/${item.name}) | ${item.fields.type} | ${item.fields.status} | ${work.cell(item.fields.title)} |`;
    return ["| ID | Тип | Статус | Название |", "| --- | --- | --- | --- |", ...items.map(row)].join("\n");
  },
  group(items, key, values, label) {
    return values
      .map((value) => [label(value), items.filter((item) => item.fields[key] === value)])
      .filter((pair) => pair[1].length)
      .map((pair) => `### ${pair[0]}\n\n${work.table(pair[1])}`)
      .join("\n\n");
  },
  render(items) {
    return [
      "# Реестр работы",
      "",
      "Сгенерировано командой `node tools/work.js`. Не править вручную: источник — файлы в `items/`.",
      "",
      "## По областям",
      "",
      work.group(items, "area", Object.keys(work.area), (code) => `${code} · ${work.area[code]}`),
      "",
      "## По типам",
      "",
      work.group(items, "type", work.type, (value) => value),
      "",
      "## По статусам",
      "",
      work.group(items, "status", work.status, (value) => value),
      "",
    ].join("\n");
  },
  report(items) {
    return [...items.flatMap(work.problems), ...work.duplicates(items)];
  },
  run(argv) {
    const items = work.load();
    const errors = work.report(items);
    const text = work.render(items);
    const current = fs.existsSync(work.index) ? fs.readFileSync(work.index, "utf8") : "";
    const stale = current !== text ? ["docs/work/INDEX.md is stale: run node tools/work.js"] : [];
    if (argv[0] === "check") {
      [...errors, ...stale].forEach((line) => console.error(line));
      return errors.length || stale.length ? 1 : 0;
    }
    if (errors.length) {
      errors.forEach((line) => console.error(line));
      return 1;
    }
    fs.writeFileSync(work.index, text, "utf8");
    console.log(`work: ${items.length} items, index written`);
    return 0;
  },
};

if (require.main === module) process.exitCode = work.run(process.argv.slice(2));

module.exports = work;
