import { keypad } from "../core/surface/keypad.js";
import { design } from "../core/surface/design.js";
import { syntax } from "../core/syntax.js";
import { cms } from "../core/cms.js";
import { keypad as layout } from "./keypad.js";

const css = `
#onliner-keypad-editor {
  position: fixed;
  left: 0;
  right: 0;
  top: calc(env(safe-area-inset-top, 0px) + var(--keypad-top, 0px));
  bottom: var(--keypad-bottom, 0px);
  z-index: 999997;
  box-sizing: border-box;
  display: flex;
  padding: 0 8px;
  background: #ffffff;
  color: #1c1c1e;
}
#onliner-keypad-editor[data-theme="dark"] {
  background: #1c1c1e;
  color: #f2f2f7;
}
#onliner-keypad-editor .keypad-editor-wrap {
  position: relative;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  border-radius: 12px;
  border: 1px solid color-mix(in srgb, currentColor 24%, transparent);
  background: color-mix(in srgb, currentColor 5%, transparent);
  overflow: hidden;
}
#onliner-keypad-editor textarea,
#onliner-keypad-editor .keypad-editor-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  margin: 0;
  padding: 12px;
  border: 0;
  font: 17px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: normal;
  white-space: pre-wrap;
  overflow-wrap: break-word;
  word-break: normal;
  tab-size: 8;
  overflow: auto;
  scrollbar-width: none;
}
#onliner-keypad-editor textarea::-webkit-scrollbar,
#onliner-keypad-editor .keypad-editor-layer::-webkit-scrollbar {
  display: none;
}
#onliner-keypad-editor textarea {
  z-index: 1;
  resize: none;
  outline: none;
  background: transparent;
  color: inherit;
  caret-color: currentColor;
  -webkit-tap-highlight-color: transparent;
}
#onliner-keypad-editor[data-highlight="on"] textarea {
  color: transparent;
  -webkit-text-fill-color: transparent;
}
#onliner-keypad-editor textarea::selection {
  background: rgba(120, 150, 210, 0.34);
}
#onliner-keypad-editor .keypad-editor-layer {
  z-index: 0;
  pointer-events: none;
  color: inherit;
}
#onliner-keypad-editor .keypad-editor-layer[data-trailing-line="true"]::after {
  content: "\\200b";
}
`;
const source = {
  field() {
    const element = document.getElementById("content");
    if (!element) return null;
    if (element.tagName !== "TEXTAREA") return null;
    return element;
  },
  read() {
    return String(source.field()?.value || "");
  },
  write(value) {
    const element = source.field();
    if (!element || element.value === value) return false;
    element.value = value;
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  },
};
const mark = {
  palette(theme = "dark") {
    return Object.entries(design.surface.syntax[theme] || {})
      .map(([kind, color]) => `--syntax-${kind}:${color};`)
      .join("");
  },
  fragment(tokens = []) {
    const fragment = document.createDocumentFragment();
    tokens.forEach(({ text, kind }) => {
      if (!kind) return fragment.appendChild(document.createTextNode(text));
      const node = document.createElement("span");
      syntax.token.apply(node, kind);
      node.textContent = text;
      fragment.appendChild(node);
    });
    return fragment;
  },
  sync() {
    state.frame = 0;
    if (!state.layer || !state.input || state.composing) return;
    const value = state.input.value;
    if (value !== state.source) {
      state.layer.replaceChildren(mark.fragment(syntax.tokenize(value)));
      state.layer.dataset.trailingLine = String(value.endsWith("\n"));
      state.source = value;
    }
    mark.scroll();
    state.root.dataset.highlight = "on";
  },
  queue() {
    if (state.frame) return;
    state.frame = window.requestAnimationFrame(mark.sync);
  },
  scroll() {
    if (!state.layer || !state.input) return;
    state.layer.scrollTop = state.input.scrollTop;
    state.layer.scrollLeft = state.input.scrollLeft;
  },
  theme(theme) {
    if (!state.root) return;
    state.root.dataset.theme = theme;
    state.layer.style.cssText = mark.palette(theme);
  },
};
const state = {
  root: null,
  input: null,
  layer: null,
  control: null,
  timer: 0,
  frame: 0,
  source: "",
  composing: false,
  restore: false,
};
const keypadHost = {
  id: "onliner-keypad-editor",
  isOpen() {
    return Boolean(state.root?.isConnected);
  },
  ensureStyle() {
    if (document.getElementById(`${keypadHost.id}-style`)) return;
    const node = document.createElement("style");
    node.id = `${keypadHost.id}-style`;
    node.textContent = css;
    document.head.appendChild(node);
  },
  flush() {
    if (state.timer) window.clearTimeout(state.timer);
    state.timer = 0;
    if (!state.input) return false;
    return source.write(state.input.value);
  },
  schedule() {
    if (state.timer) window.clearTimeout(state.timer);
    state.timer = window.setTimeout(keypadHost.flush, 0);
  },
  theme() {
    return keypad.theme.get("") || "dark";
  },
  launchpad() {
    return window.__ONLINER_LAUNCHPAD__ || null;
  },
  open({
    run = (id) => keypadHost.launchpad()?.runCommand(id),
    active = (id) => keypadHost.launchpad()?.command.active({ id }),
  } = {}) {
    if (keypadHost.isOpen()) return false;
    if (!source.field()) return false;
    cms.editor.syncToTextarea();
    state.restore = cms.editor.getMode() === "tmce";
    if (state.restore) cms.editor.html();
    keypadHost.ensureStyle();
    const root = document.createElement("div");
    root.id = keypadHost.id;
    const wrap = document.createElement("div");
    wrap.className = "keypad-editor-wrap";
    const layer = document.createElement("div");
    layer.className = "keypad-editor-layer";
    layer.setAttribute("aria-hidden", "true");
    const input = document.createElement("textarea");
    input.id = `${keypadHost.id}-input`;
    input.setAttribute("aria-label", "Текст вычитки");
    input.setAttribute("autocapitalize", "off");
    input.setAttribute("autocorrect", "off");
    input.spellcheck = false;
    input.value = source.read();
    input.addEventListener("input", keypadHost.schedule);
    input.addEventListener("input", mark.queue);
    input.addEventListener("scroll", mark.scroll);
    input.addEventListener("compositionstart", () => {
      state.composing = true;
      root.dataset.highlight = "off";
    });
    input.addEventListener("compositionend", () => {
      state.composing = false;
      mark.queue();
    });
    wrap.append(layer, input);
    root.appendChild(wrap);
    document.body.appendChild(root);
    state.root = root;
    state.input = input;
    state.layer = layer;
    state.source = "";
    mark.theme(keypadHost.theme());
    mark.sync();
    window.__ONLINER_KEYPAD_EDITOR__ = input;
    state.control = keypad.create({
      groups: layout.groups(),
      run,
      active,
      fields: () => input,
      theme: keypadHost.theme,
      onTheme: mark.theme,
      onCollapse: keypadHost.close,
      current: "chars",
    });
    state.control.open();
    input.focus();
    return true;
  },
  close() {
    if (!keypadHost.isOpen()) return false;
    keypadHost.flush();
    const control = state.control;
    state.control = null;
    window.__ONLINER_KEYPAD_EDITOR__ = null;
    if (state.frame) window.cancelAnimationFrame(state.frame);
    state.frame = 0;
    state.root.remove();
    state.root = null;
    state.input = null;
    state.layer = null;
    control?.destroy();
    if (state.restore) cms.editor.tmce({ click: true });
    state.restore = false;
    return true;
  },
  toggle(options = {}) {
    if (keypadHost.isOpen()) return keypadHost.close();
    return keypadHost.open(options);
  },
};

export { keypadHost };
