const byId = {
  editor: {
    title: "Корректор",
    glyph: "Eraser Tool",
    close: "group",
  },
  reader: {
    title: "Чтение",
    glyph: "Glasses",
    close: "group",
  },
  keypad: {
    title: "Кейпад",
    glyph: "Keyboard",
    close: "group",
  },
  launchpad: {
    title: "Onlíner",
    logo: "onliner",
    close: "group",
  },
  capture: {
    title: "Capture",
    glyph: "Camera",
    close: "soft",
  },
  "capture.html": {
    title: "Скачать HTML",
    glyph: "Document Text Extract",
    close: "soft",
  },
  snapshot: {
    title: "Снимок HTML",
    glyph: "Screenshot",
    close: "soft",
  },
  diagnostics: {
    title: "Диагностика",
    glyph: "Heart Pulse",
    close: "stay",
  },
  mirror: {
    title: "Слойка",
    glyph: "Layer",
    close: "soft",
  },
  "project.home.onliner": {
    title: "Onlíner",
    logo: "onliner",
    close: "stay",
  },
  "project.home.wordpress": {
    title: "WordPress",
    logo: "wordpress",
    close: "stay",
  },
  "project.home.madtest": {
    title: "Madtest",
    logo: "madtest",
    close: "stay",
  },
  cleanup: {
    title: "Зачистка",
    glyph: "Broom",
    close: "stay",
  },
  strip: {
    title: "Стрипуха · Одним глазком",
    glyph: "Scan Text",
    close: "stay",
    disabled: true,
    sandbox: true,
  },
  audit: {
    title: "Аудит",
    glyph: "Predictions",
    close: "stay",
  },
  echo: {
    title: "Echo · Диагностика",
    glyph: "Autocorrect",
    close: "stay",
  },
  edits: {
    title: "Правки",
    glyph: "Line Horizontal 4 Search",
    close: "stay",
  },
  chain: {
    title: "Цепь",
    glyph: "Task List Square Sparkle",
    close: "stay",
  },
  nbsp: {
    title: "Пробел",
    glyph: "Spacebar",
    hotkeys: ["ArrowDown"],
    close: "stay",
  },
  comma: {
    title: "Запятая",
    glyph: "Comma",
    hotkeys: ["KeyC"],
    close: "stay",
  },
  colon: {
    title: "Двоеточие",
    glyph: "More Vertical",
    close: "stay",
  },
  dash: {
    title: "Тире",
    glyph: "Line Horizontal 1",
    hotkeys: ["Minus", "NumpadMinus"],
    close: "stay",
  },
  punct: {
    title: "Пунктуация",
    glyph: "Sine Wave Dots",
    hotkeys: ["Slash"],
    cycle: true,
    close: "stay",
  },
  quote: {
    title: "Кавычки",
    glyph: "Text Quote",
    hotkeys: ["Quote"],
    cycle: true,
    close: "stay",
  },
  brackets: {
    title: "Скобки",
    glyph: "Subtract Parentheses",
    hotkeys: ["KeyB"],
    cycle: true,
    close: "stay",
  },
  qswap: {
    title: "Реплика",
    glyph: "Text Quote Opening",
    close: "stay",
  },
  accent: {
    title: "Ударение",
    glyph: "Gavel",
    close: "stay",
  },
  symbol: {
    title: "Символы",
    glyph: "Symbols",
    hotkeys: ["KeyS"],
    cycle: true,
    close: "stay",
  },
  math: {
    title: "Матемша",
    glyph: "Math Symbols",
    hotkeys: ["KeyM"],
    cycle: true,
    close: "stay",
  },
  home: {
    title: "Старт",
    glyph: "Arrow Bounce",
    groupStay: true,
    close: "stay",
  },
  left: {
    title: "Влево",
    glyph: "Chevron Left",
    hotkeys: ["ArrowLeft"],
    groupStay: true,
    close: "stay",
  },
  right: {
    title: "Вправо",
    glyph: "Chevron Right",
    hotkeys: ["ArrowRight"],
    groupStay: true,
    close: "stay",
  },
  cursor: {
    title: "Курсор",
    glyph: "Cursor Click",
    groupStay: true,
    close: "stay",
  },
  "backspace": {
    title: "Слово",
    glyph: "Backspace",
    close: "stay",
  },
  undo: {
    title: "Отмена",
    glyph: "Arrow Undo",
    close: "stay",
  },
  capital: {
    title: "Заглавная",
    glyph: "Text Font Size",
    hotkeys: ["Backslash"],
    cycle: true,
    close: "stay",
  },
  token: {
    title: "Замена",
    glyph: "Molecule",
    hotkeys: ["ArrowUp", "Equal"],
    close: "stay",
  },
  number: {
    title: "Число",
    glyph: "Text Number Format",
    close: "stay",
  },
  abbr: {
    title: "Аббревиатура",
    glyph: "Arrow Autofit Width",
    close: "stay",
  },
  year: {
    title: "Год",
    glyph: "Calendar Arrow Repeat All",
    close: "stay",
  },
  branch: {
    title: "Варианты",
    glyph: "Branch Compare",
    close: "stay",
  },
  inflect: {
    title: "Падеж",
    glyph: "Branch Fork Hint",
    close: "stay",
  },
  block: {
    title: "Блок",
    glyph: "Code Block Edit",
    hotkeys: ["Period"],
    cycle: true,
    close: "stay",
  },
  inline: {
    title: "Инлайн",
    glyph: "Code",
    hotkeys: ["Comma"],
    cycle: true,
    close: "stay",
  },
  wrap: {
    title: "Обёртка",
    glyph: "Markdown",
    close: "stay",
  },
  separator: {
    title: "Разделитель",
    glyph: "Line Horizontal 1 Dash Dot Dash",
    hotkeys: ["KeyH"],
    groupStay: true,
    close: "stay",
  },
  italic: {
    title: "Курсив",
    glyph: "Text Italic",
    hotkeys: ["BracketRight"],
    groupStay: true,
    close: "stay",
  },
  bold: {
    title: "Жирный",
    glyph: "Text Bold",
    hotkeys: ["BracketLeft"],
    groupStay: true,
    close: "stay",
  },
  clear: {
    title: "Очистка",
    glyph: "Eraser Small",
    close: "stay",
  },
  note: {
    title: "Примечание",
    glyph: "Note",
    groupStay: true,
    close: "stay",
  },
  list: {
    title: "Список",
    glyph: "Text Bullet List Square",
    hotkeys: ["KeyL"],
    groupStay: true,
    close: "stay",
  },
  google: {
    title: "Google",
    logo: "google",
    hotkeys: ["KeyG"],
    close: "stay",
  },
  yandex: {
    title: "Yandex",
    logo: "yandex",
    close: "stay",
  },
  gramota: {
    title: "Грамота",
    logo: "gramota",
    hotkeys: ["KeyU"],
    close: "stay",
  },
  kinopoisk: {
    title: "Кинопоиск",
    logo: "kinopoisk",
    hotkeys: ["KeyR"],
    close: "stay",
  },
  scroll: {
    title: "Перемотка",
    glyph: "Dual Screen Update",
    close: "stay",
  },
  author: {
    title: "Журналист",
    glyph: "Calligraphy Pen",
    close: "group",
  },
  hack: {
    title: "Работаем",
    glyph: "Beaker",
    close: "group",
  },
  "content.mode": {
    title: "Content",
    close: "stay",
    states: {
      longread: {
        title: "Лонг",
        glyph: "News",
      },
      evergreen: {
        title: "Зелень (Содержание + Виджет)",
        glyph: "Tree Evergreen",
      },
      photoreport: {
        title: "Фоторепорт",
        glyph: "Camera Sparkles",
      },
    },
  },
  blockquote: {
    title: "Цитата",
    glyph: "Tooltip Quote",
    close: "stay",
  },
  more: {
    title: "Далее…",
    glyph: "TextBox More",
    close: "stay",
  },
  readmore: {
    title:
      "Читайте также",
    glyph: "Book Add",
    close: "stay",
  },
  catalog: {
    title: "Каталог",
    glyph: "Shopping Bag",
    close: "stay",
  },
  embed: {
    title: "Встройка",
    glyph: "Clipboard Image",
    hotkeys: ["KeyV"],
    close: "stay",
  },
  "telegram.video": {
    title: "Вставить видео",
    glyph: "Video Clip",
    close: "stay",
  },
  "telegram.video.extract": {
    title: "Видео",
    glyph: "Video Clip",
    close: "stay",
  },
  promo: {
    title: "Виджет зелени",
    glyph: "Food Grains",
    close: "stay",
  },
  evergreen: {
    title: "Зелень (Содержание + Виджет)",
    glyph: "Tree Evergreen",
    close: "stay",
  },
  "promo.vote": {
    title: "Правила голосования",
    glyph: "Vote",
    close: "stay",
  },
  photo: {
    title: "Фото",
    glyph: "Camera",
    close: "stay",
  },
  thumb: {
    title: "Миниатюра",
    glyph: "Image Border",
    close: "stay",
  },
  "media.image": {
    title: "Картинки",
    glyph: "Draw Image",
    close: "stay",
  },
  "media.wide": {
    title: "Шире/Уже",
    glyph: "Image Table",
    hotkeys: ["KeyW"],
    close: "stay",
  },
  "media.download": {
    title: "Скачать миниатюру",
    glyph: "Save Image",
    close: "stay",
  },
  "media.insert": {
    title: "Всов",
    glyph: "Image Sparkle",
    close: "stay",
  },
  "image.search": {
    title: "Поиск",
    glyph: "Image Globe",
    close: "stay",
  },
  "media.upload": {
    title: "Долив",
    glyph: "Image Add",
    close: "stay",
  },
  "media.gallery": {
    title: "Галерея",
    glyph: "Image Multiple",
    hotkeys: ["KeyG"],
    close: "stay",
  },
  video: {
    title: "Видео",
    glyph: "Video",
    close: "stay",
  },
  "footer.normalize": {
    title: "Зачистка",
    glyph: "Broom",
    close: "stay",
  },
  "author.cleanup": {
    title: "Зачистка",
    glyph: "Broom",
    close: "stay",
  },
  excerpt: {
    title: "Цитата",
    glyph: "Subtitles",
    close: "stay",
  },
  lead: {
    title: "Лид",
    glyph: "Slide Content",
    close: "stay",
  },
  titles: {
    title: "Заголовки",
    glyph: "Slide Text Title",
    close: "stay",
  },
  slug: {
    title: "Слаг",
    glyph: "Slide Link",
    close: "stay",
  },
  toc: {
    title: "Содержание",
    glyph: "Compass Northwest",
    close: "group",
  },
  large: {
    title: "Увеличение",
    glyph: "Resize Image",
    close: "stay",
  },
  resize: {
    title: "Увеличение",
    glyph: "Resize Image",
    close: "stay",
  },
  interview: {
    title: "Интервью",
    glyph: "Chat Multiple",
    close: "stay",
  },
  "image.caption": {
    title: "Подпись",
    glyph: "Image Alt Text",
    hotkeys: ["KeyT"],
    close: "stay",
  },
  "clipboard.link": {
    title: "Ссылка",
    glyph: "Clipboard Link",
    close: "stay",
  },
  "link.target": {
    title: "_blank",
    glyph: "Document Text Link",
    close: "stay",
  },
  "table.center": {
    title: "По центру",
    glyph: "Text Align Center",
    close: "stay",
  },
  wordpress: {
    title: "WordPress",
    logo: "wordpress",
    close: "group",
  },
  "madtest.find": {
    title: "Madtest",
    logo: "madtest",
    close: "group",
  },
  sanitize: {
    title: "Санация",
    glyph: "Sanitize",
    hotkeys: ["KeyQ"],
    close: "group",
  },
  login: {
    title: "Логин",
    glyph: "Lock Closed Key",
    close: "group",
  },
  whoami: {
    title: "Кто я?",
    glyph: "Person Info",
    close: "group",
  },
  plan: {
    title: "План",
    glyph: "Calendar Agenda",
    close: "group",
  },
  dump: {
    title: "Дамп",
    glyph: "Mail Inbox",
    close: "group",
  },
  diff: {
    title: "Дифф",
    glyph: "Scales",
    close: "group",
  },
  feedback: {
    title: "Косяк",
    glyph: "Bug",
    close: "stay",
  },
  proofread: {
    title: "Вычитка",
    glyph: "Send Person",
    close: "group",
  },
  widgets: {
    title: "Виджеты",
    glyph: "Puzzle Piece",
    close: "group",
  },
  filter: {
    title: "Фильтр",
    glyph: "Filter",
    close: "group",
  },
  report: {
    title: "Мои записи · Этот раздел",
    glyph: "Notepad Person",
    close: "group",
  },
  "report.sections": {
    title: "Мои записи · Все разделы",
    glyph: "Database Person",
    close: "soft",
  },
  "crawler.dataset.section": {
    title: "Все записи · Этот раздел",
    glyph: "Window Database",
    close: "soft",
  },
  "crawler.dataset": {
    title: "Все пользователи · Все разделы",
    glyph: "Task List Square Database",
    close: "soft",
  },
  "crawler.overlay.demo": {
    title: "Демо обхода",
    glyph: "Window Database",
    close: "soft",
    disabled: true,
    sandbox: true,
  },
  tags: {
    title: "Метки",
    glyph: "Tag Multiple",
    close: "group",
  },
  "crawler.tags": {
    title: "Метки",
    glyph: "Tag Search",
    close: "group",
  },
  "tags.normalize": {
    title: "Метки",
    glyph: "Tag Edit",
    close: "stay",
  },
  "tags.suggest": {
    title: "Подбор",
    glyph: "Tag Add",
    close: "stay",
  },
  clone: {
    title: "Клон",
    glyph: "Copy",
    close: "group",
  },
  madtest: {
    title: "Madtest",
    glyph: "",
    close: "group",
  },
  "madtest-find": {
    title: "Madtest Find",
    glyph: "",
    close: "stay",
  },
  "madtest-export": {
    title: "Madtest Export",
    glyph: "",
    close: "group",
  },
  "madtest-cleanup": {
    title: "Madtest Cleanup",
    glyph: "",
    close: "group",
  },
  "madtest-editor": {
    title: "Madtest Editor",
    glyph: "",
    close: "group",
  },
  prepare: {
    title: "Утро",
    glyph: "Calendar Settings",
    close: "group",
  },
  refresh: {
    title: "Свежак",
    glyph: "Calendar Arrow Repeat All",
    close: "group",
  },
  "params.date": {
    title: "Date",
    glyph: "Calendar Assistant",
    close: "stay",
  },
  "params.time": {
    title: "Время",
    close: "stay",
    states: {
      keep: {
        title: "Оставить",
        glyph: "Play Circle",
      },
      now: {
        title: "Поднять",
        glyph: "Chevron Circle Up",
      },
      eight: {
        title: "08:00",
        glyph: "Number Circle 8",
      },
      seven: {
        title: "07:00",
        glyph: "Number Circle 7",
      },
      custom: {
        title: "Другое",
        glyph: "More Circle",
      },
    },
  },
  "params.sticky": {
    title: "Лепка",
    close: "stay",
    states: {
      none: {
        title: "Не прилеплена",
        glyph: "Panel Top Gallery",
      },
      right: {
        title: "Прилепить справа",
        glyph: "Panel Right Contract",
      },
      left: {
        title: "Прилепить слева",
        glyph: "Panel Left Contract",
      },
    },
  },
  "params.updated": {
    title: "Обнова",
    close: "stay",
    states: {
      off: {
        title: "Не поднимать",
        glyph: "Square",
      },
      on: {
        title: "Поднять",
        glyph: "Arrow Square Up Right",
      },
    },
  },
  "params.visibility": {
    title: "Видимость",
    close: "stay",
    states: {
      public: {
        title: "Открыто",
        glyph: "People Community",
      },
      link: {
        title: "Доступно по ссылке",
        glyph: "Incognito",
      },
    },
  },
  "params.status": {
    title: "Статус",
    close: "stay",
    states: {
      published: {
        title: "Опубликовано",
        glyph: "Eye",
      },
      draft: {
        title: "Черновик",
        glyph: "Eye Off",
      },
    },
  },
  "params.mode": {
    title: "Запуск",
    close: "stay",
    states: {
      draft: {
        title: "Вырубить",
        glyph: "Power",
      },
      save: {
        title: "Сохранить",
        glyph: "Save",
      },
      publish: {
        title: "Опубликовать",
        glyph: "Rocket",
      },
      schedule: {
        title: "Запланировать",
        glyph: "Calendar Clock",
      },
      update: {
        title: "Обновить",
        glyph: "Arrow Sync",
      },
    },
  },
  "params.submit": {
    title: "Запуск",
    glyph: "Patch",
    close: "stay",
  },
  "submit.save": {
    title: "Сохранить",
    glyph: "Save",
    close: "stay",
  },
  "editorial.draft": {
    title: "Черновик",
    glyph: "Receipt Add",
    close: "soft",
  },
  "editorial.source": {
    title: "Источник",
    glyph: "Book Database",
    close: "soft",
  },
  "editorial.agent": {
    title: "ChatGPT",
    glyph: "Agents",
    close: "soft",
  },
  "editorial.archive": {
    title: "Проект",
    glyph: "Archive",
    close: "soft",
  },
  extractor: {
    title: "Экстрактор",
    glyph: "Document Text Extract",
    close: "soft",
  },
};
const list = {
  strings(value) {
    return Array.isArray(value) ? value : [];
  },
};
const behavior = {
  close(value = {}, meta = {}) {
    return String(value.close || meta.close || "group");
  },
  groupStay(value = {}, meta = {}, close = "") {
    if ("groupStay" in value) return Boolean(value.groupStay);
    if ("groupStay" in meta) return Boolean(meta.groupStay);
    return close === "stay";
  },
  build(value = {}, meta = {}) {
    const close = behavior.close(value, meta);
    return {
      close,
      groupStay: behavior.groupStay(value, meta, close),
    };
  },
};
const command = {
  separator(value) {
    return value?.type === "separator";
  },
  id(value) {
    if (command.separator(value)) return "";
    return String(value?.id || "");
  },
  toolId(value) {
    return String(value?.toolId || value?.id || "");
  },
  hotkeys(value = {}) {
    if (Array.isArray(value.hotkeys)) return value.hotkeys;
    if (value.hotkey) return [value.hotkey];
    return [];
  },
  access(value = {}) {
    return {
      users: list.strings(value.users),
      userIds: list.strings(value.userIds),
      roles: list.strings(value.roles),
    };
  },
  static(id, value = {}) {
    const meta = commands.meta(id);
    const currentBehavior = behavior.build(value, meta);
    return {
      id,
      toolId: String(value.toolId || id),
      title: String(value.title || meta.title || ""),
      subtitle: String(value.subtitle || meta.subtitle || ""),
      glyph: String(value.glyph || meta.glyph || ""),
      emoji: String(value.emoji || meta.emoji || ""),
      image: String(value.image || meta.image || ""),
      logo: String(value.logo || meta.logo || ""),
      favicon: String(value.favicon || meta.favicon || ""),
      faviconFallback: String(
        value.faviconFallback || meta.faviconFallback || "",
      ),
      close: currentBehavior.close,
      groupStay: currentBehavior.groupStay,
      cycle: Boolean(value.cycle ?? meta.cycle),
      disabled: Boolean(value.disabled ?? meta.disabled),
      sandbox: Boolean(value.sandbox ?? meta.sandbox),
      hotkeys: command.hotkeys(value).length
        ? command.hotkeys(value)
        : command.hotkeys(meta),
      states: value.states || meta.states || {},
      section: String(value.section || ""),
      scriptId: String(value.scriptId || meta.scriptId || ""),
    };
  },
  normalize(value) {
    if (command.separator(value)) {
      return {
        type: "separator",
        mode: String(value?.mode || ""),
        ...command.access(value),
      };
    }
    if (typeof value === "string") {
      return {
        ...command.static(value),
        ...command.access(),
      };
    }
    const id = String(value?.id || "");
    return {
      ...command.static(id, value || {}),
      ...command.access(value),
    };
  },
  allowed(value, user = "", role = "", userId = "") {
    const { users, userIds, roles } = command.access(value);
    if (!users.length && !userIds.length && !roles.length) return true;
    if (users.includes(user)) return true;
    if (userIds.includes(String(userId || ""))) return true;
    if (roles.includes(role)) return true;
    return false;
  },
  reason(value, user = "", role = "", userId = "") {
    const { users, userIds, roles } = command.access(value);
    if (!users.length && !userIds.length && !roles.length) return "";
    if (users.includes(user)) return "";
    if (userIds.includes(String(userId || ""))) return "";
    if (roles.includes(role)) return "";
    return [
      users.length ? "users" : "",
      userIds.length ? "userIds" : "",
      roles.length ? "roles" : "",
    ]
      .filter(Boolean)
      .join("|");
  },
  keyboardVisible(value, contextValue = {}) {
    const id = typeof value === "string"
      ? String(value || "")
      : command.toolId(value);
    if (
      contextValue.surface === "madtest" &&
      contextValue.madtestPage === "home"
    ) {
      return id === "madtest-find";
    }
    if (id === "madtest.find") return Boolean(contextValue.madtestImport);
    return true;
  },
};
export const commands = {
  byId,
  meta(id) {
    return commands.byId[String(id || "")] || {};
  },
  separator(value) {
    return command.separator(value);
  },
  id(value) {
    return command.id(value);
  },
  toolId(value) {
    return command.toolId(value);
  },
  hotkeys(value, contextValue = {}) {
    return command.hotkeys(command.normalize(value), contextValue);
  },
  access(value) {
    return command.access(value);
  },
  normalize(value) {
    return command.normalize(value);
  },
  allowed(value, user = "", role = "", userId = "") {
    return command.allowed(value, user, role, userId);
  },
  reason(value, user = "", role = "", userId = "") {
    return command.reason(value, user, role, userId);
  },
  keyboardVisible(value, contextValue = {}) {
    return command.keyboardVisible(value, contextValue);
  },
};
