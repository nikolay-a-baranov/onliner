const assert = require("node:assert/strict");

globalThis.location = { hostname: "www.onliner.by" };
globalThis.document = {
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
  console.log("markup table structure smoke: ok");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
