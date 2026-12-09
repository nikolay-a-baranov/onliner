const app = {
  title: document.title,
  currentScope: null,
  modeStorageKey: "bookmarklet-mode",
  guideStyleStorageKey: "bookmarklet-guide-style",
  localBaseStorageKey: "bookmarklet-local-base",
  defaultLocalBase: "https://desktop-ih35ogb.local:5173",
  node: {
    sections() {
      return [...document.querySelectorAll("[data-scope-section]")];
    },
    links() {
      return [...document.querySelectorAll("[data-scope-link]")];
    },
    cards() {
      return [...document.querySelectorAll(".card")];
    },
    modeSwitch() {
      return document.querySelector("[data-mode-switch]");
    },
    ledgerButton() {
      return document.querySelector("[data-ledger-upload]");
    },
    ledgerFile() {
      return document.querySelector("[data-ledger-file]");
    },
  },
  guide: {
    allowed: ["plain", "sheet"],
    query() {
      const url = new URL(location.href);
      return (url.searchParams.get("guide") || "").trim().toLowerCase();
    },
    read() {
      const value =
        app.guide.query() ||
        localStorage.getItem(app.guideStyleStorageKey) ||
        "sheet";
      return app.guide.allowed.includes(value) ? value : "sheet";
    },
    apply(value) {
      if (value === "sheet") {
        document.body.setAttribute("data-guide-style", "sheet");
        return;
      }
      document.body.removeAttribute("data-guide-style");
    },
    bind() {
      const value = app.guide.read();
      localStorage.setItem(app.guideStyleStorageKey, value);
      app.guide.apply(value);
    },
  },
  platform: {
    apple() {
      const platform = navigator.platform || "";
      const agent = navigator.userAgent || "";
      return (
        /Mac|iPhone|iPad|iPod/.test(platform) ||
        /Mac|iPhone|iPad|iPod/.test(agent)
      );
    },
    bookmarkBarShortcut() {
      return app.platform.apple() ? "Cmd+Shift+B" : "Ctrl+Shift+B";
    },
    target(code = "") {
      const source = String(code || "");
      const quoted = source.match(/const u=["']([^"']+)["']/);
      if (quoted?.[1]) return quoted[1];
      const fallback = source.match(/const f=["']([^"']+)["']/);
      return fallback?.[1] || "";
    },
  },
  mode: {
    all: ["javascript", "github", "local"],
    fallback: "javascript",
    labels: {
      github: "GIT",
      javascript: "JAV",
      local: "LOC",
    },
    icon: {
      github: "assets/images/github.svg",
      javascript: "assets/images/javascript.svg",
      local: "assets/icons/fluent/code_20_regular.svg",
    },
    onGithubPages() {
      return /\.github\.io$/i.test(location.hostname);
    },
    localQuery() {
      const url = new URL(location.href);
      return (
        url.searchParams.get("local-base") ||
        url.searchParams.get("local") ||
        ""
      ).trim();
    },
    localLike(host = "") {
      return (
        host === "localhost" ||
        host === "127.0.0.1" ||
        /\.local$/i.test(host) ||
        /^10\./.test(host) ||
        /^192\.168\./.test(host) ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
      );
    },
    localOverride() {
      const current = app.mode.localQuery() ||
        localStorage.getItem(app.localBaseStorageKey) ||
        "";
      if (!current) return "";
      try {
        const base = current.includes("://")
          ? current
          : `${location.protocol}//${current}`;
        const url = new URL(base);
        localStorage.setItem(app.localBaseStorageKey, url.origin);
        return url.origin;
      } catch {
        return "";
      }
    },
    available() {
      if (app.mode.onGithubPages()) return ["github"];
      return app.mode.all;
    },
    preferred() {
      if (app.mode.onGithubPages()) return "github";
      if (app.mode.localLike(location.hostname)) return "local";
      if (app.mode.localOverride()) return "local";
      return app.mode.fallback;
    },
    read() {
      const preferred = app.mode.preferred();
      const value = localStorage.getItem(app.modeStorageKey) || "";
      if (!app.mode.available().includes(value)) return preferred;
      if (preferred === "github" && value !== "github") return preferred;
      return value;
    },
    save(value) {
      localStorage.setItem(app.modeStorageKey, value);
    },
    next(value) {
      const list = app.mode.available();
      const index = list.indexOf(value);
      return list[(index + 1) % list.length];
    },
    localBase() {
      const query = app.mode.localQuery();
      if (query) return app.mode.localOverride() || app.defaultLocalBase;
      if (app.mode.localLike(location.hostname)) return location.origin;
      const override = app.mode.localOverride();
      if (override) return override;
      return app.defaultLocalBase;
    },
    localBookmarkLabel() {
      try {
        const host = new URL(app.mode.localBase()).hostname;
        const name = host.replace(/\.local$/i, "").replace(/^desktop-/i, "");
        return name.toUpperCase() || app.mode.labels.local;
      } catch {
        return app.mode.labels.local;
      }
    },
    local(card) {
      const scriptPath = card.getAttribute("data-href-local-script") || "";
      if (!scriptPath) return "";
      const scriptUrl = `${app.mode.localBase()}${scriptPath}`;
      if (card.id === "launchpad") {
        return `javascript:(()=>{window.__ONLINER_LAUNCHPAD_RUNTIME__={mode:"developer"};const root=document.head||document.body||document.documentElement;const u="${scriptUrl}?t="+Date.now();const p=u.replace(/^https:\\/\\//i,"http://");const s=document.createElement("script");s.src=u;s.onerror=()=>{if(p!==u){const f=document.createElement("script");f.src=p;f.onerror=()=>alert("launchpad: "+u);root.append(f);return;}alert("launchpad: "+u)};root.append(s)})()`;
      }
      if (card.id === "launchpad") {
        return `javascript:(()=>{const root=document.head||document.body||document.documentElement;const u="${scriptUrl}?t="+Date.now();const p=u.replace(/^https:\\/\\//i,"http://");const s=document.createElement("script");s.src=u;s.onerror=()=>{if(p!==u){const f=document.createElement("script");f.src=p;f.onerror=()=>alert("🎛️: "+u);root.append(f);return;}alert("🎛️: "+u)};root.append(s)})()`;
      }
      return `javascript:(()=>{const root=document.head||document.body||document.documentElement;const u="${scriptUrl}?v="+Date.now();const p=u.replace(/^https:\\/\\//i,"http://");const s=document.createElement("script");s.src=u;s.onerror=()=>{if(p!==u){const f=document.createElement("script");f.src=p;f.onerror=()=>alert("📜: "+u);root.append(f);return;}alert("📜: "+u)};root.append(s)})()`;
    },
    title(value) {
      const card =
        app.node.cards().find((item) => item.id === "launchpad") ||
        app.node.cards()[0] ||
        null;
      if (!card) return "javascript:(...)";
      if (value === "javascript") return "javascript:(...)";
      if (value === "local") {
        const path = card.getAttribute("data-href-local-script") || "";
        return path ? `${app.mode.localBase()}${path}` : "javascript:(...)";
      }
      const target = app.platform.target(card.getAttribute("data-href-gh") || "");
      return target || "javascript:(...)";
    },
    href(card, mode) {
      if (mode === "local") return app.mode.local(card);
      const key = mode === "github" ? "data-href-gh" : "data-href-js";
      return card.getAttribute(key) || "";
    },
    render(value) {
      app.node.cards().forEach((card) => {
        const href = app.mode.href(card, value);
        if (href) card.setAttribute("href", href);
      });
      app.card.syncBookmarkLabels(value);
      app.card.syncTitle(value);
      const button = app.node.modeSwitch();
      if (!button) return;
      const next = app.mode.next(value);
      button.innerHTML = `<img class="mode-icon" src="${app.mode.icon[value]}" alt="${app.mode.labels[value]}" />`;
      button.setAttribute("data-mode", value);
      button.setAttribute("data-icon", value);
      button.setAttribute("title", app.mode.title(value));
      button.setAttribute("aria-label", button.getAttribute("title") || "");
    },
    toggle() {
      const current = app.mode.read();
      const next = app.mode.next(current);
      app.mode.save(next);
      app.mode.render(next);
    },
    bind() {
      app.mode.render(app.mode.read());
      const button = app.node.modeSwitch();
      if (!button) return;
      button.addEventListener("click", app.mode.toggle);
    },
  },
  scope: {
    get() {
      const string = location.hash.replace(/^#/, "").trim();
      if (!string) return "all";
      const known = new Set(
        app.node
          .sections()
          .map((section) => section.getAttribute("data-scope-section")),
      );
      return known.has(string) ? string : "all";
    },
    label(scope) {
      if (scope === "all") return "";
      const link = document.querySelector(`[data-scope-link="${scope}"]`);
      return link ? link.textContent.trim() : "";
    },
    render() {
      const scope = app.scope.get();
      let first = true;
      app.node.sections().forEach((section) => {
        const current = section.getAttribute("data-scope-section");
        const enabled = section.getAttribute("data-visible") !== "false";
        const visible = scope === "all" ? enabled : current === scope;
        section.hidden = !visible;
        if (visible && first) {
          section.setAttribute("data-first-visible", "true");
          first = false;
        } else {
          section.removeAttribute("data-first-visible");
        }
      });
      app.node.links().forEach((link) => {
        const current = link.getAttribute("data-scope-link");
        const visible = link.getAttribute("data-visible") !== "false";
        link.classList.toggle("current", current === scope);
        link.hidden = !visible && current !== scope;
      });
      const label = app.scope.label(scope);
      document.title = label ? `${label} · ${app.title}` : app.title;
      if (app.currentScope !== null && app.currentScope !== scope) {
        window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      }
      app.currentScope = scope;
    },
  },
  card: {
    launchpadTitle() {
      return `🎛️ Зажми ЛКМ, дотяни до панели закладок (под адресной строкой, если не видно, жмать ${app.platform.bookmarkBarShortcut()}) и отпусти`;
    },
    title(card, mode = app.mode.read()) {
      if (!card) return "";
      if (card.id === "launchpad") return app.card.launchpadTitle();
      if (mode === "javascript") return "javascript:(...)";
      if (mode === "local") {
        const path = card.getAttribute("data-href-local-script") || "";
        return path ? `${app.mode.localBase()}${path}` : "javascript:(...)";
      }
      const target = app.platform.target(card.getAttribute("data-href-gh") || "");
      return target || "javascript:(...)";
    },
    syncTitle(mode = app.mode.read()) {
      app.node.cards().forEach((card) => {
        const title = app.card.title(card, mode);
        if (!title) return;
        card.setAttribute("title", title);
      });
    },
    code(card) {
      const mode = card.getAttribute("data-copy") || "href";
      if (mode === "plain") {
        const code = card.getAttribute("data-code") || "";
        if (code.startsWith("javascript:")) return code;
      }
      const href = card.getAttribute("href") || "";
      return href.startsWith("javascript:") ? href : "";
    },
    bookmarkLabel(card, mode = app.mode.read()) {
      if (!card) return "";
      const label = card.getAttribute("data-bookmark-label") || card.id || "";
      if (card.id !== "launchpad") return label;
      const target = app.platform.target(app.mode.href(card, mode));
      try {
        const url = new URL(target);
        if (/\.github\.io$/i.test(url.hostname)) return label;
        if (url.hostname === "futro-s920.jackalope-smoot.ts.net") {
          const environment = {
            "8443": "STB",
            "8444": "DEV",
          }[url.port];
          if (environment) return `${label} ${environment}`;
        }
      } catch {}
      if (mode === "javascript") return [label, app.mode.labels.javascript].filter(Boolean).join(" ");
      if (mode === "local") return [label, app.mode.localBookmarkLabel()].filter(Boolean).join(" ");
      return label;
    },
    syncBookmarkLabel(card, mode = app.mode.read()) {
      const label = app.card.bookmarkLabel(card, mode);
      if (!card || !label) return;
      card.setAttribute("data-current-bookmark-label", label);
      card.setAttribute("aria-label", label);
      const text = card.querySelector(".card-drag-emoji");
      if (text) text.textContent = label;
      const image = card.querySelector("img[alt]");
      if (image) image.setAttribute("alt", label);
    },
    syncBookmarkLabels(mode = app.mode.read()) {
      app.node.cards().forEach((card) => {
        app.card.syncBookmarkLabel(card, mode);
      });
    },
    prepareDrag(event) {
      const card = event.currentTarget;
      const label = app.card.bookmarkLabel(card);
      if (!card || !label) return;
      app.card.syncBookmarkLabel(card);
      if (!card.hasAttribute("data-card-title")) {
        card.setAttribute("data-card-title", card.getAttribute("title") || "");
      }
      card.setAttribute("title", label);
      card.setAttribute("aria-label", label);
    },
    restoreDrag(event) {
      const card = event.currentTarget;
      if (!card) return;
      setTimeout(() => {
        card.removeAttribute("data-card-title");
        app.card.syncTitle();
      }, 0);
    },
    drag(event) {
      const card = event.currentTarget;
      const href = card.getAttribute("href") || "";
      const label = app.card.bookmarkLabel(card);
      app.card.prepareDrag(event);
      if (!href || !label || !event.dataTransfer) return;
      event.dataTransfer.effectAllowed = "copyLink";
      event.dataTransfer.setData("text/x-moz-url", `${href}\n${label}`);
    },
    async copy(string) {
      try {
        await navigator.clipboard.writeText(string);
        return true;
      } catch {
        const area = document.createElement("textarea");
        area.value = string;
        area.style.position = "fixed";
        area.style.left = "-9999px";
        area.style.top = "0";
        document.body.appendChild(area);
        area.focus();
        area.select();
        area.setSelectionRange(0, area.value.length);
        const done = document.execCommand("copy");
        area.remove();
        return done;
      }
    },
    async click(event) {
      event.preventDefault();
      const card = event.currentTarget;
      const code = app.card.code(card);
      if (!code) return;
      const done = await app.card.copy(code);
      const icon = card.innerHTML;
      const ok = card.getAttribute("data-ok-html") || "✅";
      const fail = card.getAttribute("data-fail-html") || "❌";
      card.innerHTML = done ? ok : fail;
      setTimeout(() => {
        card.innerHTML = icon;
      }, 700);
    },
    bind() {
      app.card.syncBookmarkLabels();
      app.card.syncTitle();
      app.node.cards().forEach((card) => {
        card.addEventListener("pointerdown", app.card.prepareDrag);
        card.addEventListener("mouseup", app.card.restoreDrag);
        card.addEventListener("dragstart", app.card.drag);
        card.addEventListener("dragend", app.card.restoreDrag);
        card.addEventListener("click", app.card.click);
      });
    },
  },
  ledger: {
    storageKey: "onliner-ledger-pending",
    open() {
      app.node.ledgerFile()?.click();
    },
    load(event) {
      const current = event.target.files?.[0];
      if (!current) return;
      current.text().then((content) => {
        sessionStorage.setItem(app.ledger.storageKey, content);
        location.assign("ledger/");
      }).catch((error) => alert(error.message));
    },
    bind() {
      app.node.ledgerButton()?.addEventListener("click", app.ledger.open);
      app.node.ledgerFile()?.addEventListener("change", app.ledger.load);
    },
  },
  run() {
    app.guide.bind();
    app.card.bind();
    app.mode.bind();
    app.ledger.bind();
    app.scope.render();
    window.addEventListener("hashchange", app.scope.render);
  },
};
app.run();
