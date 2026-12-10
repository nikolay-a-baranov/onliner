const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const run = async () => {
  const { markup } = await import("../src/editor/markup.js");
  const { createShared } = await import("../src/actions/shared.js");
  const { createMarkup } = await import("../src/actions/markup.js");
  const { createChars } = await import("../src/actions/chars.js");
  const { qswapText } = await import("../src/actions/qswap.js");
  const { createMoves } = await import("../src/actions/moves.js");
  const selected = "<em>До <strong>слова</strong> после</em>";
  assert.deepEqual(
    markup.clearEm({
      value: selected,
      start: selected.indexOf("<strong>"),
      end: selected.indexOf("</em>") + "</em>".length,
    }),
    {
      value: "<em>До </em><strong>слова</strong> после",
      start: 12,
      end: 40,
    },
  );
  const inner = "<em>До слова после</em>";
  const innerStart = inner.indexOf("слова");
  assert.deepEqual(
    markup.clearEm({
      value: inner,
      start: innerStart,
      end: innerStart + "слова".length,
    }),
    {
      value: "<em>До </em>слова<em> после</em>",
      start: 12,
      end: 17,
    },
  );
  assert.deepEqual(
    markup.clearEm({
      value: "До <em>раз</em> и <em>два</em>",
      start: 3,
      end: 3,
    }),
    {
      value: "До раз и два",
      start: 3,
      end: 3,
    },
  );
  const tail = "<em>До курсора и после</em>";
  const tailStart = tail.indexOf(" и после");
  assert.deepEqual(
    markup.clearEm({
      value: tail,
      start: tailStart,
      end: tailStart,
    }),
    {
      value: "<em>До курсора</em> и после",
      start: 19,
      end: 19,
    },
  );
  const strong = "<strong>Текст</strong>";
  assert.deepEqual(
    markup.strong({ value: strong, start: 0, end: strong.length }),
    { value: "Текст", start: 0, end: 5 },
  );
  const emphasized = "<em>Первый второй</em>";
  const emphasizedStart = emphasized.indexOf("второй");
  assert.deepEqual(
    markup.em({
      value: emphasized,
      start: emphasizedStart,
      end: emphasizedStart + "второй".length,
    }),
    { value: "Первый второй", start: 0, end: 13 },
  );
  const speech = "<em>—\u00A0Привет.</em>";
  assert.deepEqual(
    markup.em({ value: speech, start: 0, end: speech.length }),
    { value: "—\u00A0Привет.", start: 0, end: 9 },
  );
  const api = {};
  Object.assign(api, createShared(api));
  Object.assign(api, createMarkup(api));
  Object.assign(api, createChars(api));
  api.editor = { visual: () => false };
  for (const mode of ["cycle", "italic", "bold"]) {
    const seen = new Set();
    let state = { value: "<p>Слово тут</p>", start: 3, end: 12 };
    for (let step = 0; step < 8; step += 1) {
      state = api.markup.inlineText(state.value, { ...state, mode });
      assert.equal(/<(em|strong)>\s*<\1>/.test(state.value), false, state.value);
      seen.add(state.value);
    }
    assert.ok(seen.size <= 4, `${mode}: ${[...seen].join(" | ")}`);
  }
  const quoted = "Раз «слово» два";
  const quotedAt = quoted.indexOf("слово");
  assert.deepEqual(
    api.quotedRange(quoted, quotedAt, quotedAt + 5),
    { start: 4, end: 11, bodyStart: 5, bodyEnd: 10 },
  );
  assert.deepEqual(
    api.quotedRange(quoted, 4, 11),
    { start: 4, end: 11, bodyStart: 5, bodyEnd: 10 },
  );
  assert.equal(api.quotedRange("Раз слово", 4, 9), null);
  const nested = "«а „б“ в»";
  assert.deepEqual(api.quoted(nested, nested.indexOf("б")), {
    start: 3,
    end: 6,
    bodyStart: 4,
    bodyEnd: 5,
  });
  assert.equal(api.quoted(nested, nested.indexOf("в")).start, 0);
  assert.deepEqual(api.quotedRange(nested, 3, 6), {
    start: 3,
    end: 6,
    bodyStart: 4,
    bodyEnd: 5,
  });
  assert.deepEqual(api.quotedRange(nested, 4, 5), {
    start: 3,
    end: 6,
    bodyStart: 4,
    bodyEnd: 5,
  });
  const owners = new Map();
  [
    ["shared", createShared],
    ["chars", createChars],
    ["moves", createMoves],
    ["markup", createMarkup],
  ].forEach(([name, create]) => {
    Object.keys(create({})).forEach((key) => {
      owners.set(key, [...(owners.get(key) || []), name]);
    });
  });
  // action modules are merged into one api: a name defined twice silently drops one of them
  assert.deepEqual(
    [...owners].filter(([, list]) => list.length > 1),
    [["state", ["shared", "chars"]]],
  );
  const nb = "\u00a0";
  const swapCases = [
    [`—${nb}Привет, мир.`, "«Привет, мир»."],
    [`—${nb}Привет, — сказал он.`, "«Привет», — сказал он."],
    [`—${nb}Как дела? — спросил он.`, "«Как дела?» — спросил он."],
    [`—${nb}Привет! — сказал он.`, "«Привет!» — сказал он."],
    [`—${nb}Привет, — сказал он. Потом ушёл.`, "«Привет», — сказал он. Потом ушёл."],
    [`—${nb}Привет, — сказал он. —${nb}Как дела?`, `«Привет, — сказал он. —${nb}Как дела?»`],
    [`<p>—${nb}Привет, мир.</p>`, "<p>«Привет, мир».</p>"],
    [`<p>—${nb}Как дела? — спросил он.</p>`, "<p>«Как дела?» — спросил он.</p>"],
    [`<strong>—${nb}Привет, мир.</strong>`, "<strong>«Привет, мир».</strong>"],
    [`<em>—${nb}Привет,</em> — сказал он.`, "<em>«Привет»,</em> — сказал он."],
  ];
  swapCases.forEach(([dash, quote]) => {
    assert.equal(qswapText(dash, 1)?.text, quote, dash);
    const flat = (value) => String(value).replace(/\u00a0/g, " ");
    assert.equal(flat(qswapText(quote, 1)?.text), flat(dash), quote);
  });
  assert.equal(qswapText("—Привет, мир.", 1)?.text, "«Привет, мир».");
  assert.equal(qswapText("„Привет, мир“.", 1)?.text, `—${nb}Привет, мир.`);
  assert.equal(qswapText(`—${nb}Привет,${nb}— сказал он.`, 1)?.text, "«Привет», — сказал он.");
  assert.equal(qswapText("«Привет!» — сказал он. «Как дела?»", 1), null);
  api.set = (element, value) => {
    element.value = value;
  };
  api.done = (element, start) => {
    element.selectionStart = start;
    element.selectionEnd = start;
    return true;
  };
  const cycleList = (source, at) => {
    const element = { value: source, selectionStart: at, selectionEnd: at };
    return Array.from({ length: 4 }, () => {
      assert.equal(api.list(element), true);
      return element.value;
    });
  };
  const emList = "<ul>\n<li><em>сам;</em></li>\n<li><em> его обработка;</em></li>\n<li><em>упаковка;</em></li>\n</ul>";
  const emCycle = cycleList(emList, emList.indexOf("сам"));
  assert.equal(emCycle[0], "<ul>\n<li><em>Сам.</em></li>\n<li><em>Его обработка.</em></li>\n<li><em>Упаковка.</em></li>\n</ul>");
  assert.equal(emCycle[1], "<ul>\n<li><em>сам;</em></li>\n<li><em>его обработка;</em></li>\n<li><em>упаковка.</em></li>\n</ul>");
  assert.deepEqual([emCycle[2], emCycle[3]], [emCycle[0], emCycle[1]]);
  const plainList = "<ul><li>Раз</li><li>Два</li></ul>";
  const plainCycle = cycleList(plainList, plainList.indexOf("Раз"));
  assert.equal(plainCycle[0], "<ul><li>раз;</li><li>два.</li></ul>");
  assert.equal(plainCycle[1], "<ul><li>Раз.</li><li>Два.</li></ul>");
  assert.deepEqual([plainCycle[2], plainCycle[3]], [plainCycle[0], plainCycle[1]]);
  const listSource = "<ul><li>First</li><li>Second</li></ul>";
  api.editor = { visual: () => false };
  assert.equal(api.listActive({
    value: listSource,
    selectionStart: listSource.indexOf("Second"),
    selectionEnd: listSource.indexOf("Second"),
  }), true);
  assert.equal(api.listActive({
    value: `${listSource}\nOutside`,
    selectionStart: listSource.length + 1,
    selectionEnd: listSource.length + 1,
  }), false);
  const item = {};
  const list = { tagName: "UL", children: [item] };
  item.parentNode = list;
  const visualList = {
    selection: { getNode: () => ({}) },
    dom: { getParent: () => item },
  };
  api.editor = {
    visual: () => true,
    tiny: () => visualList,
  };
  assert.equal(api.listActive(null), true);
  const actionsSource = fs.readFileSync(
    path.join(__dirname, "../src/actions.js"),
    "utf8",
  );
  assert.match(
    actionsSource,
    /list: \(\) => active\.editor\(\(element\) => api\.listActive\(element\)\)/,
  );
  const clearSource = "<em>До слова после</em>";
  const clearStart = clearSource.indexOf("слова");
  const clearRange = {
    start: clearStart,
    end: clearStart + "слова".length,
    selected: true,
  };
  assert.deepEqual(
    api.markup.clear.present(clearSource, clearRange).map((item) => item.name),
    ["em"],
  );
  assert.deepEqual(api.markup.clear.clean(clearSource, clearRange, ["em"]), {
    value: "<em>До </em>слова<em> после</em>",
    start: 12,
    end: 17,
    selected: true,
  });
  const clearTail = "<em>До курсора и после</em>";
  const clearTailStart = clearTail.indexOf(" и после");
  assert.deepEqual(
    api.markup.clear.clean(
      clearTail,
      { start: clearTailStart, end: clearTail.length, selected: false },
      ["em"],
    ),
    {
      value: "<em>До курсора</em> и после",
      start: 19,
      end: 19,
      selected: false,
    },
  );
  const originalConfirm = global.confirm;
  global.confirm = () => true;
  api.set = (element, value) => {
    element.value = value;
  };
  api.done = (element, start, end = start) => {
    element.selectionStart = start;
    element.selectionEnd = end;
    return true;
  };
  const clearElement = {
    value: clearSource,
    selectionStart: clearRange.start,
    selectionEnd: clearRange.end,
  };
  assert.equal(api.markup.clear.run(clearElement), true);
  assert.deepEqual(clearElement, {
    value: "<em>До </em>слова<em> после</em>",
    selectionStart: 12,
    selectionEnd: 17,
  });
  if (originalConfirm === undefined) delete global.confirm;
  else global.confirm = originalConfirm;
  const calls = [];
  const visual = {
    queryCommandState: (name) => name === "Italic",
    selection: {
      getContent: () => "Текст",
      setContent: (value) => calls.push(["set", value]),
    },
    formatter: {
      apply: (name) => calls.push(["apply", name]),
      remove: (name) => calls.push(["remove", name]),
    },
    focus: () => calls.push(["focus"]),
    save: () => calls.push(["save"]),
  };
  assert.equal(api.markup.visualInlineSelection(visual, { mode: "italic" }), true);
  assert.deepEqual(calls, [["remove", "italic"], ["focus"], ["save"]]);
  console.log("editor markup smoke: ok");
};

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
