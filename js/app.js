/* Failure Chain Lab: pages, controls, charts and tables. No dependencies. */
"use strict";
(function () {
const E = window.ENGINE, L = window.LAB, X = L.X, { T, n, nice, clock, ps } = L, $ = id => document.getElementById(id);
const IDS = Object.keys(X), copy = o => JSON.parse(JSON.stringify(o)), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const P = {}; for (const id of IDS) P[id] = copy(X[id].defaults);
let page = "home", minute = 7, names = null, wave = { run: 0, round: 0, on: false }, timer = 0;

const cache = new Map();
function run(id, p) {
  const key = id + JSON.stringify(p); let r = cache.get(key);
  if (!r) { if (cache.size > 150) cache.clear(); r = E[X[id].model](p); cache.set(key, r); }
  return r;
}
const result = id => run(id, P[id]), article = id => run(id, X[id].defaults);
const verdict = id => X[id].verdict(result(id), p => run(id, p));
const ICON = { ok: "✓", warn: "!", bad: "✗" };
const applied = (p, rule) => Object.keys(rule).every(k => p[k] === rule[k]);

/* ---------- line chart with a crosshair ---------- */
function lineChart(el, o) {
  const w = Math.max(300, el.clientWidth), h = w < 520 ? 230 : 290, m = { l: 44, r: 14, t: 24, b: 40 };
  const top0 = o.top || Math.max(...o.series.flatMap(s => s.y)) * 1.08 || 1, unit = 10 ** Math.floor(Math.log10(top0 / 4)), tick = [1, 2, 2.5, 5, 10].map(q => q * unit).find(q => top0 / q <= 5), top = Math.ceil(top0 / tick) * tick;
  const x = v => m.l + v / o.xMax * (w - m.l - m.r), y = v => h - m.b - Math.min(v, top) / top * (h - m.t - m.b);
  let s = "";
  for (const b of o.bands || []) if (b.to > b.from) s += `<rect x="${x(b.from)}" y="${m.t}" width="${x(b.to) - x(b.from)}" height="${h - m.t - m.b}" fill="var(--panel)" stroke="var(--line)"/><text x="${x(b.from)}" y="${m.t - 8}">${b.label}</text>`;
  for (let v = 0; v <= top + 1e-9; v += tick) s += `<line x1="${x(0)}" x2="${x(o.xMax)}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${m.l - 7}" y="${y(v) + 4}" text-anchor="end">${nice(v)}</text>`;
  for (let v = 0; v <= o.xMax; v += o.every * (w < 520 ? 2 : 1)) s += `<text x="${x(v)}" y="${h - m.b + 17}" text-anchor="middle">${nice(v)}</text>`;
  s += `<text x="${x(o.xMax)}" y="${h - 5}" text-anchor="end">${o.xLabel}</text>`;
  for (const q of o.series) s += `<path d="${q.y.map((v, i) => (i ? "L" : "M") + x(o.x[i]).toFixed(1) + " " + y(v).toFixed(1)).join("")}" fill="none" stroke="var(--${q.color})" stroke-width="${q.dash ? 1.5 : 2}" stroke-linejoin="round" ${q.dash ? 'stroke-dasharray="6 4"' : q.gap ? 'stroke-dasharray="9 7"' : ""}/>`;
  for (const v of o.lines || []) s += `<line x1="${x(v.x)}" x2="${x(v.x)}" y1="${m.t}" y2="${y(0)}" stroke="var(--ink)" stroke-dasharray="2 3"/><text x="${x(v.x) + 5}" y="${m.t - 8}">${v.label}</text>`;
  el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" height="${h}" role="img" aria-label="${o.label}">${s}<g></g></svg><div class="tip" hidden></div>`;
  const g = el.querySelector("g"), tip = el.querySelector(".tip");
  el.onpointermove = e => {
    const b = el.getBoundingClientRect(), v = ((e.clientX - b.left) * w / b.width - m.l) / (w - m.l - m.r) * o.xMax;
    let i = 0; o.x.forEach((q, j) => { if (Math.abs(q - v) < Math.abs(o.x[i] - v)) i = j; });
    const px = x(o.x[i]);
    g.innerHTML = `<line x1="${px}" x2="${px}" y1="${m.t}" y2="${y(0)}" stroke="var(--sub)"/>` + o.series.map(q => `<circle cx="${px}" cy="${y(q.y[i])}" r="4" fill="var(--${q.color})" stroke="var(--bg)" stroke-width="2"/>`).join("");
    tip.innerHTML = `<b>${o.at(o.x[i])}</b>` + o.series.map(q => `<div>${q.name}: <b>${n(q.y[i], 1)}${o.unit}</b></div>`).join("");
    tip.hidden = false; const at = px * b.width / w;
    tip.style.top = "30px"; tip.style.left = (at + 14 + tip.offsetWidth > b.width ? Math.max(0, at - 14 - tip.offsetWidth) : at + 14) + "px";
  };
  el.onpointerleave = () => { tip.hidden = true; g.innerHTML = ""; };
}
const legend = list => `<div class="legend">` + list.map(([c, name, kind]) => `<span><i class="${kind || ""}" style="${kind === "sq" ? "background" : "border-color"}:var(--${c})"></i>${name}</span>`).join("") + `</div>`;
const box = (title, body, leg, id) => `<section class="box"${id ? ` id="${id}"` : ""}><div class="boxhead"><h3>${title}</h3>${leg ? legend(leg) : ""}</div>${body}</section>`;
const tens = a => Array.from({ length: a.length / 10 }, (_, i) => E.sum(a, 10 * i, 10 * i + 10) / 10);
const table = (head, rows) => `<div class="scroll"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
/* one row per rule set, with the other values of the reader; the name is a button that applies the rule */
function ruleRows(id, cells) {
  const rules = X[id].rules(), mine = rules.some(r => applied(P[id], r[1]));
  return (mine ? "" : `<tr class="cur"><th scope="row">${T("Your settings", "Deine Werte")}</th>${cells(result(id))}</tr>`) +
    rules.map(([name, rule], i) => `<tr class="${applied(P[id], rule) ? "cur" : ""}"><th scope="row"><button class="link" data-rule="${i}">${name}</button></th>${cells(run(id, { ...P[id], ...rule }))}</tr>`).join("");
}
const level = (v, want) => v >= 0.9 * want ? "ok" : v >= 0.5 * want ? "warn" : "bad";
const minuteCells = (r, marks, want) => E.minuteMeans(r.good, marks).map((v, i) => `<td class="${level(v, want(r, marks[i]))}">${n(v, 1)}</td>`).join("");

/* ---------- what each experiment shows below the verdict ---------- */
const SHOW = {
  chain(r) {
    const p = r.p, x = tens(r.good).map((_, i) => (i + 0.5) / 6), cap = x.map(v => p.speed * (v >= 2 && v < 2 + p.fault / 60 ? p.replicas - p.lost : p.replicas));
    const useful = T("Useful answers", "Nützliche Antworten"), sent = T("Requests sent, with retries", "Gesendete Anfragen, mit Wiederholungen"), room = T("Capacity", "Kapazität");
    return { html: box(T("20 minutes, requests per second", "20 Minuten, Anfragen pro Sekunde"), `<div class="chart" id="c1"></div>`, [["green", useful], ["amber", sent], ["grey", room, "dash"]]) +
      box(T("Useful answers per second in minute …", "Nützliche Antworten pro Sekunde in Minute …"), table([T("Rules", "Regeln")].concat(X.chain.marks), ruleRows("chain", q => minuteCells(q, X.chain.marks, q => q.p.load))) + `<p class="hint">${T("Every row uses your load, fault, patience and replicas. Click a name to apply its rules. With the article settings, these are Tables 2 and 11.", "Jede Zeile nutzt deine Last, deinen Fehler, deine Geduld und deine Replikate. Ein Klick auf den Namen übernimmt die Regeln. Mit den Werten des Artikels sind das die Tabellen 2 und 11.")}</p>`) +
      box(T("How long may the fault last, so that it heals by itself?", "Wie lange darf der Fehler dauern, damit er von selbst heilt?"), `<div id="heal">…</div>`),
      draw() {
        lineChart($("c1"), { x, xMax: 20, every: 2, xLabel: T("minutes", "Minuten"), unit: ps(), label: T("Useful answers and requests sent over time", "Nützliche Antworten und gesendete Anfragen im Zeitverlauf"), at: v => T("Minute ", "Minute ") + clock(v * 60 - 5),
          bands: [{ from: 2, to: 2 + p.fault / 60, label: T("switch gone", "Switch fehlt") }], lines: p.fix === "none" ? [] : [{ x: 10, label: T("intervention", "Eingriff") }],
          series: [{ name: room, y: cap, color: "grey", dash: 1 }, { name: sent, y: tens(r.sent), color: "amber" }, { name: useful, y: tens(r.good), color: "green" }] });
        heal(p);
      } };
  },
  pool(r) {
    const cells = q => [q.chat, q.search].map(v => `<td class="${v < 1 ? "ok" : v < 10 ? "warn" : "bad"}">${L.wait(v)}</td>`).join("") + `<td>${nice(q.refused)}</td>`;
    const buckets = 72, x = Array.from({ length: buckets }, (_, i) => (i + 0.5) / 6), y = { chat: [], search: [] };
    for (const [since, kind, w] of r.all) { const i = Math.floor(since / 10); if (i < buckets) { const b = y[kind][i] || (y[kind][i] = [0, 0]); b[0] += w; b[1]++; } }
    const mean = k => x.map((_, i) => y[k][i] ? y[k][i][0] / y[k][i][1] : 0), chat = "Chat", search = T("Search", "Suche");
    return { html: box(T("Same trouble, four designs", "Gleicher Ärger, vier Entwürfe"), table([T("Design", "Entwurf"), T("Chat waits, p95", "Chat wartet, p95"), T("Search waits, p95", "Suche wartet, p95"), T("Searches told at once", "Suchen mit sofortiger Antwort")], ruleRows("pool", cells)) + `<p class="hint">${T("Every row uses your load, workers and timeout. Click a name to apply it. With the article settings, this is Table 5.", "Jede Zeile nutzt deine Last, deine Worker und deinen Timeout. Ein Klick auf den Namen übernimmt den Entwurf. Mit den Werten des Artikels ist das Tabelle 5.")}</p>`) +
      box(T("Average wait for a worker, by time of arrival", "Mittlere Wartezeit auf einen Worker, nach Ankunftszeit"), `<div class="chart" id="c1"></div>`, [["blue", chat], ["amber", search, "dash"]]) +
      box(T("What are the workers doing?", "Was machen die Worker?"), `<div class="play"><label for="minute">${T("Minute", "Minute")} <b id="mm"></b></label><input type="range" id="minute" min="0" max="12" step="0.25" value="${minute}"></div><div id="workers" class="two"></div>`, [["blue", chat, "sq"], ["amber", search, "sq"], ["line", T("free", "frei"), "sq"]]),
      draw() {
        lineChart($("c1"), { x, xMax: 12, every: 1, xLabel: T("minutes", "Minuten"), unit: " s", label: T("Wait for a worker over time", "Wartezeit im Zeitverlauf"), at: v => T("Arrived at ", "Ankunft um ") + clock(v * 60 - 5), top: Math.max(1, ...mean("chat"), ...mean("search")) * 1.08,
          bands: [{ from: 3, to: r.end / 60, label: T("search hangs", "Suche hängt") }], series: [{ name: chat, y: mean("chat"), color: "blue" }, { name: search, y: mean("search"), color: "amber", gap: 1 }] });
        workers(r); $("minute").oninput = e => { minute = +e.target.value; workers(r); };
      } };
  },
  failover(r) {
    const p = r.p, x = tens(r.good).map((_, i) => (i + 0.5) / 6), useful = T("Useful answers, all users", "Nützliche Antworten, alle Nutzer"), own = T("of these, region B's own users", "davon eigene Nutzer von Region B"), sent = T("Requests sent, with retries", "Gesendete Anfragen, mit Wiederholungen"), room = T("Capacity", "Kapazität");
    return { html: box(T("20 minutes in region B, requests per second", "20 Minuten in Region B, Anfragen pro Sekunde"), `<div class="chart" id="c1"></div>`, [["green", useful], ["blue", own], ["amber", sent], ["grey", room, "dash"]]) +
      box(T("Useful answers per second in minute …", "Nützliche Antworten pro Sekunde in Minute …"), table([T("Door", "Tür")].concat(X.failover.marks), ruleRows("failover", q => minuteCells(q, X.failover.marks, (q, m) => { const k = q.openings.filter(t => t < 60 * m - 30).length; return q.p.home + q.p.guests * k / q.p.groups; }))) +
        `<p class="hint">${T("Green: at least 90 percent of the users who are already inside get an answer. Every row uses your other values. With the article settings, the first three rows are the results in Appendix D.", "Grün: Mindestens 90 Prozent der Nutzer, die schon drin sind, bekommen eine Antwort. Jede Zeile nutzt deine übrigen Werte. Mit den Werten des Artikels sind die ersten drei Zeilen die Ergebnisse aus Anhang D.")}</p><p class="hint">* ${T("Not in the Python program: the next group also waits until the queue holds less than one second of work.", "Nicht im Python-Programm: Die nächste Gruppe wartet zusätzlich, bis in der Schlange weniger als eine Sekunde Arbeit liegt.")}</p>`),
      draw() {
        lineChart($("c1"), { x, xMax: 20, every: 2, xLabel: T("minutes", "Minuten"), unit: ps(), label: T("Useful answers in region B over time", "Nützliche Antworten in Region B im Zeitverlauf"), at: v => T("Minute ", "Minute ") + clock(v * 60 - 5), lines: r.openings.map((t, i) => ({ x: t / 60, label: i ? "" : T("door opens", "Tür geht auf") })),
          series: [{ name: room, y: x.map(() => p.room), color: "grey", dash: 1 }, { name: sent, y: tens(r.sent), color: "amber" }, { name: own, y: tens(r.home), color: "blue" }, { name: useful, y: tens(r.good), color: "green" }] });
      } };
  },
  switches(r) {
    const rows = r.rows.includes(r.mine) ? r.rows : r.rows.concat(r.mine).sort((a, b) => a.load - b.load);
    wave.on = false; wave.round = 0; if (wave.key !== JSON.stringify(r.p)) { wave.key = JSON.stringify(r.p); wave.run = Math.max(0, r.mine.runs.findIndex(q => q.long)); }
    return { html: box(T("60 attempts with your values", "60 Versuche mit deinen Werten"), `<div class="runs" id="runs">${r.mine.runs.map((q, i) => `<button data-run="${i}" class="${q.long ? "long" : ""}" aria-label="${T("Attempt", "Versuch")} ${i + 1}: ${q.long ? T("still going after 1 hour", "läuft nach 1 Stunde noch") : T("over after", "vorbei nach") + " " + clock(q.rounds * 5)}">${i + 1}</button>`).join("")}</div><p class="hint">${T("Click a number to watch this attempt below.", "Klicke eine Nummer an, um diesen Versuch unten anzusehen.")}</p>`, [["amber", T("still going after 1 hour", "läuft nach 1 Stunde noch"), "sq"], ["line", T("died out", "ausgelaufen"), "sq"]]) +
      box(`<span id="wavename"></span>`, `<div class="play"><button id="play" class="primary"></button><input type="range" id="round" min="0" value="0" aria-label="${T("Time", "Zeit")}"><b id="wavetime"></b></div><div class="dots" id="dots" style="margin:10px 0"></div><div class="chart" id="c1"></div>`, [["amber", T("switch is down", "Vermittlung ist unten"), "sq"], ["line", T("working", "arbeitet"), "sq"]]) +
      box(T("Quiet evening or busy afternoon", "Ruhiger Abend oder voller Nachmittag"), table([T("Calls per second", "Anrufe pro Sekunde"), T("One reset causes", "Ein Neustart löst aus"), T("Still going after 1 hour", "Laufen nach 1 Stunde noch"), T("Switches down", "Vermittlungen unten")],
        rows.map(q => `<tr class="${q === r.mine ? "cur" : ""}"><th scope="row"><button class="link" data-load="${q.load}">${nice(q.load)}</button></th><td>${n(q.r, 1)}</td><td class="${q.long ? q.long < 30 ? "warn" : "bad" : "ok"}">${q.long} ${T("of", "von")} 60</td><td>${n(q.down)}</td></tr>`).join("")) + `<p class="hint">${T("With the article settings, these are the results of switches.py in Appendix D.", "Mit den Werten des Artikels sind das die Ergebnisse von switches.py in Anhang D.")}</p>`),
      draw() { showWave(r); } };
  },
  slow(r) {
    const p = r.p, x = Array.from({ length: 61 }, (_, i) => i / 2), y = x.map(extra => E.slow({ ...p, extra }).busy), need = T("Workers needed", "Nötige Worker"), have = T("Workers available", "Vorhandene Worker");
    return { html: box(T("Workers needed, by extra delay", "Nötige Worker, nach zusätzlicher Verzögerung"), `<div class="chart" id="c1"></div>`, [["amber", need], ["grey", have, "dash"]]) + commands("slow", p, T("Needs Toxiproxy and a local service on port 8000. The second curl should show status 200 and about " + nice(p.extra) + " s more than the first.", "Braucht Toxiproxy und einen lokalen Dienst auf Port 8000. Der zweite curl-Aufruf sollte Status 200 zeigen und etwa " + nice(p.extra) + " s länger dauern als der erste.")),
      draw() { lineChart($("c1"), { x, xMax: 30, every: 5, xLabel: T("extra delay, seconds", "zusätzliche Verzögerung, Sekunden"), unit: "", label: need, at: v => "+ " + nice(v) + " s", lines: [{ x: p.extra, label: T("you", "du") }], series: [{ name: have, y: x.map(() => p.workers), color: "grey", dash: 1 }, { name: need, y, color: "amber" }] }); } };
  },
  sick(r) {
    const p = r.p, top = Math.max(r.left, p.safe) * 1.15, line = `<u style="left:${p.safe / top * 100}%"></u>`, c = (ok, s) => `<li><span class="status ${ok ? "ok" : "bad"}">${ok ? "✓" : "✗"}</span> ${s}</li>`;
    return { html: box(T("The three criteria of the drill", "Die drei Kriterien der Übung"), `<ul class="checks">${c(r.fast, T(`Out of rotation within 10 seconds: ${L.sec(p.seconds)}`, `In höchstens 10 Sekunden aus der Verteilung: ${L.sec(p.seconds)}`))}${c(r.calm, T(`Retries not above 10 percent: ${n(r.retries * 100, 1)}%`, `Wiederholungen nicht über 10 Prozent: ${n(r.retries * 100, 1)} %`))}${c(r.room, T(`No healthy replica above its safe load of ${nice(p.safe)}/s: ${n(r.left, 1)}/s`, `Kein gesundes Replikat über seiner sicheren Last von ${nice(p.safe)}/s: ${n(r.left, 1)}/s`))}</ul>`) +
      box(T("Load per replica after the loss, with retries", "Last pro Replikat nach dem Verlust, mit Wiederholungen"), Array.from({ length: p.replicas }, (_, i) => `<div class="bar"><span>${T("Replica", "Replikat")} ${i + 1}</span><div>${i ? `<i class="${r.room ? "" : "over"}" style="width:${r.left / top * 100}%"></i>` : ""}${line}</div><b>${i ? n(r.left, 1) + ps() : T("out", "draußen")}</b></div>`).join("") + `<p class="hint">${T("Dashed line: the safe load.", "Gestrichelte Linie: die sichere Last.")}</p>`) +
      commands("sick", p, T("Only on an isolated test machine with NVIDIA GPUs, with DCGM's host engine started with DCGM_ENABLE_INJECTION_APIS=1. These commands come from NVIDIA's documentation and weren't tested for the article. The sliders don't change them.", "Nur auf einer isolierten Testmaschine mit NVIDIA-GPUs, deren DCGM-Host-Engine mit DCGM_ENABLE_INJECTION_APIS=1 gestartet wurde. Die Befehle stammen aus NVIDIAs Dokumentation und wurden für den Artikel nicht getestet. Die Regler ändern sie nicht.")), draw() {} };
  },
  multi(r) {
    const nm = layerNames(), all = [[T("The user", "Der Nutzer"), 1]].concat(r.steps.map((v, i) => [nm[i], v]));
    return { html: box(T("Requests that reach each layer's target, per click", "Anfragen hinter jeder Schicht, pro Klick"), all.map(([name, v]) => `<div class="bar"><span>${esc(name)}</span><div><i class="${v > 10 ? "over" : ""}" style="width:${v / r.factor * 100}%"></i></div><b>${nice(v)}</b></div>`).join("") + `<p class="hint">${T("Worst case: the last layer answers nobody, and every layer uses all its attempts.", "Schlimmster Fall: Die letzte Schicht antwortet niemandem, und jede Schicht nutzt alle ihre Versuche.")}</p>`), draw() {} };
  }
};
const commands = (id, p, hint) => box(T("Try it for real", "In echt ausprobieren"), `<pre id="cmd">${esc(X[id].commands(p))}</pre><button data-copy="1">${T("Copy", "Kopieren")}</button><p class="hint">${hint}</p>`);
const layerNames = () => P.multi.layers.map((_, i) => names && names[i] !== undefined ? names[i] : X.multi.names()[i] || `${T("Layer", "Schicht")} ${i + 1}`);

/* the table with the longest healing fault takes many runs, so it fills in between two frames */
let healJob = 0;
function heal(p) {
  const id = ++healJob, loads = [24, 30, 33, 36, 40], rows = []; if (!loads.includes(p.load)) { loads.push(p.load); loads.sort((a, b) => a - b); }
  (function next() {
    if (id !== healJob || !$("heal")) return;
    const load = loads[rows.length], q = { ...p, load }; delete q.fault;
    const key = "heal" + JSON.stringify(q); let s = cache.get(key); if (s === undefined) { s = E.longestFault(q); cache.set(key, s); }
    rows.push(`<tr class="${load === p.load ? "cur" : ""}"><th scope="row">${nice(load)}${ps()}</th><td class="${p.fault <= s ? "ok" : "bad"}">${s >= 630 ? T("630 s or more", "630 s oder mehr") : s ? T("about ", "etwa ") + s + " s" : T("hardly any", "fast keiner")}</td></tr>`);
    $("heal").innerHTML = table([T("New requests", "Neue Anfragen"), T("Longest fault that heals by itself", "Längster Fehler, der von selbst heilt")], rows.join("")) + `<p class="hint">${T("With your retry rules, patience and replicas, without an intervention, found by halving in steps of about 10 seconds. Red: your fault lasts longer. With the article settings, this is Table 3.", "Mit deinen Regeln, deiner Geduld und deinen Replikaten, ohne Eingriff, durch Halbieren auf etwa 10 Sekunden genau gesucht. Rot: Dein Fehler dauert länger. Mit den Werten des Artikels ist das Tabelle 3.")}</p>`;
    if (rows.length < loads.length) setTimeout(next, 0);
  })();
}
function workers(r) {
  const s = r.samples[Math.min(r.samples.length - 1, Math.round(minute * 12))], p = r.p; $("mm").textContent = clock(minute * 60);
  const part = (name, size, chat, search, key) => { const w = (s.waiting.find(q => q[0] === key) || [0, 0])[1]; return `<div><h3>${name}: ${chat + search} ${T("of", "von")} ${size} ${T("busy", "belegt")}, ${nice(w)} ${T("waiting", "warten")}</h3><div class="dots">${Array.from({ length: size }, (_, i) => `<i class="${i < search ? "search" : i < search + chat ? "chat" : ""}"></i>`).join("")}</div></div>`; };
  $("workers").innerHTML = p.walls ? part(T("Chat pool", "Chat-Pool"), r.chatPool, s.chat, 0, "chat") + part(T("Search pool", "Such-Pool"), p.workers - r.chatPool, 0, s.search, "search") : part(T("One pool", "Ein Pool"), p.workers, s.chat, s.search, "all");
}
function showWave(r) {
  const q = r.mine.runs[wave.run], trail = E.watchCrash({ ...r.p }, q.start), slider = $("round");
  document.querySelectorAll("[data-run]").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.run === wave.run)));
  $("wavename").textContent = `${T("Attempt", "Versuch")} ${wave.run + 1}: ${q.long ? T("still going after 1 hour", "läuft nach 1 Stunde noch") : T("over after ", "vorbei nach ") + clock(q.rounds * 5) + " min"}`;
  $("dots").innerHTML = "<i></i>".repeat(r.p.switches); const dots = [...$("dots").children]; slider.max = trail.length;
  const paint = () => { const s = trail[wave.round]; dots.forEach((d, i) => d.className = s && s.down[i] ? "down" : ""); slider.value = wave.round; $("wavetime").textContent = `${clock(wave.round * 5)} min, ${s ? s.count : 0} ${T("down", "unten")}`; $("play").textContent = wave.on ? T("❚❚ Pause", "❚❚ Pause") : T("▶ Play", "▶ Abspielen"); };
  clearInterval(timer); wave.on = false; wave.round = 0; paint();
  $("play").onclick = () => { wave.on = !wave.on; clearInterval(timer); if (wave.on) { if (wave.round >= trail.length) wave.round = 0; timer = setInterval(() => { if (!$("dots")) return clearInterval(timer); if (++wave.round >= trail.length) { wave.round = trail.length; wave.on = false; clearInterval(timer); } paint(); }, 200); } paint(); };
  slider.oninput = () => { wave.on = false; clearInterval(timer); wave.round = +slider.value; paint(); };
  const x = Array.from({ length: E.ROUNDS }, (_, i) => i / 12);
  lineChart($("c1"), { x, xMax: 60, every: 10, xLabel: T("minutes", "Minuten"), unit: "", label: T("Switches down over one hour", "Vermittlungen unten im Lauf einer Stunde"), at: v => clock(v * 60) + " min", top: Math.max(5, ...trail.map(s => s.count)) * 1.05, series: [{ name: T("Switches down", "Vermittlungen unten"), y: x.map((_, i) => trail[i] ? trail[i].count : 0), color: "amber" }] });
}

/* ---------- pages ---------- */
const nearest = (s, v) => s.reduce((b, q, i) => Math.abs(q - v) < Math.abs(s[b] - v) ? i : b, 0);
function knob(id, c) {
  const v = P[id][c.k], changed = v !== X[id].defaults[c.k], cls = `ctl${changed ? " changed" : ""}${c.off ? " off" : ""}`;
  if (c.opts) return `<div class="${cls}" id="k-${c.k}"><div class="row"><span class="name">${c.name}</span></div><div class="opts" role="group" aria-label="${c.name}">${c.opts.map(([o, l]) => `<button data-k="${c.k}" data-v="${o}" aria-pressed="${o === v}">${l}</button>`).join("")}</div></div>`;
  const [min, max, step, val] = c.steps ? [0, c.steps.length - 1, 1, nearest(c.steps, v)] : [c.min, c.max, c.step, v];
  return `<div class="${cls}" id="k-${c.k}"><div class="row"><label class="name" for="i-${c.k}">${c.name}</label><output>${c.show(v)}</output></div><input type="range" id="i-${c.k}" data-k="${c.k}" min="${min}" max="${max}" step="${step}" value="${val}" aria-valuetext="${c.show(v)}"></div>`;
}
function renderKnobs(id, keep) {
  const x = X[id], list = x.knobs(P[id]);
  for (const c of list) {                      /* keep the slider in use, replace the others */
    const old = $("k-" + c.k); if (!old) continue;
    const el = document.createElement("div"); el.innerHTML = knob(id, c);
    if (c.k === keep && !c.opts) { old.className = el.firstChild.className; old.querySelector("output").textContent = c.show(P[id][c.k]); old.querySelector("input").setAttribute("aria-valuetext", c.show(P[id][c.k])); }
    else if (old.outerHTML !== el.innerHTML) old.replaceWith(el.firstChild);
  }
  document.querySelectorAll("[data-try]").forEach(b => b.setAttribute("aria-pressed", String(same({ ...x.defaults, ...x.tries()[b.dataset.try][1] }, P[id]))));
}
const layers = () => `<h3>${T("Layers and attempts", "Schichten und Versuche")}</h3>` + layerNames().map((name, i) => `<div class="layer"><input id="n-${i}" data-name="${i}" value="${esc(name)}" maxlength="24" aria-label="${T("Name of layer", "Name der Schicht")} ${i + 1}"><button data-layer="${i}" data-d="-1" aria-label="${esc(name)}: ${T("fewer attempts", "weniger Versuche")}">−</button><b>${P.multi.layers[i]}</b><button data-layer="${i}" data-d="1" aria-label="${esc(name)}: ${T("more attempts", "mehr Versuche")}">+</button></div>`).join("") +
  `<div class="opts"><button data-add="1">${T("Add a layer", "Schicht hinzufügen")}</button><button data-add="-1">${T("Remove the last", "Letzte entfernen")}</button></div>`;
function renderOut(id) {
  const x = X[id], r = result(id), a = article(id), [st, head, text] = verdict(id), s = SHOW[id](r);
  $("out").innerHTML = `<div class="verdict ${st}" aria-live="polite"><h3>${ICON[st]} ${head}</h3><p>${text}</p></div><div class="tiles">` + x.tiles(r, a).map(([l, v, w]) => `<div class="tile"><small>${l}</small><b>${v}</b><span>${T("Article: ", "Artikel: ")}${w}</span></div>`).join("") + `</div>` + s.html;
  s.draw();
}
function renderLab(id) {
  const x = X[id];
  $("main").innerHTML = `<div class="page"><h2>${x.nr}. ${x.title()}</h2><p class="lead">${x.lead()}</p><div class="chips"><b>${T("Try this:", "Probier mal:")}</b>${x.tries().map(([l], i) => `<button data-try="${i}">${l}</button>`).join("")}</div>
  <div class="lab"><div class="knobs"><div class="head"><h3>${T("Your values", "Deine Werte")}</h3><button data-reset="1">${T("Reset", "Zurücksetzen")}</button></div>${x.knobs(P[id]).map(c => knob(id, c)).join("")}<div id="layers">${id === "multi" ? layers() : ""}</div><p class="hint">${x.formula ? T("This experiment is calculated with a formula.", "Dieses Experiment wird mit einer Formel gerechnet.") : T(`Same model as ${x.py} in the article.`, `Gleiches Modell wie ${x.py} im Artikel.`)}</p></div><div class="out" id="out"></div></div></div>`;
  renderKnobs(id); renderOut(id);
}
function renderHome() {
  $("main").innerHTML = `<div class="page"><h2>${T("Seven experiments, seven outcomes", "Sieben Experimente, sieben Ergebnisse")}</h2><p class="lead">${T("Open an experiment, change the values, and see what happens. This page always shows the outcome with your current values. They start with the settings of the article.", "Öffne ein Experiment, ändere die Werte und sieh, was passiert. Diese Seite zeigt immer das Ergebnis mit deinen aktuellen Werten. Am Anfang sind es die Werte des Artikels.")}</p><div class="over">` + IDS.map(id => {
    const x = X[id], [st, head, text] = verdict(id), mine = !same(P[id], x.defaults);
    return `<article class="${st}"><div><h3>${x.nr}. ${x.title()}</h3><p class="q">${x.ask()}</p></div><div><p class="status ${st}" style="white-space:normal">${ICON[st]} ${head}</p><p>${text}</p><p class="q">${mine ? T("With your values", "Mit deinen Werten") : T("With the values of the article", "Mit den Werten des Artikels")}</p></div><button class="primary" data-open="${id}" aria-label="${T("Open", "Öffnen")}: ${x.title()}">${T("Open", "Öffnen")}</button></article>`;
  }).join("") + `</div></div>`;
}
function render() {
  clearInterval(timer); healJob++;
  document.documentElement.lang = L.lang; document.title = "Failure Chain Lab";
  $("title").textContent = "Failure Chain Lab"; $("subtitle").textContent = T("Part 24 of “Learning by Doing: AI Data Centers & AI Networking Infrastructure” · Failure chains and containment", "Teil 24 von „Learning by Doing: AI Data Centers & AI Networking Infrastructure“ · Fehlerketten und Eindämmung");
  for (const l of ["en", "de"]) $("lang-" + l).setAttribute("aria-pressed", String(l === L.lang));
  $("tabs").innerHTML = [["home", T("Overview", "Übersicht")]].concat(IDS.map(id => [id, X[id].nr + ". " + X[id].tab()])).map(([id, l]) => `<button data-open="${id}" aria-pressed="${id === page}">${l}</button>`).join("");
  $("foot").innerHTML = `<p>${T("These are models, not measurements: they show the mechanism, and the numbers depend on the assumptions. Don't plan capacity with them. Everything runs in your browser, and nothing is sent anywhere.", "Das sind Modelle, keine Messungen: Sie zeigen den Mechanismus, und die Zahlen hängen von den Annahmen ab. Bitte keine Kapazität damit planen. Alles läuft in deinem Browser, nichts wird verschickt.")}</p>`;
  if (page === "home") renderHome(); else renderLab(page);
  writeHash();
}

/* ---------- input ---------- */
let later = 0;
function changed(keep) { renderKnobs(page, keep); writeHash(); clearTimeout(later); const id = page; later = setTimeout(() => { if (page === id) renderOut(id); }, id === "switches" ? 140 : 25); }
$("main").addEventListener("input", e => {
  const d = e.target.dataset;
  if (d.name !== undefined) { names = layerNames(); names[d.name] = e.target.value; renderOut("multi"); return; }
  if (!d.k) return;
  const c = X[page].knobs(P[page]).find(q => q.k === d.k); P[page][d.k] = c.steps ? c.steps[+e.target.value] : +e.target.value;
  if (page === "chain" && d.k === "replicas") P.chain.lost = Math.min(P.chain.lost, P.chain.replicas);
  changed(d.k);
});
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset, x = X[page];
  const layersNow = () => { $("layers").innerHTML = layers(); changed(); };
  if (d.open) { page = d.open; render(); scrollTo(0, 0); }
  else if (d.k) { P[page][d.k] = typeof x.defaults[d.k] === "number" ? +d.v : d.v; changed(); }
  else if (d.try !== undefined) { P[page] = copy({ ...x.defaults, ...x.tries()[d.try][1] }); if (page === "multi") { names = null; layersNow(); } else changed(); }
  else if (d.rule !== undefined) { Object.assign(P[page], x.rules()[d.rule][1]); changed(); }
  else if (d.load) { P.switches.load = +d.load; changed(); }
  else if (d.reset) { P[page] = copy(x.defaults); if (page === "multi") { names = null; layersNow(); } else changed(); }
  else if (d.run) { wave.run = +d.run; showWave(result("switches")); }
  else if (d.layer) { const l = P.multi.layers; l[d.layer] = Math.min(9, Math.max(1, l[d.layer] + +d.d)); layersNow(); const again = document.querySelector(`[data-layer="${d.layer}"][data-d="${d.d}"]`); if (again) again.focus(); }
  else if (d.add) { const l = P.multi.layers; if (d.add > 0 && l.length < 8) l.push(1); if (d.add < 0 && l.length > 1) l.pop(); if (names) names.length = Math.min(names.length, l.length); layersNow(); }
  else if (d.copy) navigator.clipboard.writeText($("cmd").textContent).then(() => { b.textContent = T("Copied", "Kopiert"); }, () => { getSelection().selectAllChildren($("cmd")); });
});
for (const l of ["en", "de"]) $("lang-" + l).addEventListener("click", () => { L.lang = l; render(); });

/* ---------- address: #en, #en/chain, #de/chain/budget=10,bouncer=1 ---------- */
function writeHash() {
  const d = page === "home" ? {} : X[page].defaults, tail = Object.keys(d).filter(k => !same(P[page][k], d[k])).map(k => k + "=" + (Array.isArray(d[k]) ? P[page][k].join("-") : P[page][k])).join(",");
  try { history.replaceState(null, "", "#" + L.lang + (page === "home" ? "" : "/" + page + (tail ? "/" + tail : ""))); } catch (e) { /* embedded view without its own address */ }
}
function readHash() {
  const q = location.hash.slice(1).split("/"); L.lang = q[0] === "de" || q[0] === "en" ? q[0] : (navigator.language || "").toLowerCase().startsWith("de") ? "de" : "en";
  page = IDS.includes(q[1]) ? q[1] : "home"; if (page === "home") return;
  const x = X[page], p = P[page] = copy(x.defaults), pairs = (q[2] || "").split(",").map(s => s.split("="));
  if (page === "multi") { const v = pairs.find(s => s[0] === "layers"), l = v && (v[1] || "").split("-").map(Number); if (l && l.length <= 8 && l.every(k => Number.isInteger(k) && k > 0 && k < 10)) p.layers = l; }
  for (const c of x.knobs(p)) {                /* only values that the knobs allow */
    const kv = pairs.find(s => s[0] === c.k); if (!kv) continue; const v = parseFloat(kv[1]);
    if (c.opts) { const o = c.opts.find(o => String(o[0]) === kv[1]); if (o) p[c.k] = o[0]; }
    else if (isFinite(v)) p[c.k] = c.steps ? c.steps[nearest(c.steps, v)] : Math.min(c.max, Math.max(c.min, +(Math.round(v / c.step) * c.step).toFixed(2)));
  }
  if (page === "chain") p.lost = Math.min(p.lost, p.replicas);
}
window.addEventListener("hashchange", () => { readHash(); render(); });
let width = innerWidth, rs; window.addEventListener("resize", () => { if (innerWidth === width) return; width = innerWidth; clearTimeout(rs); rs = setTimeout(() => { if (page !== "home") renderOut(page); }, 100); });
readHash(); render();
})();
