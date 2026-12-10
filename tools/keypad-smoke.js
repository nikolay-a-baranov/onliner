const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const root = path.join(__dirname, "..");
const moduleUrl = (file) => pathToFileURL(path.join(root, file)).href;

const fake = {
  node() {
    const listeners = {};
    const attributes = new Map();
    const node = {
      hidden: false,
      dataset: {},
      innerHTML: "",
      listeners,
      attributes,
      addEventListener(type, handler) {
        listeners[type] = handler;
      },
      removeEventListener(type) {
        delete listeners[type];
      },
      setAttribute(name, value) {
        attributes.set(name, String(value));
      },
      getAttribute(name) {
        return attributes.has(name) ? attributes.get(name) : null;
      },
      removeAttribute(name) {
        attributes.delete(name);
      },
      contains() {
        return true;
      },
      getBoundingClientRect() {
        return { height: 88 };
      },
      remove() {
        node.removed = true;
      },
      focus() {
        node.focused = (node.focused || 0) + 1;
      },
      blur() {
        node.blurred = (node.blurred || 0) + 1;
      },
    };
    return node;
  },
};

const run = async () => {
  const { keypad: layout } = await import(moduleUrl("src/runtime/keypad.js"));
  const { keypad } = await import(moduleUrl("src/core/surface/keypad.js"));
  const groups = layout.groups();
  const ids = layout.ids();
  assert.deepEqual(
    groups.map((group) => group.id),
    ["prep", "shift", "tokens", "chars", "markup", "search", "fields"],
  );
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 25);
  groups.forEach((group) => assert.ok(group.emoji, `${group.id} emoji`));
  ["google", "yandex", "gramota", "kinopoisk"].forEach((id) => {
    assert.ok(ids.includes(id), `search command ${id} must be present`);
  });
  ["chain", "reader", "mirror", "sanitize"].forEach((id) => {
    assert.ok(!ids.includes(id), `page command ${id} must stay out`);
  });
  groups.forEach((group) => {
    group.commands.forEach((value) => {
      assert.ok(value.title, `${value.id} title`);
      assert.ok(value.glyph || value.logo, `${value.id} media`);
    });
  });
  const source = fs.readFileSync(path.join(root, "src/actions.js"), "utf8");
  const block = source.slice(
    source.indexOf("const editorActions = {"),
    source.indexOf("const visualEditorActions"),
  );
  ids.forEach((id) => {
    const key = new RegExp(`^\\s*"?${id.replace(".", "\\.")}"?:`, "m");
    assert.ok(key.test(block), `${id} must be a registered action`);
  });
  global.document = { querySelectorAll: () => [] };
  const panel = keypad.view.panel({ groups, mode: "pad", theme: "light" });
  groups.forEach((group, index) => {
    assert.match(panel, new RegExp(`data-keypad-tab="${group.id}" aria-pressed="${index === 0}"`));
  });
  assert.match(panel, /data-keypad-marker="true"/);
  assert.match(panel, /data-keypad-close="true"/);
  assert.match(panel, /data-keypad-open="true"/);
  assert.match(panel, /data-emoji="keyboard"/);
  assert.match(panel, /data-keypad-group="tokens"[^>]* hidden/);
  assert.doesNotMatch(panel, /data-keypad-group="prep"[^>]* hidden/);
  assert.doesNotMatch(panel, /keypad-seg-label">Кейпад/);
  groups.forEach((group) => {
    assert.match(panel, new RegExp(`data-keypad-group="${group.id}"`));
  });
  assert.match(panel, /data-keypad-command="bold"/);
  assert.match(panel, /data-keypad-mode="pad" aria-pressed="true"/);
  assert.match(panel, /data-keypad-mode="system" aria-pressed="false"/);
  assert.match(panel, /data-emoji="new-moon"/);
  assert.match(keypad.view.panel({ groups, mode: "system", theme: "dark" }), /data-keypad-mode="system" aria-pressed="true"/);
  assert.match(keypad.view.panel({ groups, mode: "pad", theme: "dark" }), /data-emoji="full-moon"/);

  const head = fake.node();
  const body = fake.node();
  body.style = {};
  const documentElement = { style: { props: {}, setProperty(k, v) { this.props[k] = v; }, removeProperty(k) { delete this.props[k]; } } };
  const created = [];
  global.document = {
    body: { ...body, style: {}, appendChild(node) { created.push(node); } },
    head: { appendChild() {} },
    documentElement,
    getElementById: () => null,
    querySelectorAll: () => [],
    createElement: () => Object.assign(fake.node(), { style: {} }),
  };
  const viewport = { height: 800, offsetTop: 0, handlers: {}, addEventListener(type, fn) { this.handlers[type] = fn; }, removeEventListener() {} };
  global.window = { innerHeight: 800, visualViewport: viewport };
  const field = fake.node();
  field.setAttribute("inputmode", "url");
  const other = fake.node();
  const calls = [];
  const themes = [];
  const control = keypad.create({
    onTheme: (value) => themes.push(value),
    groups,
    run: (id) => {
      calls.push(id);
      return true;
    },
    fields: () => [field, other],
    host: global.document.body,
  });
  assert.equal(control.isOpen(), false);
  control.open();
  assert.equal(control.isOpen(), true);
  const node = created[0];
  assert.equal(node.id, "onliner-keypad");
  assert.equal(node.dataset.uiSurface, "toolbar");
  assert.equal(node.dataset.layout, "keypad");
  assert.equal(field.getAttribute("inputmode"), "none");
  assert.equal(other.getAttribute("inputmode"), "none");
  assert.equal(documentElement.style.props["--keypad-height"], "88px");
  const press = (dataset) => node.listeners.click({ target: { closest: () => ({ dataset }) } });
  press({ keypadCommand: "bold" });
  press({ keypadCommand: "dash" });
  assert.deepEqual(calls, ["bold", "dash"]);
  assert.equal(press({ keypadTab: "shift" }), true);
  assert.equal(press({ keypadTab: "missing" }), false);
  press({ keypadMode: "system" });
  assert.equal(node.dataset.keypadMode, "system");
  assert.equal(field.getAttribute("inputmode"), "url");
  assert.equal(other.getAttribute("inputmode"), null);
  assert.equal(field.focused, 1);
  press({ keypadMode: "pad" });
  assert.equal(node.dataset.keypadMode, "pad");
  assert.equal(field.getAttribute("inputmode"), "none");
  press({ keypadMode: "system" });
  viewport.height = 500;
  viewport.handlers.resize();
  assert.equal(node.dataset.keypadMode, "system");
  viewport.height = 800;
  viewport.handlers.resize();
  assert.equal(node.dataset.keypadMode, "pad");
  assert.equal(field.getAttribute("inputmode"), "none");
  const before = node.dataset.theme;
  const next = before === "dark" ? "light" : "dark";
  press({ keypadTheme: "true" });
  assert.equal(node.dataset.theme, next);
  assert.equal(themes.at(-1), next);
  press({ keypadClose: "true" });
  assert.equal(node.dataset.keypadCollapsed, "true");
  assert.equal(field.getAttribute("inputmode"), "url");
  press({ keypadOpen: "true" });
  assert.equal(node.dataset.keypadCollapsed, undefined);
  assert.equal(field.getAttribute("inputmode"), "none");
  control.close();
  assert.equal(control.isOpen(), false);
  assert.equal(field.getAttribute("inputmode"), "url");
  assert.equal(other.getAttribute("inputmode"), null);
  assert.equal(documentElement.style.props["--keypad-height"], undefined);
  let prevented = 0;
  node.listeners.pointerdown({ cancelable: true, preventDefault() { prevented += 1; } });
  node.listeners.mousedown({ cancelable: true, preventDefault() { prevented += 1; } });
  assert.equal(prevented, 2);
  assert.equal(control.toggle(), true);
  assert.equal(control.isOpen(), true);
  control.destroy();
  assert.equal(node.removed, true);
  const { build } = require("./build.js");
  const html = build.keypad.html();
  assert.match(html, /<script src="\.\.\/\.\.\/dist\/launchpad\.js"><\/script>/);
  assert.match(html, /<script src="keypad\.js"><\/script>/);
  assert.doesNotMatch(html, /keypad-toggle/);
  assert.match(html, /<textarea id="content"/);
  const script = build.keypad.script();
  assert.match(script, /onliner-keypad/);
  assert.match(script, /data-keypad-command/);
  assert.doesNotMatch(script, /^\s*import\s/m);
  assert.equal(build.keypad.output().endsWith(path.join("sandbox", "keypad")), true);
  console.log("keypad smoke ok");
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
