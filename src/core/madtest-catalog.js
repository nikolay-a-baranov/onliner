const key = {
  store: "madtest:catalog",
  watch: "__madtestCatalogInstalled",
};
const catalog = {
  accept(value) {
    const id = String(value?.id ?? "").trim();
    const externalId = String(value?.externalId ?? "").trim();
    if (!/^\d+$/.test(id)) return null;
    if (!/^[a-zA-Z0-9_-]{6,}$/.test(externalId)) return null;
    return { id, externalId };
  },
  parse(value) {
    const list = Array.isArray(value)
      ? value
      : value?.id !== undefined
        ? [value]
        : value?.items || value?.content || [];
    if (!Array.isArray(list)) return {};
    return list
      .map(catalog.accept)
      .filter(Boolean)
      .reduce((state, item) => ({ ...state, [item.externalId]: item.id }), {});
  },
  merge(prev, next) {
    return { ...(prev || {}), ...(next || {}) };
  },
  find(map, needle) {
    const value = String(needle || "").trim();
    if (!map || !value || !Object.hasOwn(map, value)) return "";
    return map[value];
  },
  read(storage = globalThis.localStorage) {
    try {
      const parsed = JSON.parse(storage.getItem(key.store) || "{}");
      return catalog.parse(
        Object.entries(parsed?.map || {}).map(([externalId, id]) => ({
          id,
          externalId,
        })),
      );
    } catch {
      return {};
    }
  },
  write(map, storage = globalThis.localStorage) {
    try {
      storage.setItem(key.store, JSON.stringify({ map, at: Date.now() }));
      return true;
    } catch {
      return false;
    }
  },
  learn(value, storage = globalThis.localStorage) {
    const next = catalog.parse(value);
    if (!Object.keys(next).length) return false;
    return catalog.write(catalog.merge(catalog.read(storage), next), storage);
  },
  edit(id) {
    return `https://madtest.ru/app/tests/${id}/main`;
  },
  origin(value) {
    try {
      const url = new URL(String(value || ""));
      const host = url.hostname.toLowerCase();
      if (url.protocol !== "https:") return "";
      if (host !== "onliner.by" && !host.endsWith(".onliner.by")) return "";
      return url.origin;
    } catch {
      return "";
    }
  },
  from(hash) {
    const raw = String(hash || "").match(/madtest-from=([^&]+)/)?.[1] || "";
    try {
      return catalog.origin(decodeURIComponent(raw));
    } catch {
      return "";
    }
  },
  target(externalId, known, from) {
    if (known) return catalog.edit(known);
    const value = String(externalId || "").trim();
    if (!value) return "https://madtest.ru/app/";
    const origin = catalog.origin(from);
    const parts = [
      `madtest-find=${encodeURIComponent(value)}`,
      origin ? `madtest-from=${encodeURIComponent(origin)}` : "",
    ].filter(Boolean);
    return `https://madtest.ru/app/#${parts.join("&")}`;
  },
  message(externalId, id) {
    return {
      type: "madtest-found",
      externalId: String(externalId || ""),
      id: String(id || ""),
    };
  },
  take(event, origin = "https://madtest.ru") {
    if (event?.origin !== origin) return null;
    if (event?.data?.type !== "madtest-found") return null;
    return catalog.accept(event.data);
  },
  url(value, origin = globalThis.location?.origin) {
    try {
      const url = new URL(String(value || ""), origin);
      return url.origin === origin && url.pathname === "/api/admin/tests";
    } catch {
      return false;
    }
  },
  method(input, init = {}) {
    const request = typeof Request === "function" && input instanceof Request;
    return String(init?.method || (request ? input.method : "GET")).toUpperCase();
  },
  watch() {
    if (window[key.watch]) return false;
    const original = window.fetch;
    if (typeof original !== "function") return false;
    window[key.watch] = true;
    window.fetch = async (input, init = {}) => {
      const response = await original(input, init);
      const request = typeof Request === "function" && input instanceof Request;
      const url = request ? input.url : String(input || "");
      if (!catalog.url(url) || catalog.method(input, init) !== "GET") return response;
      try {
        catalog.learn(await response.clone().json());
      } catch {}
      return response;
    };
    return true;
  },
};

export { catalog };
