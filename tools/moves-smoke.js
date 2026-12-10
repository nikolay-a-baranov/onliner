const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs
  .readFileSync(path.join(__dirname, "../src/actions/moves.js"), "utf8")
  .replace("export const createMoves", "const createMoves");
const context = { console };
vm.createContext(context);
vm.runInContext(`${source}\nthis.createMoves = createMoves;`, context);

const api = {
  block(value) {
    return { start: 0, end: value.length };
  },
  set(element, value) {
    element.value = value;
  },
  doneData(element, data) {
    element.selectionStart = data.start;
    element.selectionEnd = data.end;
    return true;
  },
};
Object.assign(api, context.createMoves(api));

const move = (value, start, end, step) => {
  const element = { value, selectionStart: start, selectionEnd: end };
  assert.equal(api.move(element, step), true);
  return element.value;
};

const blockedMove = (value, start, step) => {
  const element = { value, selectionStart: start, selectionEnd: start };
  assert.equal(api.move(element, step), false);
  assert.equal(element.value, value);
};

assert.equal(move("А, б, в.", 3, 3, 1), "А, в, б.");
assert.equal(move("А, б, в.", 3, 3, -1), "Б, а, в.");
assert.equal(move("А, б, в.", 3, 5, 1), "А, в, б.");
assert.equal(move("А, б в, г.", 3, 6, 1), "А, г, б в.");
assert.equal(move("А б в.", 2, 2, 1), "А в б.");
assert.equal(move("А: б; в.", 3, 3, 1), "А: в; б.");

const moveSelected = (value, word, step) => {
  const start = value.indexOf(word);
  const element = { value, selectionStart: start, selectionEnd: start + word.length };
  assert.equal(api.move(element, step), true);
  return [element.value, element.value.slice(element.selectionStart, element.selectionEnd)];
};
assert.deepEqual(moveSelected("Это (слово) и другое.", "Это", 1), ["Слово (это) и другое.", "это"]);
assert.deepEqual(moveSelected("Это (слово) и другое.", "и", -1), ["Это (и) слово другое.", "и"]);
assert.deepEqual(moveSelected("Он пришёл «рано», потом ушёл.", "рано", 1), ["Он пришёл «потом», рано ушёл.", "рано"]);
assert.deepEqual(moveSelected("Он сказал «привет мир» тут.", "привет", 1), ["Он сказал «мир привет» тут.", "привет"]);

const chain = ["В 2 раза, скорость а 100", "В 2 скорость раза, а 100", "В скорость 2 раза, а 100"];
let line = "в 2 раза, а скорость 100";
chain.forEach((expected) => {
  const [value, selected] = moveSelected(line, line.match(/[Сс]корость/)[0], -1);
  assert.equal(selected.toLowerCase(), "скорость");
  assert.equal(value, expected);
  line = value;
});
assert.deepEqual(moveSelected("Раз — два, три.", "два", -1), ["Два — раз, три.", "Два"]);
const blockedAt = (value, word, step) => {
  const start = value.indexOf(word);
  const element = { value, selectionStart: start, selectionEnd: start + word.length };
  assert.equal(api.move(element, step), false);
  assert.equal(element.value, value);
};
blockedAt("Кто пришёл? Он ушёл.", "Он", -1);
for (const space of ["\u00a0", "&nbsp;"]) {
  assert.deepEqual(
    moveSelected(`Он проехал 100${space}км за час.`, "км", -1),
    [`Он проехал км${space}100 за час.`, "км"],
  );
  assert.deepEqual(
    moveSelected(`Раз${space}— два три.`, "три", -1),
    [`Раз${space}— три два.`, "три"],
  );
  assert.deepEqual(
    moveSelected(`Раз${space}— два три.`, "Раз", 1),
    [`Два${space}— раз три.`, "раз"],
  );
}
assert.deepEqual(
  moveSelected("Он сказал. — Пока тут сейчас.", "сейчас", -1),
  ["Он сказал. — Пока сейчас тут.", "сейчас"],
);
assert.deepEqual(
  moveSelected("Он сказал. — Пока тут сейчас.", "Пока", 1),
  ["Он сказал. — Тут пока сейчас.", "пока"],
);
assert.deepEqual(
  moveSelected("—&nbsp;привет мир.", "мир", -1),
  ["—&nbsp;Мир привет.", "Мир"],
);
assert.deepEqual(
  moveSelected("<strong>— привет</strong> мир тут.", "тут", -1),
  ["<strong>— Привет</strong> тут мир.", "тут"],
);
blockedAt("Кто пришёл? Он ушёл.", "пришёл", 1);
blockedAt("Ура! Пошли домой.", "Ура", 1);
blockedAt("Он ждал… Потом ушёл.", "ждал", 1);
assert.deepEqual(
  moveSelected("Он крикнул ура! и убежал домой.", "убежал", -1),
  ["Он крикнул ура! убежал и домой.", "убежал"],
);
assert.deepEqual(moveSelected("Он пришёл «рано», потом ушёл.", "потом", -1), ["Он пришёл «потом» рано, ушёл.", "потом"]);

assert.equal(move("<li>first second</li>", 10, 10, -1), "<li>Second first</li>");
blockedMove("<ul><li>first</li><li>second</li></ul>", 24, -1);
blockedMove("<ul><li>first</li><li>second</li></ul>", 19, -1);

console.log("moves punctuation smoke: ok");
