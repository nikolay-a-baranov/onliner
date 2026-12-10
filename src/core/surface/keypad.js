import { icon } from "./icon.js";
import { ui } from "./ui.js";

const css = `
#onliner-keypad.panel {
  position: fixed;
  inset: auto 0 0 0;
  width: auto;
  max-width: none;
  height: auto;
  margin: 0;
  transform: none;
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: var(--rail-gap) var(--rail-gap) calc(var(--rail-gap) + env(safe-area-inset-bottom, 0px));
  border: 0 !important;
  border-radius: 0;
  box-shadow: none !important;
  touch-action: none;
  overscroll-behavior: none;
  -webkit-user-select: none;
  user-select: none;
  z-index: 999998;
}
#onliner-keypad[hidden] {
  display: none;
}
#onliner-keypad[data-keypad-collapsed="true"] {
  inset: auto auto 0 0;
  background: transparent !important;
  pointer-events: none;
}
#onliner-keypad[data-keypad-collapsed="true"] .keypad-head > :not([data-keypad-marker]),
#onliner-keypad[data-keypad-collapsed="true"] .keypad-rows {
  display: none;
}
#onliner-keypad[data-keypad-collapsed="true"] [data-keypad-marker] {
  pointer-events: auto;
}
#onliner-keypad .keypad-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--rail-gap);
}
#onliner-keypad[data-keypad-mode="system"] {
  padding-bottom: var(--rail-gap);
}
#onliner-keypad .keypad-rows {
  display: grid;
  grid-template-rows: 1fr;
  opacity: 1;
  transition: grid-template-rows 280ms cubic-bezier(0.32, 0.72, 0, 1), opacity 200ms ease;
}
#onliner-keypad[data-keypad-mode="system"] .keypad-rows {
  grid-template-rows: 0fr;
  opacity: 0;
  pointer-events: none;
}
#onliner-keypad .keypad-scroll {
  display: flex;
  flex-direction: column;
  gap: var(--rail-gap);
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  padding-top: var(--rail-gap);
}
#onliner-keypad .keypad-cluster {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  width: auto;
  min-width: 0;
  box-sizing: border-box;
}
#onliner-keypad .keypad-tool {
  flex: 0 0 auto;
  width: var(--surface-toolbar-icon-box-size, 46px) !important;
  height: var(--surface-toolbar-icon-box-size, 46px) !important;
  min-width: 0 !important;
  min-height: 0 !important;
  max-width: none !important;
  padding: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
}
#onliner-keypad .keypad-tool[data-keypad-mode],
#onliner-keypad .keypad-tool[data-keypad-tab] {
  opacity: 0.62;
  transition: opacity 240ms ease;
}
#onliner-keypad .keypad-tool[aria-pressed="true"] {
  opacity: 1;
}
#onliner-keypad .keypad-tool .toolbar-icon,
#onliner-keypad .keypad-tool .emoji,
#onliner-keypad .keypad-tool img {
  width: 28px !important;
  height: 28px !important;
  min-width: 28px !important;
  min-height: 28px !important;
  max-width: 28px !important;
  flex-basis: 28px !important;
}
#onliner-keypad .keypad-tool,
#onliner-keypad .keypad-key {
  -webkit-tap-highlight-color: transparent;
  background: transparent !important;
  box-shadow: none !important;
  outline: none;
}
#onliner-keypad .keypad-tool::before,
#onliner-keypad .keypad-tool::after,
#onliner-keypad .keypad-key::before,
#onliner-keypad .keypad-key::after,
#onliner-keypad .keypad-tool .ui-icon-box::before,
#onliner-keypad .keypad-tool .ui-icon-box::after,
#onliner-keypad .keypad-key .ui-icon-box::before,
#onliner-keypad .keypad-key .ui-icon-box::after {
  content: none !important;
  display: none !important;
  background: none !important;
  animation: none !important;
}
#onliner-keypad .keypad-tool .ui-icon-box,
#onliner-keypad .keypad-key .ui-icon-box {
  background: transparent !important;
  animation: none !important;
  transition: none !important;
}
#onliner-keypad .keypad-tool img.toolbar-icon,
#onliner-keypad .keypad-key img.toolbar-icon {
  transition: none !important;
  animation: none !important;
  filter: var(--surface-glyph-filter) !important;
}
#onliner-keypad .keypad-tool[data-active="true"] img.toolbar-icon,
#onliner-keypad .keypad-key[data-active="true"] img.toolbar-icon {
  filter: brightness(0) invert(1) drop-shadow(0 0 4px rgba(255, 255, 255, 0.85)) !important;
}
#onliner-keypad[data-theme="light"] .keypad-tool[data-active="true"] img.toolbar-icon,
#onliner-keypad[data-theme="light"] .keypad-key[data-active="true"] img.toolbar-icon {
  filter: brightness(0) drop-shadow(0 0 4px rgba(0, 0, 0, 0.4)) !important;
}
#onliner-keypad .keypad-key[data-active="true"] .keypad-key-media,
#onliner-keypad .keypad-key[data-active="true"] .toolbar-icon {
  width: 22px !important;
  height: 22px !important;
}
#onliner-keypad .keypad-tabs-cluster {
  width: 100%;
}
#onliner-keypad .keypad-tabs-cluster .ui-group-body {
  width: 100%;
  justify-content: space-evenly;
  overflow-x: auto;
  scrollbar-width: none;
}
#onliner-keypad .keypad-tabs-cluster .ui-group-body::-webkit-scrollbar {
  display: none;
}
#onliner-keypad .keypad-scroll .keypad-cluster[hidden] {
  display: none;
}
#onliner-keypad .keypad-scroll .keypad-cluster[data-keypad-group] {
  width: 100%;
  animation: keypad-in 220ms ease;
}
#onliner-keypad .keypad-scroll .keypad-cluster[data-keypad-group] .ui-group-body {
  display: flex;
  width: 100%;
  min-width: 0;
  justify-content: flex-start;
  gap: 0;
  padding: 0;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-x;
}
#onliner-keypad .keypad-scroll .ui-group-body::-webkit-scrollbar {
  display: none;
}
#onliner-keypad .keypad-key {
  flex: 0 0 calc(100% / 7);
  width: calc(100% / 7) !important;
  min-width: 0 !important;
  max-width: none !important;
  height: 36px !important;
  min-height: 36px !important;
  padding: 0 !important;
  scroll-snap-align: start;
  scroll-snap-stop: always;
}
#onliner-keypad .keypad-key .ui-icon-box,
#onliner-keypad .keypad-key .ui-icon-content {
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
}
#onliner-keypad .keypad-key .toolbar-icon {
  width: 22px !important;
  height: 22px !important;
  max-width: 100% !important;
  flex-basis: auto !important;
}
@keyframes keypad-in {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  #onliner-keypad .keypad-rows,
  #onliner-keypad .keypad-scroll .keypad-cluster[data-keypad-group] {
    animation: none;
    transition: none;
  }
}
`;
const view = {
  escape(value) {
    return ui.controls.escape(value);
  },
  key(item) {
    const media = item.glyph
      ? { fluent: item.glyph }
      : { content: icon.logo(item.logo, item.title, "toolbar-logo") };
    return ui.controls.button({
      ...media,
      title: item.title,
      classes: "keypad-key",
      attrs: ` type="button" data-keypad-command="${view.escape(item.id)}" aria-label="${view.escape(item.title)}"`,
    });
  },
  cluster(content, attrs = "") {
    return ui.controls.cluster({
      content,
      group: { classes: "keypad-cluster", attrs },
    });
  },
  keys(group, current) {
    const hidden = group.id === current ? "" : " hidden";
    const attrs = ` role="group" data-keypad-group="${view.escape(group.id)}" aria-label="${view.escape(group.title)}"${hidden}`;
    return view.cluster(group.commands.map(view.key).join(""), attrs);
  },
  tool(item, active) {
    const attrs = ` type="button" data-keypad-${item.kind}="${view.escape(item.id)}" aria-pressed="${active}" aria-label="${view.escape(item.title)}" data-ui-selection-glow="true"${active ? ' data-active="true"' : ""}`;
    return ui.controls.button({
      ...(item.fluent ? { fluent: item.fluent } : { content: icon.emoji(item.emoji) }),
      title: item.title,
      classes: "keypad-tool",
      attrs,
    });
  },
  active(node, value) {
    if (value) node.setAttribute("data-active", "true");
    else node.removeAttribute("data-active");
    node.setAttribute("aria-pressed", String(value));
  },
  marker() {
    return ui.controls.marker({
      content: icon.emoji("keyboard"),
      stick: "",
      button: {
        classes: "keypad-tool",
        attrs: ' type="button" data-keypad-open="true" aria-label="Кейпад" title="Кейпад"',
      },
      group: { classes: "keypad-cluster", attrs: ' data-keypad-marker="true"' },
    });
  },
  modes(mode) {
    const items = [
      { id: "pad", kind: "mode", fluent: "Dialpad", title: "Кейпад" },
      { id: "system", kind: "mode", fluent: "Keyboard", title: "Клавиатура" },
    ];
    const keys = items.map((item) => view.tool(item, item.id === mode));
    return view.cluster(keys.join(""), ' data-keypad-modes="true"');
  },
  tabs(groups, current) {
    const keys = groups.map((group) =>
      view.tool(
        { id: group.id, kind: "tab", emoji: group.emoji, title: group.title },
        group.id === current,
      ),
    );
    return ui.controls.cluster({
      content: keys.join(""),
      group: { classes: "keypad-tabs-cluster", attrs: ' data-keypad-tabs="true"' },
    });
  },
  tools(theme = "light") {
    const mark = theme === "dark" ? "full-moon" : "new-moon";
    const buttons = [
      ui.controls.button({
        content: icon.emoji(mark),
        title: "Тема",
        action: "keypad-theme",
        classes: "keypad-tool",
        attrs: ' type="button" data-theme-icon="auto" data-keypad-theme="true" aria-label="Тема"',
      }),
      ui.controls.button({
        content: icon.emoji("cross-mark"),
        title: "Скрыть",
        action: "keypad-close",
        classes: "keypad-tool",
        attrs: ' type="button" data-keypad-close="true" aria-label="Скрыть"',
      }),
    ].join("");
    return view.cluster(buttons, ' data-keypad-tools="true"');
  },
  panel({ groups = [], mode = "pad", theme = "light", current = "" } = {}) {
    const active = current || groups[0]?.id || "";
    const head = `<div class="keypad-head">${view.marker()}${view.modes(mode)}${view.tools(theme)}</div>`;
    const keys = groups.map((group) => view.keys(group, active)).join("");
    const rows = `<div class="keypad-rows"><div class="keypad-scroll">${view.tabs(groups, active)}${keys}</div></div>`;
    return `${head}${rows}`;
  },
};
const saved = {
  key: "ui-panel-theme",
  get(fallback = "") {
    try {
      const value = JSON.parse(localStorage.getItem(saved.key) || "null");
      return value === "dark" || value === "light" ? value : fallback;
    } catch {
      return fallback;
    }
  },
  set(value) {
    try {
      localStorage.setItem(saved.key, JSON.stringify(value));
    } catch {
      return false;
    }
    return true;
  },
};
const surface = {
  sync(node, theme) {
    ui.surface.sync(node, { layout: "keypad", theme, surface: "toolbar" });
    node.dataset.uiFrame = "capsule";
    return node;
  },
};
const keypad = {
  id: "onliner-keypad",
  theme: saved,
  surface: surface.sync,
  styleId: "onliner-keypad-style",
  view,
  css() {
    return css;
  },
  create({
    groups = [],
    run = () => false,
    fields = () => [],
    theme = () => "light",
    onTheme = () => {},
    host = document.body,
    current = "",
    active = () => false,
  } = {}) {
    const state = {
      panel: null,
      mode: "pad",
      collapsed: false,
      current: groups.some((group) => group.id === current)
        ? current
        : groups[0]?.id || "",
      keyboard: false,
      observer: null,
      saved: new Map(),
      marking: false,
    };
    const marks = {
      events: ["selectionchange", "input", "keyup"],
      sync() {
        state.panel?.querySelectorAll?.("[data-keypad-command]").forEach((node) => {
          const on = Boolean(active(node.dataset.keypadCommand));
          if (on) node.setAttribute("data-active", "true");
          else node.removeAttribute("data-active");
        });
      },
      bind() {
        if (state.marking || typeof document.addEventListener !== "function") return;
        state.marking = true;
        marks.events.forEach((name) => document.addEventListener(name, marks.sync, true));
      },
      unbind() {
        if (!state.marking) return;
        state.marking = false;
        marks.events.forEach((name) => document.removeEventListener?.(name, marks.sync, true));
      },
    };
    const style = {
      ensure() {
        if (document.getElementById(keypad.styleId)) return;
        const node = document.createElement("style");
        node.id = keypad.styleId;
        node.textContent = css;
        document.head.appendChild(node);
      },
    };
    const inputs = {
      list() {
        return [].concat(fields() || []).filter(Boolean);
      },
      hide() {
        inputs.list().forEach((element) => {
          if (!state.saved.has(element)) {
            state.saved.set(element, element.getAttribute("inputmode"));
          }
          element.setAttribute("inputmode", "none");
        });
      },
      restore() {
        state.saved.forEach((value, element) => {
          if (value === null) element.removeAttribute("inputmode");
          else element.setAttribute("inputmode", value);
        });
        state.saved.clear();
      },
      refocus() {
        const element = inputs.list()[0];
        if (!element || typeof element.focus !== "function") return;
        element.blur();
        element.focus();
      },
    };
    const layout = {
      raised() {
        const viewport = window.visualViewport;
        if (!viewport) return 0;
        return Math.max(
          0,
          Math.round(window.innerHeight - viewport.height - viewport.offsetTop),
        );
      },
      watch() {
        if (state.collapsed || state.mode !== "system") {
          state.keyboard = false;
          return;
        }
        if (layout.raised() > 80) {
          state.keyboard = true;
          return;
        }
        if (!state.keyboard) return;
        state.keyboard = false;
        control.mode("pad");
      },
      sync() {
        if (!state.panel || state.panel.hidden) {
          document.documentElement.style.removeProperty("--keypad-height");
          return;
        }
        layout.watch();
        const viewport = window.visualViewport;
        const lift =
          state.mode === "system" && viewport
            ? Math.max(
                0,
                Math.round(
                  window.innerHeight - viewport.height - viewport.offsetTop,
                ),
              )
            : 0;
        state.panel.style.bottom = `${lift}px`;
        const height = Math.ceil(state.panel.getBoundingClientRect().height);
        document.documentElement.style.setProperty(
          "--keypad-height",
          `${height}px`,
        );
        document.body.style.paddingBottom = `${height + lift}px`;
      },
      clear() {
        document.documentElement.style.removeProperty("--keypad-height");
        document.body.style.paddingBottom = "";
      },
    };
    const panel = {
      theme() {
        return state.panel?.dataset.theme || theme();
      },
      render() {
        if (!state.panel) return;
        state.panel.innerHTML = view.panel({
          groups,
          mode: state.mode,
          current: state.current,
          theme: panel.theme(),
        });
        surface.sync(state.panel, panel.theme());
        layout.sync();
      },
      build() {
        if (state.panel) return state.panel;
        const node = document.createElement("div");
        node.id = keypad.id;
        node.className = "panel keypad-panel";
        node.hidden = true;
        node.setAttribute("role", "toolbar");
        node.setAttribute("aria-label", "Клавиатура вычитки");
        node.addEventListener("pointerdown", panel.hold);
        node.addEventListener("mousedown", panel.hold);
        node.addEventListener("click", panel.click);
        host.appendChild(node);
        state.panel = node;
        panel.render();
        return node;
      },
      hold(event) {
        if (event.cancelable) event.preventDefault();
      },
      click(event) {
        const target = event.target?.closest?.("button");
        if (!target || !state.panel?.contains(target)) return false;
        if (target.dataset.keypadCommand) {
          const done = Boolean(run(target.dataset.keypadCommand));
          marks.sync();
          return done;
        }
        if (target.dataset.keypadTheme) return Boolean(control.theme());
        if (target.dataset.keypadTab) {
          return control.tab(target.dataset.keypadTab);
        }
        if (target.dataset.keypadMode) {
          return control.mode(target.dataset.keypadMode);
        }
        if (target.dataset.keypadOpen) return control.expand();
        if (target.dataset.keypadClose) return control.collapse();
        return false;
      },
    };
    const control = {
      isOpen() {
        return Boolean(state.panel && !state.panel.hidden);
      },
      theme() {
        if (!state.panel) return "";
        const next = panel.theme() === "dark" ? "light" : "dark";
        state.panel.dataset.theme = next;
        saved.set(next);
        panel.render();
        onTheme(next);
        return next;
      },
      collapse() {
        if (!state.panel || state.collapsed) return false;
        state.collapsed = true;
        state.panel.dataset.keypadCollapsed = "true";
        inputs.restore();
        layout.sync();
        return true;
      },
      expand() {
        if (!state.panel || !state.collapsed) return false;
        state.collapsed = false;
        delete state.panel.dataset.keypadCollapsed;
        if (state.mode === "pad") inputs.hide();
        layout.sync();
        inputs.refocus();
        return true;
      },
      tab(id) {
        const index = groups.findIndex((group) => group.id === id);
        if (index < 0) return false;
        state.current = id;
        const root = state.panel;
        root?.querySelectorAll?.("[data-keypad-group]").forEach((node) => {
          node.hidden = node.dataset.keypadGroup !== id;
        });
        root?.querySelectorAll?.("[data-keypad-tab]").forEach((node) => {
          view.active(node, node.dataset.keypadTab === id);
        });
        return true;
      },
      mode(value) {
        const next = value === "system" ? "system" : "pad";
        state.mode = next;
        if (state.panel) state.panel.dataset.keypadMode = next;
        if (next === "system") inputs.restore();
        else inputs.hide();
        state.panel?.querySelectorAll?.("[data-keypad-mode]").forEach((node) => {
          view.active(node, node.dataset.keypadMode === next);
        });
        inputs.refocus();
        return next;
      },
      open() {
        style.ensure();
        marks.bind();
        const node = panel.build();
        node.hidden = false;
        node.dataset.keypadMode = state.mode;
        if (!state.observer && typeof ResizeObserver === "function") {
          state.observer = new ResizeObserver(layout.sync);
          state.observer.observe(node);
        }
        panel.render();
        marks.sync();
        if (state.mode === "pad") inputs.hide();
        return true;
      },
      close() {
        if (!state.panel) return false;
        state.panel.hidden = true;
        inputs.restore();
        layout.clear();
        return true;
      },
      toggle() {
        return control.isOpen() ? control.close() : control.open();
      },
      destroy() {
        control.close();
        marks.unbind();
        window.visualViewport?.removeEventListener("resize", layout.sync);
        window.visualViewport?.removeEventListener("scroll", layout.sync);
        state.observer?.disconnect();
        state.observer = null;
        state.panel?.remove();
        state.panel = null;
        return true;
      },
    };
    window.visualViewport?.addEventListener("resize", layout.sync);
    window.visualViewport?.addEventListener("scroll", layout.sync);
    return control;
  },
};

export { keypad };
