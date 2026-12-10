const assert = require("node:assert/strict");

globalThis.location = { hostname: "www.onliner.by" };
globalThis.document = {
  querySelector() {
    return null;
  },
  querySelectorAll() {
    return [];
  },
  createElement() {
    let html = "";
    return {
      set innerHTML(value) {
        html = value;
      },
      get value() {
        return html.replace(/<[^>]*>/g, "");
      },
    };
  },
};

const rows = (value) =>
  [...value.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((row) =>
    [...row[1].matchAll(/<t[dh]\b[^>]*>[\s\S]*?<\/t[dh]>/gi)].length,
  );

(async () => {
  const { markup } = await import("../src/pipe/markup.js");
  const input = [
    '<table border="0">',
    "<tbody>",
    "<tr><td></td><td>A</td><td>B</td></tr>",
    "<tr><td>X</td><td>1</td><td>2</td></tr>",
    "</tbody>",
    "</table>",
  ].join("\n");
  const output = markup.html.content(input);
  assert.deepEqual(rows(input), [3, 3]);
  assert.deepEqual(rows(output), [3, 3]);
  assert.match(output, /<th align="center"><\/th>/);
  assert.match(output, /<td>X<\/td>/);

  const malformed = [
    "<table>",
    "<tr><td>A</td><td>B</td></tr>",
    "<tr><td>X</td><td>1</td><td>2</td></tr>",
    "<tr><td>Y</td><td>3</td></tr>",
    "</table>",
  ].join("\n");
  const repaired = markup.html.content(malformed);
  assert.deepEqual(rows(repaired), [3, 3, 3]);
  assert.match(
    repaired,
    /<tr>\s*<th align="center"><\/th>\s*<th align="center"><strong>A<\/strong><\/th>/,
  );
  assert.match(repaired, /<td>Y<\/td>\s*<td align="center">3<\/td>\s*<td align="center"><\/td>/);

  const decimals = [
    "<table>",
    "<tr><td>Item</td><td>Price</td></tr>",
    "<tr><td>A</td><td>5,46</td></tr>",
    "<tr><td>B</td><td>4,8</td></tr>",
    "<tr><td>C</td><td>3</td></tr>",
    "</table>",
  ].join("\n");
  const aligned = markup.html.content(decimals);
  assert.match(aligned, /<td align="center">5,46<\/td>/);
  assert.match(aligned, /<td align="center">4,80<\/td>/);
  assert.match(aligned, /<td align="center">3,00<\/td>/);
  const prepare = (value) => markup.normalize.prepare(value);
  const keepsStrong = [
    [
      "<p>— Мы <strong>обязательно</strong> приедем, — сказал Иван.</p>",
      "<p><em>— Мы <strong>обязательно</strong> приедем,</em> — сказал Иван.</p>",
    ],
    [
      "<p>— Привет! — ответил <strong>Пётр</strong>.</p>",
      "<p><em>— Привет!</em> — ответил <strong>Пётр</strong>.</p>",
    ],
    [
      "<p><strong>— Вся реплика жирным.</strong></p>",
      "<p><em><strong>— Вся реплика жирным.</strong></em></p>",
    ],
    [
      "<p>— Раз <em>два</em> три, — сказал он.</p>",
      "<p><em>— Раз два три,</em> — сказал он.</p>",
    ],
    [
      "<p>— Раз, <strong>два, — сказал он, — три</strong> четыре.</p>",
      "<p><em>— Раз, два,</em> — сказал он, — <em>три четыре.</em></p>",
    ],
    [
      "<p>Он сказал, что <strong>обязательно</strong> приедет.</p>",
      "<p>Он сказал, что <strong>обязательно</strong> приедет.</p>",
    ],
  ];
  keepsStrong.forEach(([source, expected]) => {
    const result = prepare(source);
    assert.equal(result, expected, source);
    assert.equal(prepare(result), result, `idempotent: ${source}`);
  });
  assert.equal(
    prepare("<strong>Раз</strong> обычный <strong>три</strong>"),
    "<strong>Раз</strong> обычный <strong>три</strong>",
  );
  assert.equal(
    prepare("<strong>Раз</strong> <strong>два</strong>"),
    "<strong>Раз два</strong>",
  );
  assert.equal(prepare("<strong>Раз два</strong>"), "<strong>Раз два</strong>");
  const link = (text, url = "https://money.onliner.by/tag/rassledovanie-pro-edu") =>
    `<a href="${url}" target="_blank">${text}</a>`;
  const normalize = (value) => markup.normalize.run(value);
  const quotesInside = [
    [`«${link("Расследование про еду")}»`, link("«Расследование про еду»")],
    [
      `<p>Читайте «${link("Расследование")}», а ещё «${link("Второе", "https://a.onliner.by/y/")}».</p>`,
      `<p>Читайте ${link("«Расследование»")}, а ещё ${link("«Второе»", "https://a.onliner.by/y/")}.</p>`,
    ],
    [
      `<p>«${link("<strong>Жирное</strong>")}»</p>`,
      `<p>${link("«<strong>Жирное»</strong>")}</p>`,
    ],
  ];
  quotesInside.forEach(([source, expected]) => {
    const result = normalize(source);
    assert.equal(result, expected, source);
    assert.equal(normalize(result), result, `idempotent: ${source}`);
  });
  [
    `<p>«${link("Текст")} и ещё»</p>`,
    `<p>«${link("«Уже внутри»")}»</p>`,
    `<p>Он сказал ${link("Просто ссылка")} без кавычек.</p>`,
  ].forEach((source) => {
    assert.equal(normalize(source), source, source);
  });
  const { rich } = await import("../src/pipe/content.js");
  const { syntax } = await import("../src/core/syntax.js");
  const beforeAfter = (before, after) =>
    `[before-after]${JSON.stringify({
      before: { src: "https://content.onliner.by/news/1200x5616/a.jpg", caption: before },
      after: { src: "https://content.onliner.by/news/1200x5616/b.jpg", caption: after },
    })}[/before-after]`;
  const processed = rich(
    beforeAfter("Цена сырого картофеля в овощном отделе...", "...и готового в кулинарии"),
  );
  assert.ok(processed.startsWith("[before-after]"), processed);
  const body = processed.match(/\[before-after\]([\s\S]*?)\[\/before-after\]/)[1];
  const data = JSON.parse(body);
  assert.equal(data.before.caption, "Цена сырого картофеля в овощном отделе…");
  assert.equal(data.after.caption, "…и готового в кулинарии");
  assert.equal(data.before.src, "https://content.onliner.by/news/1200x5616/a.jpg");
  assert.equal(data.after.src, "https://content.onliner.by/news/1200x5616/b.jpg");
  assert.equal(rich(processed), processed, "before-after idempotent");
  assert.equal(syntax.shortcode.classify("before-after"), syntax.shortcode.classify("onliner-gallery"));
  assert.equal(syntax.shortcode.classify("before-after"), syntax.tag.classify("img"));
  const edgeCases = [
    ["<h2> Заголовок</h2>", "<h2>Заголовок</h2>"],
    ["<h2>\u00A0Заголовок</h2>", "<h2>Заголовок</h2>"],
    ["<h2>&nbsp;Заголовок</h2>", "<h2>Заголовок</h2>"],
    ["<h2><span style=\"x\"> </span>Заголовок</h2>", "<h2>Заголовок</h2>"],
    ["<h2><strong></strong> Заголовок</h2>", "<h2>Заголовок</h2>"],
    ["<h2><em><strong> Заголовок</strong></em></h2>", "<h2><em><strong>Заголовок</strong></em></h2>"],
    ["<h2><strong> Заголовок</strong> и ещё</h2>", "<h2><strong>Заголовок</strong> и ещё</h2>"],
    ["<ul>\n<li> Пункт</li>\n<li><span> </span>Второй</li>\n</ul>", "<ul>\n\t<li>Пункт</li>\n\t<li>Второй</li>\n</ul>"],
    ["<p><strong> Текст</strong> дальше</p>", "<strong>Текст</strong> дальше"],
  ];
  edgeCases.forEach(([source, expected]) => {
    const result = rich(source).split("<!--more-->")[0].trim();
    assert.equal(result, expected, source);
    assert.equal(rich(result).split("<!--more-->")[0].trim(), result, `idempotent: ${source}`);
  });
  [
    "<p>Он <strong>сказал </strong>это и <em>ушёл</em>.</p>",
    "<ul>\n\t<li>Пункт\n<ul>\n\t<li>Вложенный</li>\n</ul>\n</li>\n</ul>",
  ].forEach((source) => {
    const result = rich(source).split("<!--more-->")[0].trim();
    assert.ok(
      !/<(?:h[1-6]|li)\b[^>]*>(?:<[a-z][^>]*>)*[ \t\u00A0]/.test(result),
      result,
    );
    assert.ok(/сказал|Вложенный/.test(result), result);
  });
  const cleanRich = (source) => rich(source).split("<!--more-->")[0].trim();
  const noteCases = [
    [
      "<em>\u2014 \u041c\u043d\u0435 \u0431\u044b\u043b\u043e 19 \u043b\u0435\u0442 (\u0430 \u0412\u0438\u043a\u0442\u043e\u0440\u0443 33 \u2014 \u041f\u0440\u0438\u043c. Onl\u00EDner). \u041e\u0442\u043d\u043e\u0448\u0435\u043d\u0438\u044f \u043d\u0430\u0447\u0430\u043b\u0438\u0441\u044c.</em>",
      "\u043b\u0435\u0442 </em>(",
    ],
    [
      "<em>\u2014 \u041f\u0440\u0438\u0432\u0435\u0442, (\u043c\u0438\u0440 \u2014 \u041f\u0440\u0438\u043c. Onl\u00EDner) \u043f\u043e\u043a\u0430.</em>",
      "\u041f\u0440\u0438\u0432\u0435\u0442, </em>(",
    ],
  ];
  noteCases.forEach(([source, fragment]) => {
    const result = cleanRich(source);
    assert.ok(result.includes(fragment), result);
    assert.ok(!/<\/em> \(/.test(result), result);
    assert.equal(cleanRich(result), result, `idempotent: ${source}`);
  });
  [
    ["<p>\u041e\u043d \u0441\u043a\u0430\u0437\u0430\u043b <strong> </strong>\u0441\u043b\u043e\u0432\u043e.</p>", "\u041e\u043d \u0441\u043a\u0430\u0437\u0430\u043b \u0441\u043b\u043e\u0432\u043e."],
    ["<p>\u041e\u043d <strong> </strong> \u0441\u043a\u0430\u0437\u0430\u043b.</p>", "\u041e\u043d \u0441\u043a\u0430\u0437\u0430\u043b."],
    ["<p>10 000 \u0440\u0443\u0431.<span> </span>\u0442\u0443\u0442</p>", "10 000 \u0440\u0443\u0431\u043b\u0435\u0439 \u0442\u0443\u0442"],
  ].forEach(([source, expected]) => {
    const result = cleanRich(source);
    assert.equal(result.replace(/\u00A0/g, " "), expected, source);
    assert.equal(cleanRich(result), result, `idempotent: ${source}`);
  });
  assert.ok(
    cleanRich('<p><a href="https://a.by/x  y">\u0441\u0441\u044b\u043b\u043a\u0430</a></p>').includes("x  y"),
    "tag attributes keep their spaces",
  );
  assert.ok(
    /<ul>\n\t<li>/.test(cleanRich("<ul>\n<li>\u041e\u0434\u0438\u043d</li>\n</ul>")),
    "list indentation kept",
  );
  console.log("markup table structure smoke: ok");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
