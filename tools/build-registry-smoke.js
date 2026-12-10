const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { build } = require("./build.js");

const smoke = {
  fixture(file) {
    return path.join(__dirname, "fixtures", "build-registry", file);
  },
  run() {
    const entry = smoke.fixture("entry.js");
    const context = {};
    vm.runInNewContext(build.registry.bundle(entry), context);
    assert.equal(context.__BUILD_REGISTRY_RESULT__.loads, 1);
    assert.equal(context.__BUILD_REGISTRY_RESULT__.singleton, true);
    assert.equal(
      context.__BUILD_REGISTRY_RESULT__.order,
      "shared,first,consumer,second",
    );
    const stats = build.registry.stats.get(path.resolve(entry));
    assert.equal(stats.emitted, stats.unique);
    assert.equal(stats.unique, 5);
    const storefront = build.primary({
      id: "launchpad",
      hrefGh: "javascript:void 0",
      title: "Launchpad",
      label: "Launchpad",
      bookmarkLabel: "Launchpad",
      ok: "",
      fail: "",
      copy: "href",
      hrefJs: "javascript:void 0",
      distPath: "dist",
      code: "",
      icon: "icon",
    });
    assert.match(storefront, /data-ledger-file/);
    assert.match(storefront, /data-ledger-upload/);
    assert.match(storefront, /title="Дашборд" aria-label="Дашборд"/);
    assert.doesNotMatch(storefront, /Worker Bootstrap/);
    assert.ok(storefront.indexOf("launchpad-primary-guides") < storefront.indexOf("ledger-upload"));
    const ledger = build.ledger.html();
    const ledgerYear = build.ledger.yearHtml();
    assert.match(ledgerYear, /<title>Год · Onlíner<\/title>/);
    assert.match(ledgerYear, /id="yearFiles"[^>]*multiple/);
    assert.match(ledgerYear, /class="upload-control"[^>]*data-ui-availability="deferred"/);
    assert.match(ledgerYear, /\.year-head \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
    assert.match(ledgerYear, /\.year-head select, \.year-head select:hover, \.year-head select:focus, \.year-head select:focus-visible \{ border-color: transparent;/);
    assert.match(ledgerYear, /Math\.abs\(rounded\) < 10000 \? String\(rounded\) : number\.format\(rounded\)/);
    assert.match(ledgerYear, /\.replace\("\.", ""\)\.slice\(0, 3\)/);
    assert.match(ledgerYear, /\.panel-head \{ min-height: 24px;[^}]*margin: 0 2px 9px;/);
    assert.match(ledgerYear, /\.raw-filter-cluster \{[^}]*gap: 4px;[^}]*padding: 2px 4px;[^}]*var\(--surface-analytics-cluster-background\)/);
    assert.match(ledgerYear, /\.analytics-surface \{ font-size: 14px; font-weight: 400; \}/);
    assert.doesNotMatch(ledgerYear, /\.filter-cluster \{/);
    assert.match(ledgerYear, /\.raw-control \{ min-height: var\(--surface-analytics-control-height\);/);
    assert.match(ledgerYear, /const property = direction === "out" \? "--surface-analytics-cluster-motion-out-easing" : "--surface-analytics-cluster-motion-in-easing"/);
    assert.match(ledgerYear, /motion\.render\(byId\("yearFilters"\), clusters\.join\(""\), transition\)/);
    assert.match(ledgerYear, /data-filter-cluster="\$\{type\}"/);
    assert.match(ledgerYear, /render\.all\(active \? "reset" : ""\)/);
    assert.match(ledgerYear, /render\.all\("reset"\)/);
    assert.match(ledgerYear, /class="raw-filter-title"><button type="button" class="raw-filter-title-action" id="yearFilterReset"/);
    assert.match(ledgerYear, /id="yearFilterReset" data-reset-filters data-active="false"/);
    assert.match(ledgerYear, /byId\("yearFilterReset"\)\.dataset\.active = String\(Object\.values\(state\.filters\)\.some\(Boolean\)\)/);
    assert.doesNotMatch(ledgerYear, /class="reset-button"/);
    assert.match(ledgerYear, /\.team-card \{[^}]*display: block;/);
    assert.match(ledgerYear, /\.team-card\[data-active="true"\] \{[^}]*background: var\(--surface-analytics-cluster-background\); box-shadow: none;/);
    assert.match(ledgerYear, /\.team-card-head \{[^}]*grid-template-columns: minmax\(0, 1fr\) auto;/);
    assert.match(ledgerYear, /\.team-total \{[^}]*text-align: right; white-space: nowrap;/);
    assert.match(ledgerYear, /\.sparkline \{ width: calc\(100% \+ 28px\);[^}]*margin: 10px -14px 0;/);
    assert.match(ledgerYear, /const available = series\.filter\(\(month\) => month\.available && annual\.value\(month, "words"\) > 0\)/);
    assert.match(ledgerYear, /Изменение объёма слов: \$\{period\.label\(available\[0\]\.data\.period\)\} → \$\{period\.label\(available\.at\(-1\)\.data\.period\)\}/);
    assert.match(ledgerYear, /id="yearEmpty" aria-label="Загрузка данных"><\/section>/);
    assert.doesNotMatch(ledgerYear, /class="empty-copy"/);
    assert.match(ledgerYear, /\.lower-grid \{ display: grid; grid-template-columns: 1fr;/);
    assert.match(ledgerYear, /\.team-grid \{ display: grid; grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/);
    assert.match(ledgerYear, /@media \(max-width: 980px\)[\s\S]*?\.team-grid \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/);
    assert.match(ledgerYear, /\.year-chart \{ min-height: 260px; \}/);
    assert.match(ledgerYear, /points\(series, metric, width = 1000, height = 270, scale = 0, inset = 2\)/);
    assert.match(ledgerYear, /x: series\.length === 1 \? width \/ 2 : inset \+ index \* \(\(width - inset \* 2\) \/ \(series\.length - 1\)\)/);
    assert.match(ledgerYear, /viewBox="0 0 1000 280"[^>]*><line class="chart-grid" x1="2" y1="236" x2="998" y2="236"/);
    assert.match(ledgerYear, /id="yearChartPeople" aria-label="Корректоры на графике"/);
    assert.match(ledgerYear, /proofreader: \{ nb: "#f2cf8a", vs: "#7eb8f3", ek: "#f08a90", ms: "#8fd6a0", ym: "#c9a5f2", yp: "#f3a86b" \}/);
    assert.match(ledgerYear, /data-chart-proofreader="\$\{item\.id\}" data-active="\$\{visible\}" aria-pressed="\$\{visible\}"/);
    assert.match(ledgerYear, /const maximum = Math\.max\(\.\.\.series\.flatMap/);
    assert.match(ledgerYear, /sort\(\(left, right\) => Number\(left\.person\.id === state\.proofreader\) - Number\(right\.person\.id === state\.proofreader\)\)/);
    assert.match(ledgerYear, /charts\.points\(item\.values, state\.metric, 1000, 270, maximum\)/);
    assert.match(ledgerYear, /chart: \{ hidden: \[\], values: \[\] \}/);
    assert.doesNotMatch(ledgerYear, />Цифры<\/button>/);
    assert.match(ledgerYear, /const valuesVisible = comparison\.label\.has\(item\.person\.id\)/);
    assert.match(ledgerYear, /valuesVisible \? "скрыть" : "показать"\} цифры/);
    assert.match(ledgerYear, /const label = valuesVisible && value \? `<text class="chart-value"/);
    assert.match(ledgerYear, /class="chart-point" data-chart-value-proofreader="\$\{item\.person\.id\}"/);
    assert.match(ledgerYear, /comparison\.label\.toggle\(chartValue\.dataset\.chartValueProofreader\); render\.chart\(\)/);
    assert.match(ledgerYear, /state\.chart\.values = \[\]/);
    assert.match(ledgerYear, /comparison\.toggle\(chartProofreader\.dataset\.chartProofreader\); render\.chart\(\)/);
    assert.match(ledgerYear, /state\.chart\.hidden = \[\]/);
    assert.match(ledgerYear, /\.\.\/\.\.\/local-data\/ledger\/index\.json/);
    assert.match(ledgerYear, /onliner-ledger-local-index/);
    assert.match(ledgerYear, /group\.select\(data, proofreaderId\)/);
    assert.match(ledgerYear, /if \(!values\.has\(proofreaderId\)\) values\.set\(proofreaderId, data\.digest \? digest\.rows\(data, proofreaderId\) : group\.select\(data, proofreaderId\)\.rows\)/);
    assert.match(ledgerYear, /if \(!memo\.people\.values\.has\(data\)\) memo\.people\.values\.set\(data, data\.digest \? digest\.people\(data\) : group\.proofreader\.list\(data\)\)/);
    assert.match(ledgerYear, /memo\.clear\(\);\s+const unique = new Map/);
    assert.match(ledgerYear, /\(data\.sections \|\| \[\]\)\.includes\(state\.filters\.section\)/);
    assert.match(ledgerYear, /id="yearTeam"/);
    assert.match(ledgerYear, /data-filter="\$\{type\}"/);
    assert.match(ledgerYear, /group\.display\.dashboard\(item\.name\)/);
    assert.doesNotMatch(ledgerYear, /__SURFACE_DESIGN_TOKENS__|__LEDGER_GROUP_MODULE__/);
    const ledgerYearScripts = [...ledgerYear.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
    ledgerYearScripts.forEach((script) => {
      assert.doesNotThrow(() => new Function(script));
    });
    assert.match(ledger, /<title>Дашборд · Onlíner<\/title>/);
    assert.match(ledger, /<link rel="icon" type="image\/svg\+xml" href="\.\.\/assets\/images\/ledger-favicon\.svg">/);
    assert.match(ledger, /load\.pending\(\)/);
    assert.match(ledger, /load\.data\(JSON\.parse\(content\)\);\s+return true;/);
    assert.match(ledger, /catch \(error\) \{\s+alert\(error\.message\);\s+return false;/);
    assert.doesNotMatch(ledger, />Crawler v2</);
    assert.doesNotMatch(ledger, />Участие в ревизиях</);
    assert.match(ledger, /\.raw-picker::after/);
    assert.match(ledger, /background-image: none/);
    assert.match(ledger, /class="raw-filter-title-action" data-raw-filter-reset="\$\{escapeHtml\(resetType\)\}" data-active="\$\{Boolean\(active\)\}"/);
    assert.match(ledger, /\.raw-filter-title-action img \{[^}]*left: 0;[^}]*transform: translateY\(-50%\);/);
    assert.match(ledger, /\.\.\/local-data\/ledger\/index\.json/);
    assert.match(ledger, /onliner-ledger-local-index/);
    assert.match(ledger, /id="rawPeriodPicker"/);
    assert.match(ledger, /id="rawPeriod" aria-label="Период"/);
    assert.match(ledger, /id="rawProofreader" aria-label="Корректор"/);
    assert.match(ledger, /const options = group\.proofreader\.list\(state\.raw\.data\)/);
    assert.match(ledger, /options\.map\(\(item\) => `<option/);
    assert.match(ledger, /group\.display\.dashboard\(item\.name\)/);
    assert.match(ledger, /group\.handoff\.actor\(item\)/);
    assert.match(ledger, /item\.proofreading\.map\(\(entry\) => \[entry\.name/);
    assert.match(ledger, /selected: group\.proofreader\.select\(validated\.data, selected\)/);
    assert.doesNotMatch(ledger, /id="rawMeta"/);
    assert.match(ledger, /formatPeriod\(item\.period\)/);
    assert.match(ledger, /\.raw-head \{[^}]*justify-content: flex-start/);
    assert.match(ledger, /void load\.dataset\(value\)/);
    assert.match(ledger, /filter\(\(item\) => item\?\.autosave !== true && revision\.matchesPeriod\(item, data\.period\)\)/);
    assert.match(ledger, /sort\(proofreader\.compare\)/);
    assert.match(ledger, /host\.endsWith\("\.local"\)/);
    assert.match(ledger, /void load\.local\(\{ autoload: !pending \}\)/);
    assert.match(ledger, /if \(runtime\.enabled\("archive"\)\) \{\s+sessionStorage\.removeItem\(ledgerStorageKey\);\s+void load\.local\(\{ autoload: true, latest: true \}\)\.then\(yearView\.restore\);/);
    assert.match(ledger, /const selected = latest \? localArchive\.datasets\.at\(-1\) : current \|\| localArchive\.datasets\.at\(-1\)/);
    assert.doesNotMatch(ledger, /__LEDGER_GROUP_MODULE__/);
    assert.doesNotMatch(ledger, /__LEDGER_PAYROLL_MODULE__/);
    assert.match(ledger, /globalThis\.__ONLINER_LEDGER_GROUP__ = ledgerGroup/);
    assert.match(ledger, /globalThis\.__ONLINER_LEDGER_PAYROLL__ = ledgerPayroll/);
    assert.match(ledger, /id="rawPayroll" class="raw-surface raw-payroll hidden"/);
    assert.match(ledger, /id="rawPayrollView"[\s\S]*?money_off_20_regular\.svg/);
    assert.match(ledger, /id="rawPayrollExport"/);
    assert.match(ledger, /<span>Оплата<\/span><span class="raw-filter-separator">·<\/span><span id="rawPayrollTotal"/);
    assert.doesNotMatch(ledger, /rawPayrollSummary|raw-payroll-summary/);
    assert.match(ledger, /\.raw-payroll-actions \{[^}]*margin-left: auto;/);
    assert.match(ledger, /id="rawPayrollExport"[\s\S]*id="rawPayrollSheetSeparator"[\s\S]*id="rawPayrollSheet"/);
    assert.match(ledger, /assets\/icons\/fluent\/table_20_regular\.svg/);
    assert.match(ledger, /localPayroll\.profile\?\.links\?\.sheet/);
    assert.match(ledger, /localPayroll\.syncSheet\(\)/);
    assert.match(ledger, /data-raw-payroll-row=/);
    assert.match(ledger, /const glyphSvg = \(name\) => `<svg viewBox="0 0 20 20"/);
    assert.match(ledger, /class="row-account-toast"><\/span>\$\{glyphSvg\(glyphs\.certificate\)\}/);
    assert.match(ledger, /class="row-account-toast"><\/span>\$\{icon\}<\/button>/);
    assert.match(ledger, /\.raw-payroll-row\.account-feedback \.row-account-toast \{ animation: accountToast/);
    assert.match(ledger, /button\.dataset\.feedback = type/);
    assert.match(ledger, /localPayroll\.feedback\(payment, "covered", money\(material\.coverage\.amount\)\)/);
    assert.match(ledger, /if \(!material\?\.toggleable\) return/);
    assert.match(ledger, /data-covered="true"/);
    assert.match(ledger, /\.raw-payroll-row\[data-covered="false"\]\[data-paid="true"\] \{ color: var\(--ok\); \}/);
    assert.match(ledger, /\.raw-payroll-row\[data-covered="false"\]\[data-paid="false"\] \{ color: var\(--bad\); \}/);
    assert.match(ledger, /\.raw-payroll-row\[data-covered="true"\] \{ color: var\(--text\); \}/);
    assert.doesNotMatch(ledger, /<span class="raw-payroll-amount">\$\{money\(payment\.rate\)\}<\/span>/);
    assert.match(ledger, /setTimeout\(\(\) => localPayroll\.toggle\(id\), 260\)/);
    assert.match(ledger, /\.\.\/local-data\/payroll\/nb\.json/);
    assert.match(ledger, /!localPayroll\.allowed\(\).*proofreaderId !== "nb"/);
    assert.match(ledger, /onliner-ledger-payroll-overrides/);
    assert.match(ledger, /\[localPayroll\.excludedExtras\(\), localPayroll\.paidExtras\(\), \.\.\.current\.lines\]\.filter\(Boolean\)\.map\(localPayroll\.line\)/);
    assert.match(ledger, /key: "paid_extras"/);
    assert.match(ledger, /key: "excluded_extras"/);
    assert.match(ledger, /item\.toggleable && !item\.paid/);
    assert.match(ledger, /class="raw-payroll-excluded"/);
    assert.match(ledger, /payment\?\.foreignSection\) values\.add\("foreign_longread"\)/);
    assert.match(ledger, /payment\?\.paid && payment\.bucket === "xtra_sp"/);
    assert.match(ledger, /payment\?\.paid && payment\.bucket === "xtra_eg"/);
    assert.match(ledger, /const dayExtras = rawAnalytics\.extras\(visibleRows\)/);
    assert.match(ledger, /data-extra="\$\{Boolean\(extras\)\}"/);
    assert.match(ledger, /Сверх базы · \$\{extraNames\} · \$\{money\(extras\.amount\)\}/);
    assert.match(ledger, /components\.join\(`<span class="raw-payroll-separator">·<\/span>`\)/);
    assert.match(ledger, /<span class="raw-payroll-equation">=<\/span>/);
    assert.match(ledger, /if \(payment\?\.secondText\) values\.add\("second_text"\)/);
    assert.match(ledger, /if \(payment\?\.thirdText\) values\.add\("third_text"\)/);
    assert.match(ledger, /class="raw-payroll-block" role="button" tabindex="0" data-raw-filter="payment"/);
    assert.doesNotMatch(ledger, /class="raw-payroll-block" data-ui-selection-glow/);
    assert.match(ledger, /class="raw-payroll-component" data-ui-selection-glow data-raw-payment-key=/);
    assert.match(ledger, /data-raw-payment-component=/);
    assert.match(ledger, /!\["xtra_sp", "xtra_eg"\]\.includes\(item\.key\) \|\| !\["second_text", "third_text"\]\.includes\(component\.value\)/);
    assert.match(ledger, /if \(type === "payment"\) return localPayroll\.matches\(item, value, state\.raw\.paymentComponent\)/);
    assert.match(ledger, /\.raw-payroll-total \{ color: var\(--ok\);/);
    assert.match(ledger, /\.raw-payroll-block \{[^}]*min-height: calc\(var\(--surface-analytics-control-height\) \+ 4px\);[^}]*padding: 2px 9px;/);
    assert.match(ledger, /#rawPanel \.raw-payroll-block\[data-active="true"\] \{ border-color: var\(--text\);/);
    assert.match(ledger, /id="rawPayrollTitle"[^>]*class="raw-filter-title-action" data-raw-filter-reset="payment" data-active="false"/);
    assert.doesNotMatch(ledger, /rawPayrollResetWrap|raw-filter-reset-wrap/);
    assert.match(ledger, /byId\("rawPayrollTotal"\)\.textContent = money\(current\.totals\.amount\)/);
    assert.match(ledger, /const visible = active && state\.raw\.paymentVisible/);
    assert.match(ledger, /money_20_regular\.svg" : "[^\"]*money_off_20_regular\.svg/);
    assert.match(ledger, /state\.raw\.paymentVisible = !state\.raw\.paymentVisible/);
    assert.match(ledger, /section: sectionLabels/);
    assert.match(ledger, /section: sectionIcons/);
    assert.doesNotMatch(ledger, /section: \{ people: "busts-in-silhouette"/);
    assert.match(ledger, /if \(!group\) throw new Error/);
    assert.match(ledger, /Николай Баранов/);
    assert.match(ledger, /#rowsPanel table \{ min-width: 1160px; \}/);
    assert.match(ledger, /@media \(max-width: 1450px\)/);
    assert.doesNotMatch(ledger, /\.\.\/assets\/images\/onliner-logo\.svg/);
    assert.match(ledger, /\.\.\/assets\/images\/wordpress-logo\.svg/);
    assert.match(ledger, /\.\.\/assets\/images\/madtest-logo\.png/);
    assert.match(ledger, /const periods = \[\.\.\.localArchive\.datasets\]\.reverse\(\)/);
    assert.match(ledger, /const candidates = \[selected, \.\.\.periods\.filter\(\(item\) => item !== selected\)\]/);
    assert.match(ledger, /if \(await load\.dataset\(entry\.file\)\) return true/);
    assert.match(ledger, /Локальные месяцы не загрузились\. Выберите период ещё раз\./);
    assert.match(ledger, /<optgroup label="\$\{escapeHtml\(year\)\}">/);
    assert.match(ledger, /<option value="year:\$\{escapeHtml\(year\)\}">\$\{escapeHtml\(year\)\} · Весь год<\/option>/);
    assert.match(ledger, /if \(value\.startsWith\("year:"\)\)/);
    assert.match(ledger, /yearView\.show\(value\.slice\(5\)\)/);
    assert.match(ledgerYear, /year: new URLSearchParams\(location\.search\)\.get\("year"\) \|\| ""/);
    assert.match(ledger, /\.raw-picker select optgroup \{ color: var\(--text\); font-weight: 400; background: #202329; \}/);
    assert.match(ledger, /<img class="link-icon link-icon-madtest" src="\.\.\/assets\/images\/madtest-logo\.png" alt="Madtest">/);
    assert.match(ledger, /<a class="link-pill raw-title-madtest" href="https:\/\/madtest\.ru\/app\/#madtest-find=\$\{encodeURIComponent\(madtestId\)\}" target="_blank" rel="noreferrer" title="Madtest">/);
    assert.match(ledger, /\.title-meta \.link-pill \{ vertical-align: middle; \}/);
    assert.match(ledger, /const pieces = \[admin, madtest, authorHtml, proofreaderHtml/);
    assert.match(ledger, /data-raw-proofreader="\$\{escapeHtml\(proofreaderId\)\}" data-active="\$\{state\.raw\.selected === proofreaderId\}"/);
    assert.match(ledger, /raw\.selectProofreader\(state\.raw\.selected === value \? group\.aggregate\.id : value\)/);
    assert.doesNotMatch(ledger, /<option value="">Выберите корректора<\/option>/);
    assert.match(ledger, /data-raw-mode-toggle="layout"/);
    assert.match(ledger, /data-raw-filter=/);
    assert.match(ledger, /Средний объём/);
    assert.match(ledger, /class="brand-base"><img src="\.\.\/assets\/images\/ledger\.svg"/);
    assert.doesNotMatch(ledger, /api\.iconify\.design\/fluent-emoji-flat:/);
    assert.doesNotMatch(ledger, /__SURFACE_DESIGN_TOKENS__/);
    assert.match(ledger, /--surface-selection-glow-text-shadow: 0 0 12px currentColor;/);
    assert.match(ledger, /--surface-selection-glow-media-filter: drop-shadow/);
    assert.match(ledger, /--surface-selection-glow-emoji-filter: drop-shadow\(0 0 1px rgba\(255,255,255,\.55\)\) drop-shadow\(0 0 3px rgba\(255,255,255,\.25\)\);/);
    assert.match(ledger, /data-ui-selection-glow data-raw-filter=/);
    assert.match(ledger, /\[data-ui-selection-glow\]:hover img, \[data-ui-selection-glow\]:focus-visible img \{ filter: var\(--surface-selection-glow-media-filter\); \}/);
    assert.match(ledger, /\.raw-cell-filter:hover \.emoji-icon.*filter: var\(--surface-selection-glow-emoji-filter\)/);
    assert.match(ledger, /data-raw-filter="date"/);
    assert.match(ledger, /const filterResetIcon = glyphIcon\(glyphs\.filterDismiss\)/);
    assert.match(ledger, /data-raw-filter-reset=.*<img src="\$\{filterResetIcon\}"/);
    assert.match(ledger, /\.raw-top-reset button:hover img, \.raw-top-reset button:focus-visible img \{ transform: scale\(1\.12\); \}/);
    assert.equal(fs.existsSync(path.join(__dirname, "..", "assets", "icons", "fluent", "filter_dismiss_20_regular.svg")), true);
    assert.doesNotMatch(ledger, /raw\.stat\("Только autosave"/);
    assert.doesNotMatch(ledger, /<span>знаков<\/span>/);
    assert.doesNotMatch(ledger, /const postMeta =/);
    assert.doesNotMatch(ledger, /<th>Объём<\/th>/);
    assert.match(ledger, /data-raw-filter="author"/);
    assert.match(ledger, /data-raw-filter="tag"/);
    assert.match(ledger, /class="title-volume"/);
    assert.doesNotMatch(ledger, /Ревизии \/ передача/);
    assert.doesNotMatch(ledger, /class="raw-revisions"/);
    assert.match(ledger, /data-raw-filter="signal"/);
    assert.match(ledger, /id="rawAnalytics"/);
    assert.doesNotMatch(ledger, /id="rawInsights"/);
    assert.match(ledger, /data-raw-chart-metric/);
    assert.match(ledger, /data-raw-anomaly-date/);
    assert.match(ledger, /\.raw-anomaly, \.raw-duty \{ gap: 0; \}/);
    assert.match(ledger, /\$\{day\}<\/span><span class="raw-signal-bullet">•<\/span>\$\{sectionIcon\}/);
    assert.match(ledger, /\$\{day\}<\/span><span class="raw-signal-bullet">•<\/span>\$\{icon\}/);
    assert.match(ledger, /raw\.filterGroup\(materials, "material", "Типаж", \[sections, layouts, types, sticky\]\), raw\.filterGroup\(signals, "signal", "Сигналы", signals\.map\(\(entry\) => \[entry\]\), `\$\{duties\}\$\{workload\}\$\{anomalies\}`\)/);
    assert.match(ledger, /const clustered = `\$\{grouped\}\$\{extraHtml\}`/);
    assert.match(ledger, /<span class="raw-filter-cluster" data-filter-cluster="\$\{raw\.motion\.key\(`(?:anomaly|duty)-/);
    assert.match(ledger, /wordForm\(item\.count, \["лонг", "лонга", "лонгов"\]\)/);
    assert.match(ledger, /const section = sectionLocatives\[item\.section\] \|\| raw\.name\("section", item\.section\)/);
    assert.match(ledger, /в «\$\{section\}»/);
    assert.doesNotMatch(ledger, /в разделе «\$\{section\}» за день/);
    assert.match(ledger, /group\.analytics\.duties\(raw\.filtered\(rows\)\)/);
    assert.match(ledger, /group\.analytics\.workload\(raw\.filtered\(rows\), state\.raw\.data\?\.period\)/);
    assert.match(ledger, /workload: "chart-increasing"/);
    assert.match(ledger, /data-raw-filter="date" data-raw-filter-value="\$\{escapeHtml\(item\.date\)\}"/);
    assert.doesNotMatch(ledger, /два выходных подряд/);
    assert.match(ledger, /item\.sectionCount.*wordForm\(item\.sectionCount, \["раздел", "раздела", "разделов"\]\)/);
    assert.doesNotMatch(ledger, /item\.news.*item\.longreads/);
    assert.doesNotMatch(ledger, /<span>\$\{day\}<\/span>.*layoutIcon.*×\$\{item\.count\}/);
    assert.match(ledger, /class="raw-day-line"/);
    assert.match(ledger, /class="raw-day-dot"/);
    assert.match(ledger, /\.raw-day-dot\[data-extra="true"\]::after \{[^}]*border: 1px solid var\(--surface-analytics-chart-primary\);/);
    assert.match(ledger, /class="metric-switch">\$\{buttons\}<\/div>/);
    assert.doesNotMatch(ledger, /class="[^"]*raw-chart-metric/);
    assert.match(ledger, /--surface-analytics-chart-canvas: #232529;/);
    assert.match(ledger, /\.raw-day-dot\[data-zero="true"\] \{ border-color: var\(--surface-analytics-chart-primary\); background: var\(--surface-analytics-chart-canvas\); \}/);
    assert.doesNotMatch(ledger, /sectionChart\(rows\)/);
    assert.doesNotMatch(ledger, /По разделам/);
    assert.match(ledger, /data-raw-filter-reset="\$\{escapeHtml\(resetType\)\}"/);
    assert.match(ledger, /class="raw-filter-title-action" data-raw-filter-reset=/);
    assert.match(ledger, /Сбросить все фильтры/);
    assert.match(ledger, /const alternative = item\[metric === "count" \? "words" : "count"\]/);
    assert.match(ledger, /formatWeekday\(item\.date\).*formatChartDate\(item\.date\).*money\(value\).*money\(alternative\)/);
    assert.match(ledger, /rawAnalytics\.curve\(points\)/);
    assert.match(ledger, /<path d="\$\{path\}"><\/path>/);
    assert.doesNotMatch(ledger, /<polyline/);
    assert.match(ledger, /metrics: \{ words: "Слова", count: "Материалы" \}/);
    assert.doesNotMatch(ledger, /metrics: \{ count: "Материалы", words: "Слова", revisions:/);
    assert.doesNotMatch(ledger, /class="raw-day-bar"/);
    assert.match(ledger, /class="raw-surface raw-chart-panel"/);
    assert.doesNotMatch(ledger, /class="raw-stat raw-stat-action"/);
    assert.doesNotMatch(ledger, /Максимумы и минимумы/);
    assert.match(ledger, /class="raw-control" data-raw-chart-metric=/);
    assert.match(ledger, /\.raw-chart-scroll \{ overflow-x: auto;/);
    assert.match(ledger, /metricSwitch\(\)/);
    assert.match(ledger, /data-active="\$\{state\.raw\.metric === value\}"/);
    assert.match(ledger, /metric: "words"/);
    assert.match(ledger, /--surface-analytics-picker-gap: 24px;/);
    assert.match(ledger, /--surface-analytics-divider: rgba\(255,255,255,\.12\);/);
    assert.match(ledger, /--surface-analytics-panel-radius: 18px;/);
    assert.match(ledger, /--surface-analytics-panel-background: rgba\(255,255,255,\.04\);/);
    assert.match(ledger, /--surface-analytics-stat-background: rgba\(255,255,255,\.065\);/);
    assert.match(ledger, /--surface-analytics-cluster-background: rgba\(255,255,255,\.09\);/);
    assert.match(ledger, /--surface-analytics-cluster-border: rgba\(255,255,255,\.18\);/);
    assert.match(ledger, /--surface-analytics-cluster-motion-duration: 0\.8s;/);
    assert.match(ledger, /--surface-analytics-cluster-diffusion-blur: 10px;/);
    assert.doesNotMatch(ledger, /--surface-analytics-cluster-diffusion-scale:/);
    assert.match(ledger, /--surface-analytics-cluster-motion-out-easing: cubic-bezier\(\.4,0,1,1\);/);
    assert.match(ledger, /--surface-analytics-cluster-motion-in-easing: cubic-bezier\(0,0,\.2,1\);/);
    assert.match(ledger, /--surface-toolbar-icon-motion-duration: 0\.24s;/);
    assert.match(ledger, /--surface-toolbar-icon-motion-easing: cubic-bezier\(\.16,\.84,\.32,1\);/);
    assert.match(ledger, /\.raw-surface \{[^}]*border-radius: var\(--surface-analytics-panel-radius\);[^}]*background: var\(--surface-analytics-panel-background\);/);
    assert.match(ledger, /\.raw-panel \{[^}]*border: 0;[^}]*background: transparent;[^}]*box-shadow: none;/);
    assert.match(ledger, /\.raw-picker select \{[^}]*font-weight: 400;/);
    assert.match(ledger, /\.raw-pickers \{[^}]*grid-template-columns: minmax\(0, 280px\) 72px minmax\(0, 280px\);[^}]*justify-content: space-between;/);
    assert.match(ledger, /\.raw-picker select:focus, \.raw-picker select:focus-visible \{ outline: none;/);
    assert.match(ledger, /\.raw-picker select option \{[^}]*background: #202329;/);
    assert.match(ledger, /\.raw-summary \.raw-stat-value \{ font-weight: 400; \}/);
    assert.match(ledger, /\.raw-filter-name \{ font-size: 14px; \}/);
    assert.match(ledger, /\.metric-switch button \{ min-height: 34px;/);
    assert.match(ledger, /\.raw-table td \{ font-size: 14px; \}/);
    assert.doesNotMatch(ledger, /\.raw-filters \{[^}]*padding-top:/);
    assert.match(ledger, /#rawPanel button\[data-active="true"\] \{ border-color: transparent; background: transparent; box-shadow: none; \}/);
    assert.match(ledger, /background: var\(--surface-analytics-chart-primary\)/);
    assert.doesNotMatch(ledger, /class="raw-insight-card"/);
    assert.match(ledger, /group\.analytics\.anomalies\(raw\.filtered\(rows\)\)/);
    assert.doesNotMatch(ledger, /Самый загруженный день/);
    assert.match(ledger, /group\.analytics\.days/);
    assert.match(ledger, /Дедлайн/);
    assert.doesNotMatch(ledger, /Поздняя сдача/);
    assert.match(ledger, /Спецпроект/);
    assert.match(ledger, /Эвергрин/);
    assert.match(ledger, /const layouts = raw\.filterEntries\(rows, "layout", \["news", "longread", "photoreport"\]\)\.map\(\(entry\) => \(\{ \.\.\.entry, compact: true \}\)\)/);
    assert.match(ledger, /const types = raw\.filterEntries\(rows, "signal", \["special", "catalog", "evergreen"\]\)\.map\(\(entry\) => \(\{ \.\.\.entry, compact: true \}\)\)/);
    assert.match(ledger, /const sticky = raw\.filterEntries\(rows, "sticky", \["left", "right"\]\)\.map\(\(entry\) => \(\{ \.\.\.entry, compact: true \}\)\)/);
    assert.match(ledger, /const materials = \[\.\.\.sections, \.\.\.layouts, \.\.\.types, \.\.\.sticky\]/);
    assert.match(ledger, /raw\.filterGroup\(materials, "material", "Типаж", \[sections, layouts, types, sticky\]\)/);
    assert.match(ledger, /const label = compact \? "" : `<span class="raw-filter-name">/);
    assert.match(ledger, /data-compact="\$\{compact\}"/);
    assert.match(ledger, /aria-label="\$\{escapeHtml\(title\)\}"/);
    assert.match(ledger, /class="raw-filter-count">×\$\{count\}<\/span>/);
    assert.match(ledger, /\.raw-filter-count \{[^}]*font-weight: 400;/);
    assert.match(ledger, /\.raw-filter-button\[data-compact="true"\] \{ gap: 0; \}/);
    assert.doesNotMatch(ledger, /data-compact="true"\] \{ gap: 4px; \}/);
    assert.match(ledger, /class="raw-top-reset"><button type="button" data-raw-filter-reset="all"/);
    assert.match(ledger, /data-raw-filter-reset="all" title="Сброс" aria-label="Сбросить все фильтры"/);
    assert.match(ledger, /\.raw-top-reset button \{[^}]*width: 72px;[^}]*min-height: 48px;/);
    assert.match(ledger, /\.raw-top-reset img \{[^}]*width: 32px;[^}]*height: 32px;/);
    assert.ok(ledger.indexOf('id="rawPeriodPicker"') < ledger.indexOf('class="raw-top-reset"'));
    assert.ok(ledger.indexOf('class="raw-top-reset"') < ledger.indexOf('id="rawProofreader"'));
    assert.doesNotMatch(ledger, /raw-filter-reset-all|resetAll\(\)/);
    assert.match(ledger, /\.raw-anomaly:hover, \.raw-anomaly:focus-visible \{ color: var\(--soft\);/);
    assert.match(ledger, /filter: `blur\(\$\{effect\.blur\}\)`/);
    assert.doesNotMatch(ledger, /transform: `scale\(\$\{effect\.scale\}\)`/);
    assert.match(ledger, /await raw\.motion\.animate\(node, raw\.motion\.disperse\(node\), "out"\)/);
    assert.match(ledger, /const property = direction === "out" \? "--surface-analytics-cluster-motion-out-easing" : "--surface-analytics-cluster-motion-in-easing"/);
    assert.match(ledger, /if \(typeof animation\.commitStyles === "function"\) animation\.commitStyles\(\);\s+animation\.cancel\(\);/);
    assert.doesNotMatch(ledger, /animation\.finished\.catch\(\(\) => \{\}\)\.finally\(\(\) => animation\.cancel\(\)\)/);
    assert.match(ledger, /async replace\(node, html\) \{\s+const version = raw\.motion\.version\(node\);\s+if \(node\.innerHTML === html\) return;/);
    assert.match(ledger, /node\.innerHTML = html;\s+await raw\.motion\.animate\(node, raw\.motion\.gather\(node\)\)/);
    assert.match(ledger, /raw\.motion\.replace\(existing, desiredNode\.innerHTML\)/);
    assert.match(ledger, /return raw\.motion\.animate\(node, raw\.motion\.gather\(node\)\)/);
    assert.match(ledger, /await Promise\.all\(current\.map\(\(item\) => raw\.motion\.animate\(item, raw\.motion\.disperse\(item\), "out"\)\)\)/);
    assert.match(ledger, /await Promise\.all\(desired\.map\(raw\.motion\.expand\)\)/);
    assert.match(ledger, /if \(transition === "reset"\) \{\s+raw\.motion\.reset\(node, html, version\)/);
    assert.match(ledger, /raw\.render\("reset"\)/);
    assert.match(ledger, /raw\.render\(active \? "reset" : ""\)/);
    assert.match(ledger, /typeof Element\.prototype\.animate !== "function"/);
    assert.doesNotMatch(ledger, /view-transition-name|startViewTransition/);
    assert.match(ledger, /raw\.motion\.render\(byId\("rawFilters"\)/);
    assert.doesNotMatch(ledger, /class="raw-control raw-filter-button" data-ui-selection-glow data-raw-filter=/);
    assert.match(ledger, /data-cluster-count="\$\{groups\.length\}"/);
    assert.match(ledger, /\.raw-filter-clusters \{[^}]*flex-wrap: wrap;/);
    assert.match(ledger, /\.raw-filter-cluster \{[^}]*max-width: 100%;[^}]*flex-wrap: wrap;/);
    assert.doesNotMatch(ledger, /repeat\(4, max-content\)/);
    assert.match(ledger, /\.raw-review \{[^}]*grid-template-columns: minmax\(0, 2fr\) minmax\(320px, 1fr\);/);
    assert.match(ledger, /\.raw-review:has\(\.raw-payroll\.hidden\) \.raw-filters \{ grid-column: 1 \/ -1; \}/);
    assert.match(ledger, /\.raw-filters \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
    assert.match(ledger, /@media \(max-width: 1180px\) \{\s*\.raw-review \{ grid-template-columns: 1fr; \}\s*\.raw-filters \{ grid-template-columns: 1fr; \}/);
    assert.match(ledger, /const empty = resetType === "signal" \? "" : `<span class="muted">Нет данных<\/span>`/);
    assert.match(ledger, /shared_review: "Несколько корректоров"/);
    assert.match(ledger, /catalog: group\.terminology\.editorial\.ct/);
    assert.match(ledger, /madtest: "Тест"/);
    assert.match(ledger, /morning_replacement: "Утро", day_replacement: "День", evening_replacement: "Вечер", vacation_replacement: "Замена"/);
    assert.match(ledger, /morning_replacement: "fog", day_replacement: "cityscape", evening_replacement: "cityscape-at-dusk", vacation_replacement: "ring-buoy"/);
    assert.doesNotMatch(ledger, /late_handoff: "alarm-clock"/);
    assert.match(ledger, /const sections = raw\.filterEntries\(rows, "section"\)\.map\(\(entry\) => \(\{ \.\.\.entry, compact: true \}\)\)/);
    assert.match(ledger, /const types = raw\.filterEntries\(rows, "signal", \["special", "catalog", "evergreen"\]\)/);
    assert.match(ledger, /const signals = raw\.signalEntries\(rows, \["late_handoff", "shared_review", "madtest", "second_text", "third_text", "foreign_longread", "morning_replacement", "day_replacement", "evening_replacement"\]\)/);
    assert.match(ledger, /const personal = state\.raw\.selected !== group\.aggregate\.id/);
    assert.match(ledger, /const duties = personal \? raw\.dutyButtons\(rows\) : ""/);
    assert.match(ledger, /const anomalies = personal \? raw\.anomalyButtons\(rows\) : ""/);
    assert.doesNotMatch(ledger, /raw\.filterGroup\(sections, "section", "Разделы"\)/);
    assert.match(ledger, /\.raw-filter-cluster \{[^}]*border: 1px solid var\(--surface-analytics-cluster-border\);[^}]*border-radius: 999px;[^}]*background: var\(--surface-analytics-cluster-background\);/);
    assert.doesNotMatch(ledger, /\.raw-filter-cluster \+ \.raw-filter-cluster \{[^}]*border-left:/);
    assert.match(ledger, /raw\.cell\(item, "layout"\)/);
    assert.match(ledger, /raw\.typeCell\(item\)/);
    assert.match(ledger, /class="raw-title-link" href="\$\{escapeHtml\(publicUrl\)\}"/);
    assert.doesNotMatch(ledger, /<th>Админка<\/th>/);
    assert.match(ledger, /class="link-pill raw-title-admin"/);
    assert.match(ledger, /const pieces = \[admin, madtest, authorHtml, proofreaderHtml, volumeHtml/);
    assert.match(ledger, /const pieces = \[admin, madtest, authorHtml, proofreaderHtml, volumeHtml, signalHtml \? `<span class="title-signals">\$\{signalHtml\}<\/span>` : ""\]\.filter\(Boolean\)/);
    assert.match(ledger, /const tagsRow = tagHtml \? `<div class="title-meta title-tags-row"><span class="title-tags">\$\{tagHtml\}<\/span><\/div>` : ""/);
    assert.match(ledger, /const replacements = new Set\(\["morning_replacement", "day_replacement", "evening_replacement"\]\)/);
    assert.match(ledger, /count: new Set\(scoped\.filter\(\(item\) => raw\.matches\(item, "signal", entry\.value\)\)\.map\(\(item\) => raw\.date\(item\.record\)\.date\)\)\.size/);
    assert.match(ledger, /\.title-meta \.title-proofreader, \.title-meta \.title-proofreader\[data-active="true"\][^}]*color: var\(--ok\)/);
    assert.match(ledger, /<div class="title-text">\$\{titleHtml\}<\/div>\$\{raw\.titleMeta\(item\)\}/);
    assert.match(ledger, /\.raw-filter-group, \.raw-filter-clusters \{ animation: none; transition: none; \}/);
    assert.match(ledger, /data-raw-mode-toggle="signal"/);
    assert.match(ledger, /\.raw-table th \{ text-align: center; \}/);
    assert.match(ledger, /\.raw-table td\.raw-title-cell \{ text-align: left; \}/);
    assert.match(ledger, /#rawPanel \.table-scroll \{ max-height: none; overflow: visible; border: 1px solid var\(--surface-analytics-divider\); border-radius: var\(--surface-analytics-panel-radius\); \}/);
    assert.match(ledger, /\.raw-picker-period \{ position: relative; grid-column: 1; justify-self: start; \}/);
    assert.match(ledger, /\.raw-top-reset \{ grid-column: 2; \}/);
    assert.match(ledger, /\.raw-picker-proofreader \{ grid-column: 3; justify-self: end; \}/);
    assert.match(ledger, /id="rawPeriodValue" class="raw-period-value"/);
    assert.match(ledger, /\.raw-period-value \{[^}]*color: var\(--text\);[^}]*text-transform: none;/);
    assert.match(ledger, /\.raw-picker-period\[data-interactive="false"\] \.raw-period-value \{[^}]*min-height: 48px;[^}]*border: 1px solid var\(--border\);[^}]*background: rgba\(255,255,255,\.08\);/);
    assert.match(ledger, /\.raw-picker-period\[data-interactive="false"\]::after \{ content: none; \}/);
    assert.match(ledger, /byId\("rawPeriodValue"\)\.textContent = period \? formatPeriod\(period\) : ""/);
    assert.match(ledger, /raw\.period\(entry\.period\)/);
    assert.match(ledger, /const interactive = runtime\.enabled\("periodPicker"\) && localArchive\.datasets\.length > 0/);
    assert.match(ledger, /public: Object\.freeze\(\{ archive: false, payroll: false, periodPicker: false \}\)/);
    assert.match(ledger, /host\.endsWith\("\.ts\.net"\)/);
    assert.match(ledger, /if \(!runtime\.enabled\("archive"\)\) return false/);
    assert.match(ledger, /return runtime\.enabled\("payroll"\)/);
    assert.match(ledger, /\.table-scroll \{[^}]*scroll-snap-type: y mandatory; scroll-padding-top: 52px;/);
    assert.match(ledger, /tbody tr \{ scroll-snap-align: start; scroll-snap-stop: always; \}/);
    assert.match(ledger, /const rows = raw\.sorted\(raw\.filtered\(result\.rows\)\)/);
    assert.match(ledger, /text\(left\?\.record\?\.published_at\)\.localeCompare\(text\(right\?\.record\?\.published_at\)\)/);
    assert.match(ledger, /const signals = raw\.tableSignals\(item\)/);
    assert.match(ledger, /const replacements = \["vacation_replacement", "morning_replacement", "day_replacement", "evening_replacement"\]/);
    assert.match(ledger, /\.join\(`<span class="title-proofreader-separator">\/<\/span>`\)/);
    assert.match(ledger, /const replacement = signals\.has\("vacation_replacement"\) \? \["vacation_replacement"\] : \["day_replacement"\]\.filter/);
    assert.match(ledger, /group\.analytics\.duties\(current\)\.forEach/);
    assert.match(ledger, /signals\.add\("duty"\)/);
    assert.match(ledger, /replacementEnabled = members\.length === 1 && replacement\.config\.proofreaders\.includes\(members\[0\]\.id\)/);
    assert.match(ledger, /\}\)\.join\(`<span class="title-signal-dot">·<\/span>`\)/);
    assert.match(ledger, /item\.proofreading\.map/);
    assert.match(ledger, /deadline\(item = \{\}\)/);
    assert.match(ledger, /raw-rich-tooltip-late/);
    assert.doesNotMatch(ledger, /Передача после 22:00 ·/);
    assert.doesNotMatch(ledger, /Передал ·/);
    assert.doesNotMatch(ledger, /Корректор ·/);
    assert.match(ledger, /data-ui-availability="deferred" hidden/);
    assert.doesNotMatch(ledger, /return `\$\{name\}:/);
    assert.match(ledger, /tooltip: raw\.signalFilterTitle\(rows, entry\)/);
    assert.match(ledger, /emojiImage\("signal", value, false\)/);
    assert.doesNotMatch(ledger, /item\.session/);
    assert.doesNotMatch(ledger, /Оценка от предыдущей ревизии/);
    assert.match(ledger, /colspan="\$\{state\.raw\.payroll && state\.raw\.paymentVisible \? 6 : 5\}"/);
    assert.match(ledger, /class="date-stack raw-date-stack"/);
    assert.match(ledger, /class="muted">\$\{escapeHtml\(formatWeekdayFull\(value\).*formatDate\(value\).*published\.time/);
    assert.match(ledger, /const labelText = .*\? day : ""/);
    assert.match(ledger, /class="title-tag-item"/);
    assert.match(ledger, /index < tags\.length - 1 \? `<span class="title-separator">,<\/span>`/);
    assert.match(ledger, /const intersects = \["section", "layout", "sticky", "signal"\]\.includes\(type\)/);
    assert.match(ledger, /const materialActive = Boolean\(state\.raw\.filters\.section/);
    assert.doesNotMatch(ledger, /raw\.stat\("Корректор"/);
    assert.doesNotMatch(ledger, /raw\.stat\("Ревизии"/);
    assert.match(ledger, /raw\.stat\("Записи", shown\)/);
    assert.doesNotMatch(ledger, /raw\.cell\(item, "sticky"\)/);
    assert.doesNotMatch(ledger, /data-raw-mode-toggle="sticky"/);
    assert.match(ledger, /body\[data-source-mode="raw"\] \.hero \{ display: none !important; \}/);
    assert.match(ledger, /body\[data-source-mode="raw"\] \.layout \{ grid-template-columns: minmax\(0, 1fr\)/);
    assert.match(ledger, /\.raw-summary \{[^}]*repeat\(3, minmax\(0, 1fr\)\)/);
    assert.match(ledger, /@media \(max-width: 1450px\) \{[\s\S]*?\.raw-summary \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\); \}/);
    assert.match(ledger, /@media \(max-width: 620px\) \{[\s\S]*?\.raw-summary \{ grid-template-columns: 1fr; \}/);
    assert.match(ledger, /raw\.stat\("Общий объём", money\(words\)\)/);
    assert.match(ledger, /\.link-icon-wordpress \{[^}]*filter: none;/);
    assert.doesNotMatch(ledger, /#rawPanel \.table-scroll::?-webkit-scrollbar/);
    assert.ok(ledger.indexOf('id="rawSummary"') < ledger.indexOf('id="rawAnalytics"'));
    assert.ok(ledger.indexOf('id="rawAnalytics"') < ledger.indexOf('id="rawFilters"'));
    assert.ok(ledger.indexOf('id="rawFilters"') < ledger.indexOf('id="rawPayroll"'));
    assert.ok(ledger.indexOf('id="rawPayroll"') < ledger.indexOf('class="table-scroll"'));
    assert.match(ledger, /Юрий Байдаков/);
    assert.match(ledger, /Ян Альшевский/);
    assert.match(ledger, /Наталья Злотник/);
    assert.match(ledger, /group\.author\.name\(record\.author\)/);
    assert.match(ledger, /\[data-ui-selection-glow\]\[data-active="true"\].*text-shadow: var\(--surface-selection-glow-text-shadow\)/);
    const ledgerScripts = [...ledger.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
    ledgerScripts.forEach((script) => {
      assert.doesNotThrow(() => new Function(script));
    });
    const ledgerNodes = new Map();
    const ledgerNode = () => ({
      dataset: {},
      style: {},
      classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
      addEventListener() {},
      appendChild() {},
      remove() {},
      setAttribute() {},
      removeAttribute() {},
      getAttribute() { return ""; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      closest() { return null; },
      innerHTML: "",
      textContent: "",
      value: "",
      src: "",
      offsetWidth: 0,
    });
    const ledgerBody = ledgerNode();
    const pendingLedger = JSON.stringify({
      schema: "onliner-publications",
      schema_version: 2,
      period: "202609",
      sections: [],
      section_results: [],
      errors: [],
      count: 0,
      records: [],
    });
    let pendingRemoved = false;
    const ledgerAlerts = [];
    const ledgerRuntime = {
      document: {
        body: ledgerBody,
        getElementById(id) {
          if (!ledgerNodes.has(id)) ledgerNodes.set(id, ledgerNode());
          return ledgerNodes.get(id);
        },
        querySelector() { return ledgerNode(); },
        querySelectorAll() { return []; },
        createElement() { return ledgerNode(); },
      },
      sessionStorage: {
        getItem(key) { return key === "onliner-ledger-pending" ? pendingLedger : null; },
        removeItem(key) { if (key === "onliner-ledger-pending") pendingRemoved = true; },
      },
      navigator: {},
      location: { hostname: "example.com", href: "https://example.com/ledger/" },
      window: {},
      alert(message) { ledgerAlerts.push(String(message)); },
      setTimeout() {},
      URL,
      Blob,
    };
    assert.doesNotThrow(() => vm.runInNewContext(ledgerScripts.at(-1), ledgerRuntime));
    assert.deepEqual(ledgerAlerts, []);
    assert.equal(pendingRemoved, true);
    assert.equal(ledgerBody.dataset.loaded, "true");
    assert.equal(ledgerBody.dataset.sourceMode, "raw");
    const storefrontApp = fs.readFileSync(
      path.join(__dirname, "storefront", "app.js"),
      "utf8",
    );
    assert.match(storefrontApp, /assets\/images\/github\.svg/);
    assert.match(storefrontApp, /assets\/images\/javascript\.svg/);
    assert.match(storefrontApp, /assets\/icons\/fluent\/code_20_regular\.svg/);
    assert.doesNotMatch(
      storefrontApp,
      /cdn\.jsdelivr\.net|api\.iconify\.design\/simple-icons/,
    );
    const sandbox = fs.readFileSync(
      path.join(__dirname, "..", "sandbox", "index.html"),
      "utf8",
    );
    const sandboxDiagnostics = fs.readFileSync(
      path.join(__dirname, "..", "assets", "sandbox", "diagnostics.js"),
      "utf8",
    );
    assert.match(sandbox, /id="sandbox-demo-tools"/);
    assert.match(sandboxDiagnostics, /id=\"sandbox-overlay-demo\"/);
    assert.match(sandboxDiagnostics, /crawler\.overlay\.demo/);
    console.log("build registry smoke: ok");
  },
};

smoke.run();
