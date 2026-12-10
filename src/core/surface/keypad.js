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
  gap: 6px;
  padding: 6px 8px calc(6px + env(safe-area-inset-bottom, 0px));
  border-radius: 12px 12px 0 0;
  touch-action: manipulation;
  -webkit-user-select: none;
  user-select: none;
  z-index: 999998;
}
#onliner-keypad[hidden] {
  display: none;
}
#onliner-keypad .keypad-head {
  display: flex;
  align-items: center;
  gap: 6px;
}
#onliner-keypad .keypad-tabs,
#onliner-keypad .keypad-keys {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}
#onliner-keypad .keypad-tabs::-webkit-scrollbar,
#onliner-keypad .keypad-keys::-webkit-scrollbar {
  display: none;
}
#onliner-keypad .keypad-tabs {
  flex: 1 1 auto;
}
#onliner-keypad .keypad-tab,
#onliner-keypad .keypad-tool {
  flex: 0 0 auto;
  min-height: 36px;
  padding: 0 10px;
  white-space: nowrap;
}
#onliner-keypad .keypad-tool {
  min-width: 36px;
}
#onliner-keypad .keypad-tab[aria-selected="true"],
#onliner-keypad .keypad-tool[aria-pressed="true"] {
  font-weight: 600;
}
#onliner-keypad .keypad-keys[hidden] {
  display: none;
}
#onliner-keypad .keypad-key {
  flex: 0 0 auto;
  min-width: 44px;
  min-height: 44px;
}
`;
const view = {
  escape(value) {
    return ui.controls.escape(value);
  },
  key(item) {
    return ui.controls.button({
      fluent: item.glyph,
      title: item.title,
      classes: "keypad-key",
      attrs: ` type="button" data-keypad-command="${view.escape(item.id)}" aria-label="${view.escape(item.title)}"`,
    });
  },
  keys(group, current) {
    const hidden = group.id === current ? "" : " hidden";
    return `<div class="keypad-keys" role="group" data-keypad-keys="${view.escape(group.id)}" aria-label="${view.escape(group.title)}"${hidden}>${group.commands.map(view.key).join("")}</div>`;
  },
  tab(group, current) {
    const selected = group.id === current;
    return `<button class="button keypad-tab" type="button" role="tab" data-keypad-tab="${view.escape(group.id)}" aria-selected="${selected}">${view.escape(group.title)}</button>`;
  },
  tools(system) {
    return [
      `<button class="button keypad-tool" type="button" data-keypad-system="true" aria-pressed="${Boolean(system)}" title="Системная клавиатура" aria-label="Системная клавиатура">Aa</button>`,
      '<button class="button keypad-tool" type="button" data-keypad-close="true" title="Скрыть" aria-label="Скрыть">&times;</button>',
    ].join("");
  },
  panel({ groups = [], current = "", system = false } = {}) {
    const tabs = groups.map((group) => view.tab(group, current)).join("");
    const head = `<div class="keypad-head"><div class="keypad-tabs" role="tablist">${tabs}</div>${view.tools(system)}</div>`;
    return `${head}${groups.map((group) => view.keys(group, current)).join("")}`;
  },
};
const keypad = {
  id: "onliner-keypad",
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
    host = document.body,
  } = {}) {
    const state = {
      panel: null,
      current: groups[0]?.id || "",
      system: false,
      saved: new Map(),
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
      sync() {
        if (!state.panel || state.panel.hidden) {
          document.documentElement.style.removeProperty("--keypad-height");
          return;
        }
        const height = Math.ceil(state.panel.getBoundingClientRect().height);
        document.documentElement.style.setProperty(
          "--keypad-height",
          `${height}px`,
        );
        document.body.style.paddingBottom = `${height}px`;
      },
      clear() {
        document.documentElement.style.removeProperty("--keypad-height");
        document.body.style.paddingBottom = "";
      },
    };
    const panel = {
      render() {
        if (!state.panel) return;
        state.panel.innerHTML = view.panel({
          groups,
          current: state.current,
          system: state.system,
        });
        ui.surface.sync(state.panel, {
          layout: "keypad",
          theme: theme(),
          surface: "toolbar",
        });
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
          return Boolean(run(target.dataset.keypadCommand));
        }
        if (target.dataset.keypadTab) {
          return control.tab(target.dataset.keypadTab);
        }
        if (target.dataset.keypadSystem) return control.system(!state.system);
        if (target.dataset.keypadClose) return control.close();
        return false;
      },
    };
    const control = {
      isOpen() {
        return Boolean(state.panel && !state.panel.hidden);
      },
      tab(id) {
        if (!groups.some((group) => group.id === id)) return false;
        state.current = id;
        panel.render();
        return true;
      },
      system(value) {
        state.system = Boolean(value);
        if (state.system) inputs.restore();
        else inputs.hide();
        panel.render();
        inputs.refocus();
        return state.system;
      },
      open() {
        style.ensure();
        const node = panel.build();
        node.hidden = false;
        panel.render();
        if (!state.system) inputs.hide();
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
        window.visualViewport?.removeEventListener("resize", layout.sync);
        state.panel?.remove();
        state.panel = null;
        return true;
      },
    };
    window.visualViewport?.addEventListener("resize", layout.sync);
    return control;
  },
};

export { keypad };
