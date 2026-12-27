/* Failure Chain Lab: the seven experiments. Knobs, suggestions, verdicts and all texts, English and German. */
"use strict";
(function () {
const E = window.ENGINE;
let lang = "en";
const T = (en, de) => lang === "de" ? de : en;
const n = (x, d = 0) => (d === 1 ? E.one(x) : x).toLocaleString(lang === "de" ? "de-DE" : "en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const nice = x => x.toLocaleString(lang === "de" ? "de-DE" : "en-US", { maximumFractionDigits: 2 });
const pct = x => nice(x) + (lang === "de" ? " %" : "%");
const clock = s => Math.floor(s / 60) + ":" + String(Math.round(s) % 60).padStart(2, "0");
const sec = s => s >= 172800 ? nice(s / 86400) + T(" days", " Tage") : s >= 7200 ? nice(s / 3600) + T(" hours", " Stunden") : s >= 120 && s % 60 === 0 ? nice(s / 60) + " min" : nice(s) + " s";
const wait = s => s < 0.05 ? "0 s" : n(s, 1) + " s";
const ps = () => T("/s", "/s"), rps = v => nice(v) + ps();
const many = (v, one, more) => `${nice(v)} ${v === 1 ? one : more}`;
const range = (k, min, max, step, name, show, more) => Object.assign({ k, min, max, step, name, show }, more);
const steps = (k, list, name, show, more) => Object.assign({ k, steps: list, name, show }, more);
const pick = (k, list, name, more) => Object.assign({ k, opts: list, name }, more);
const onOff = () => [[0, T("Off", "Aus")], [1, T("On", "An")]];
const seed = () => range("seed", 1, 20, 1, T("Random arrivals, variant", "Zufällige Ankünfte, Variante"), v => String(v));

const X = {};

/* ---------- 1 ---------- */
X.chain = {
  nr: 1, py: "chain.py", model: "chain", defaults: E.CHAIN,
  tab: () => T("Outage without an end", "Ausfall ohne Ende"),
  title: () => T("The Outage Without an End", "Der Ausfall ohne Ende"),
  ask: () => T("A switch is back after three minutes. Does the service come back as well?", "Ein Switch ist nach drei Minuten wieder da. Kommt auch der Dienst zurück?"),
  lead: () => T("At minute 2, a switch takes some of the replicas away. Users wait a few seconds, give up and try again. You set the rules, and the lab plays 20 minutes.",
    "In Minute 2 nimmt ein Switch einen Teil der Replikate mit. Die Nutzer warten ein paar Sekunden, geben auf und versuchen es noch einmal. Du bestimmst die Regeln, das Labor spielt 20 Minuten durch."),
  knobs: p => [
    range("load", 10, 90, 1, T("New requests", "Neue Anfragen"), rps),
    range("fault", 0, 600, 10, T("The switch is gone for", "Der Switch fehlt"), v => nice(v) + " s"),
    range("lost", 0, p.replicas, 1, T("Replicas behind this switch", "Replikate hinter diesem Switch"), v => `${v} ${T("of", "von")} ${p.replicas}`),
    range("attempts", 1, 6, 1, T("Attempts per user", "Versuche pro Nutzer"), v => v === 1 ? T("1, no retries", "1, keine Wiederholung") : String(v)),
    range("budget", 0, 100, 1, T("Retry budget", "Budget für Wiederholungen"), v => v ? pct(v) : T("no limit", "kein Limit"), { off: p.attempts === 1 }),
    pick("bouncer", onOff(), T("Short queue: an honest no at the door", "Kurze Schlange: ehrliches Nein an der Tür")),
    pick("fix", [["none", T("Nothing", "Nichts")], ["shed", T("Turn away 90% for 1 min", "1 min lang 90 % abweisen")], ["flush", T("Empty the queue", "Schlange leeren")], ["both", T("Both", "Beides")]], T("Your intervention at minute 10", "Dein Eingriff in Minute 10")),
    range("patience", 2, 60, 1, T("Patience of the users", "Geduld der Nutzer"), v => v + " s"),
    range("replicas", 2, 12, 1, T("Replicas in total", "Replikate insgesamt"), v => String(v)),
    seed()],
  tries: () => [
    [T("Article settings", "Werte des Artikels"), {}], [T("10% retry budget", "10 % Budget"), { budget: 10 }], [T("Budget and short queue", "Budget und kurze Schlange"), { budget: 10, bouncer: 1 }],
    [T("50% budget", "50 % Budget"), { budget: 50 }], [T("Patient users, 30 s", "Geduldige Nutzer, 30 s"), { patience: 30 }], [T("Better spread, only 2 lost", "Besser verteilt, nur 2 weg"), { lost: 2 }],
    [T("Same fault at night", "Gleicher Fehler nachts"), { load: 24 }], [T("Empty the queue at 10:00", "Schlange leeren um 10:00"), { fix: "flush" }]],
  verdict(r, run) {
    const p = r.p, cap = p.speed * p.replicas, last = E.sum(r.good, 1140) / 60, end = clock(120 + p.fault);
    if (p.load > cap) return ["bad", T("Too small, even without a fault", "Zu klein, auch ohne Fehler"), T(`${rps(p.load)} arrive, and all ${p.replicas} replicas together can do ${n(cap, 1)}${ps()}.`, `${rps(p.load)} kommen an, und alle ${p.replicas} Replikate zusammen schaffen ${n(cap, 1)}${ps()}.`)];
    if (r.back < 0) return ["bad", T("It doesn't come back", "Er kommt nicht zurück"),
      T(`All ${p.replicas} replicas are healthy again since ${end}. In the last minute, the service still receives ${n(E.sum(r.sent, 1140) / 60)} requests per second, can process ${n(cap)} and gives ${n(last)} useful answers. The trigger is gone, the loop stays.`,
        `Seit ${end} sind alle ${p.replicas} Replikate wieder gesund. In der letzten Minute bekommt der Dienst trotzdem ${n(E.sum(r.sent, 1140) / 60)} Anfragen pro Sekunde, schafft ${n(cap)} und liefert ${n(last)} nützliche Antworten. Der Auslöser ist weg, der Kreislauf bleibt.`)];
    if (r.back === 0) return ["ok", T("The users hardly notice", "Die Nutzer merken fast nichts"), T("The service never falls below 80 percent useful answers. No intervention needed.", "Der Dienst fällt nie unter 80 Prozent nützliche Antworten. Ein Eingriff ist nicht nötig.")];
    if (p.fix !== "none" && r.back > 600) {
      const alone = run({ ...p, fix: "none" });
      if (alone.back < 0) return ["warn", T(`Only your intervention ended it, at ${clock(r.back)}`, `Erst dein Eingriff hat es beendet, um ${clock(r.back)}`), T("Without it, the service would still be down at minute 20.", "Ohne ihn wäre der Dienst auch in Minute 20 noch weg.")];
    }
    const after = r.back - 120 - p.fault;
    return ["warn", T(`It comes back by itself at ${clock(r.back)}`, `Er kommt von selbst zurück, um ${clock(r.back)}`),
      after > 0 ? T(`The switch was back at ${end}. The queue and the retries kept the service down for another ${nice(after)} seconds.`, `Der Switch war um ${end} zurück. Schlange und Wiederholungen haben den Dienst noch ${nice(after)} Sekunden länger unten gehalten.`)
        : T(`The switch was back at ${end}, and the service with it.`, `Der Switch war um ${end} zurück und der Dienst mit ihm.`)];
  },
  tiles(r, a) {
    const lost = q => E.sum(q.arrived) - E.sum(q.good), worst = q => Math.max(...Array.from({ length: 18 }, (_, i) => E.sum(q.sent, 60 * i + 120, 60 * i + 180) / E.sum(q.arrived, 60 * i + 120, 60 * i + 180)));
    return [[T("Useful answers, last minute", "Nützliche Antworten, letzte Minute"), q => n(E.sum(q.good, 1140) / 60, 1) + ps()], [T("Back to normal", "Wieder normal"), q => q.back < 0 ? T("never", "nie") : q.back ? T("at ", "um ") + clock(q.back) : T("never away", "nie weg")],
      [T("Requests without a useful answer", "Anfragen ohne nützliche Antwort"), q => pct(Math.round(100 * Math.max(0, lost(q)) / E.sum(q.arrived)))], [T("Requests per user, worst minute", "Anfragen pro Nutzer, schlimmste Minute"), q => n(worst(q), 1) + "×"]].map(([l, f]) => [l, f(r), f(a)]);
  },
  rules: () => [[T("No retries", "Keine Wiederholung"), { attempts: 1, budget: 0, bouncer: 0, fix: "none" }], [T("3 attempts, no limit", "3 Versuche ohne Limit"), { attempts: 3, budget: 0, bouncer: 0, fix: "none" }],
    [T("3 attempts, 10% budget", "3 Versuche, 10 % Budget"), { attempts: 3, budget: 10, bouncer: 0, fix: "none" }], [T("Budget and short queue", "Budget und kurze Schlange"), { attempts: 3, budget: 10, bouncer: 1, fix: "none" }],
    [T("3 attempts, turn away 90% at 10:00", "3 Versuche, um 10:00 90 % abweisen"), { attempts: 3, budget: 0, bouncer: 0, fix: "shed" }], [T("3 attempts, empty the queue at 10:00", "3 Versuche, um 10:00 Schlange leeren"), { attempts: 3, budget: 0, bouncer: 0, fix: "flush" }], [T("3 attempts, both at 10:00", "3 Versuche, um 10:00 beides"), { attempts: 3, budget: 0, bouncer: 0, fix: "both" }]],
  marks: [2, 4, 6, 8, 10, 12, 15, 20]
};

/* ---------- 2 ---------- */
X.pool = {
  nr: 2, py: "pool.py", model: "pool", defaults: E.POOL,
  tab: () => T("Slow supplier", "Langsamer Zulieferer"),
  title: () => T("Somebody Else's Slowness", "Die Langsamkeit der anderen"),
  ask: () => T("The search provider hangs for five minutes. Do chat users who never searched have to wait?", "Der Suchanbieter hängt fünf Minuten. Müssen Chat-Nutzer warten, die gar nicht suchen wollten?"),
  lead: () => T("Every request occupies a worker. At minute 3, the search stops answering, and each search call blocks its worker until the timeout. Build a wall between the pools, or install a circuit breaker.",
    "Jede Anfrage belegt einen Worker. In Minute 3 antwortet die Suche nicht mehr, und jeder Suchaufruf blockiert seinen Worker bis zum Timeout. Baue eine Wand zwischen die Pools oder setze einen Circuit Breaker ein."),
  knobs: p => [
    pick("walls", [[0, T("One for everything", "Einer für alles")], [1, T("Chat and search apart", "Chat und Suche getrennt")]], T("Worker pools", "Worker-Pools")),
    pick("breaker", onOff(), "Circuit Breaker"),
    range("timeout", 2, 30, 1, T("Timeout of a search call", "Timeout eines Suchaufrufs"), v => v + " s"),
    range("workers", 10, 200, 5, T("Workers in total", "Worker insgesamt"), v => String(v)),
    range("chat", 5, 195, 1, T("Of these, reserved for chat", "Davon nur für Chat"), v => String(Math.min(v, p.workers - 1)), { off: !p.walls }),
    range("load", 5, 60, 1, T("Requests", "Anfragen"), rps),
    range("share", 5, 95, 5, T("Share that wants a search", "Anteil mit Suche"), pct),
    range("hang", 1, 8, 1, T("The search hangs for", "Die Suche hängt"), v => v + " min"),
    range("errors", 1, 20, 1, T("Breaker opens after timeouts in a row", "Breaker öffnet nach Timeouts in Folge"), v => String(v), { off: !p.breaker }),
    range("pause", 5, 60, 5, T("Breaker stays open for", "Breaker bleibt offen"), v => v + " s", { off: !p.breaker }),
    seed()],
  tries: () => [[T("Article settings", "Werte des Artikels"), {}], [T("Two pools", "Zwei Pools"), { walls: 1 }], [T("Circuit breaker", "Circuit Breaker"), { breaker: 1 }], [T("Both", "Beides"), { walls: 1, breaker: 1 }],
    [T("Just buy more: 100 workers", "Einfach mehr kaufen: 100 Worker"), { workers: 100 }], [T("100 workers, timeout 20 s", "100 Worker, Timeout 20 s"), { workers: 100, timeout: 20 }], [T("Short timeout, 3 s", "Kurzer Timeout, 3 s"), { timeout: 3 }]],
  verdict(r) {
    const c = r.chat, s = r.search, st = c < 1 ? (s < 10 ? "ok" : "warn") : c < 10 ? "warn" : "bad";
    const head = c < 1 ? T("Chat doesn't notice anything", "Der Chat merkt nichts davon") : c < 10 ? T(`Chat gets slower: up to ${wait(c)} of waiting`, `Der Chat wird langsamer: bis zu ${wait(c)} Wartezeit`) : T(`Chat goes down with the search: ${wait(c)} of waiting`, `Der Chat geht mit unter: ${wait(c)} Wartezeit`);
    const a = c >= 10 ? T("The waiting search calls occupy the workers that chat needs. ", "Die wartenden Suchaufrufe belegen die Worker, die der Chat braucht. ") : "";
    const b = r.refused ? T(`${nice(r.refused)} searches got an honest answer at once instead of a place in the line.`, `${nice(r.refused)} Suchen bekamen sofort eine ehrliche Antwort statt eines Platzes in der Schlange.`)
      : s >= 10 ? T(`Search users wait ${wait(s)} for a worker, and nobody tells them why.`, `Wer suchen will, wartet ${wait(s)} auf einen Worker, und niemand sagt ihm, warum.`) : T(`Searches wait ${wait(s)} for a worker, but while the provider hangs, each one still ends in a timeout.`, `Suchen warten ${wait(s)} auf einen Worker, aber solange der Anbieter hängt, endet trotzdem jede im Timeout.`);
    return [st, head, a + b];
  },
  tiles: (r, a) => [[T("Chat waits for a worker, p95", "Chat wartet auf Worker, p95"), q => wait(q.chat)], [T("Search waits for a worker, p95", "Suche wartet auf Worker, p95"), q => wait(q.search)], [T("Searches told at once", "Suchen mit sofortiger Antwort"), q => nice(q.refused)],
    [T("Workers all hanging searches would need", "Worker, die alle hängenden Suchen bräuchten"), q => n(q.p.load * q.p.share / 100 * q.p.timeout) + T(" of ", " von ") + (q.p.walls ? q.p.workers - q.chatPool : q.p.workers)]].map(([l, f]) => [l, f(r), f(a)]),
  rules: () => [[T("One pool", "Ein Pool"), { walls: 0, breaker: 0 }], [T("Two pools", "Zwei Pools"), { walls: 1, breaker: 0 }], [T("One pool, circuit breaker", "Ein Pool, Circuit Breaker"), { walls: 0, breaker: 1 }], [T("Two pools, circuit breaker", "Zwei Pools, Circuit Breaker"), { walls: 1, breaker: 1 }]]
};

/* ---------- 3 ---------- */
X.failover = {
  nr: 3, py: "failover.py", model: "failover", defaults: E.FAILOVER,
  tab: () => T("Opening the door", "Die Tür öffnen"),
  title: () => T("Opening the Door", "Die Tür öffnen"),
  ask: () => T("Region A fails, and its users move to region B. Does region B survive its guests?", "Region A fällt aus, und ihre Nutzer ziehen in Region B um. Übersteht Region B ihre Gäste?"),
  lead: () => T("At minute 1, region B gets the users of region A. Their first question is expensive, because region B doesn't know their conversations. Let them in all at once, or in groups.",
    "In Minute 1 bekommt Region B die Nutzer von Region A. Deren erste Frage ist teuer, weil Region B ihre Gespräche nicht kennt. Lass alle auf einmal herein oder in Gruppen."),
  knobs: p => [
    range("groups", 1, 10, 1, T("Let them in", "Einlass"), v => v === 1 ? T("all at once", "alle auf einmal") : T(`in ${v} groups`, `in ${v} Gruppen`)),
    range("interval", 15, 180, 15, T("Time between two groups", "Zeit zwischen zwei Gruppen"), v => v + " s", { off: p.groups === 1 }),
    pick("gate", [["clock", T("The clock", "Die Uhr")], ["queue", T("Clock and queue", "Uhr und Schlange")]], T("What opens the door for the next group?", "Was öffnet der nächsten Gruppe die Tür?"), { off: p.groups === 1 }),
    range("cold", 1, 5, 0.5, T("First question costs", "Die erste Frage kostet"), v => nice(v) + "×"),
    range("guests", 0, 60, 1, T("Requests from region A", "Anfragen aus Region A"), rps),
    range("home", 5, 60, 1, T("Region B's own requests", "Eigene Anfragen von Region B"), rps),
    range("room", 20, 150, 0.1, T("Capacity of region B", "Kapazität von Region B"), rps),
    range("attempts", 1, 6, 1, T("Attempts per user", "Versuche pro Nutzer"), v => String(v)),
    range("patience", 2, 60, 1, T("Patience of the users", "Geduld der Nutzer"), v => v + " s"),
    seed()],
  tries: () => [[T("Article settings", "Werte des Artikels"), {}], [T("Two halves", "Zwei Hälften"), { groups: 2 }], [T("Four quarters", "Vier Viertel"), { groups: 4 }], [T("Long conversations, two halves", "Lange Gespräche, zwei Hälften"), { groups: 2, cold: 3 }],
    [T("Four quarters in a hurry, by the clock", "Vier Viertel in Eile, nach der Uhr"), { groups: 4, cold: 3, interval: 30 }], [T("The same, but with a look at the queue", "Dasselbe, aber mit Blick auf die Schlange"), { groups: 4, cold: 3, interval: 30, gate: "queue" }], [T("All at once, warm caches", "Alle auf einmal, warme Caches"), { cold: 1 }]],
  verdict(r) {
    const p = r.p, own = E.sum(r.home, 1140) / 60, need = p.home + p.guests;
    if (need > p.room) return ["bad", T("Region B is too small for both", "Region B ist für beide zu klein"), T(`Together, they send ${rps(need)}, and there is room for ${rps(p.room)}. No door policy helps against that.`, `Zusammen schicken sie ${rps(need)}, und Platz ist für ${rps(p.room)}. Dagegen hilft keine Türpolitik.`)];
    if (r.back < 0) return ["bad", T("Region B goes down as well", "Region B geht auch unter"), T(`In the last minute, region B's own users get ${n(own)} useful answers per second instead of ${p.home}. They had nothing to do with it.`, `In der letzten Minute bekommen die eigenen Nutzer von Region B ${n(own)} nützliche Antworten pro Sekunde statt ${p.home}. Dabei hatten sie mit der Sache nichts zu tun.`)];
    if (r.inside < 0) return ["warn", T(`Only ${r.openings.length} of ${p.groups} groups got in`, `Nur ${r.openings.length} von ${p.groups} Gruppen sind drin`), T("The queue never got short enough, or the 20 minutes were over.", "Die Schlange wurde nie kurz genug, oder die 20 Minuten waren um.")];
    const inside = p.groups === 1 ? T("Everybody came in at 1:00.", "Alle kamen um 1:00 herein.") : T(`The last group came in at ${clock(r.inside)}.`, `Die letzte Gruppe kam um ${clock(r.inside)} herein.`);
    return r.back ? ["warn", T(`It wobbles, and is stable at ${clock(r.back)}`, `Es wackelt und ist um ${clock(r.back)} stabil`), inside] : ["ok", T("Everybody is inside and served", "Alle sind drin und werden bedient"), inside + " " + T("The own users of region B noticed nothing serious.", "Die eigenen Nutzer von Region B haben nichts Ernstes bemerkt.")];
  },
  tiles: (r, a) => [[T("Useful answers, last minute", "Nützliche Antworten, letzte Minute"), q => n(E.sum(q.good, 1140) / 60, 1) + ps()], [T("Of these, region B's own users", "Davon eigene Nutzer von Region B"), q => n(E.sum(q.home, 1140) / 60, 1) + ps()],
    [T("Everybody inside since", "Alle drin seit"), q => q.inside < 0 ? "–" : clock(q.inside)], [T("Work if all come at once", "Arbeit, wenn alle auf einmal kommen"), q => n(q.p.home + q.p.guests * q.p.cold) + T(" of ", " von ") + nice(q.p.room) + ps()]].map(([l, f]) => [l, f(r), f(a)]),
  rules: () => [[T("Everybody at once", "Alle auf einmal"), { groups: 1, gate: "clock" }], [T("Two halves", "Zwei Hälften"), { groups: 2, gate: "clock" }], [T("Four quarters", "Vier Viertel"), { groups: 4, gate: "clock" }], [T("Four quarters, clock and queue *", "Vier Viertel, Uhr und Schlange *"), { groups: 4, gate: "queue" }]],
  marks: [1, 2, 3, 4, 5, 6, 8, 10, 20]
};

/* ---------- 4 ---------- */
X.switches = {
  nr: 4, py: "switches.py", model: "switches", defaults: E.SWITCHES,
  tab: () => T("Bedminster 1990", "Bedminster 1990"),
  title: () => "Bedminster, 2:25 p.m.",
  ask: () => T("One telephone switch resets. Does the wave die out, or does it keep going?", "Eine Telefonvermittlung startet neu. Läuft die Welle aus, oder hört sie nicht mehr auf?"),
  lead: () => T("The telephone network of 1990 as a toy. A switch that comes back sends its waiting calls. If two of them hit the same neighbor within a few milliseconds, the neighbor resets as well. Each setting is tried 60 times for one hour.",
    "Das Telefonnetz von 1990 als Spielzeug. Eine Vermittlung, die zurückkommt, schickt ihre wartenden Anrufe los. Treffen zwei davon denselben Nachbarn innerhalb weniger Millisekunden, startet auch er neu. Jede Einstellung wird 60-mal eine Stunde lang ausprobiert."),
  knobs: () => [
    range("load", 0.1, 10, 0.1, T("Calls per second between two switches", "Anrufe pro Sekunde zwischen zwei Vermittlungen"), v => nice(v)),
    range("window", 1, 30, 1, T("Vulnerable time of the bug", "Verwundbare Zeit des Fehlers"), v => v + " ms"),
    range("switches", 10, 200, 1, T("Switches in the network", "Vermittlungen im Netz"), v => String(v)),
    range("seed", 1980, 2000, 1, T("Chance, variant", "Zufall, Variante"), v => String(v))],
  tries: () => [[T("Afternoon: 2 calls/s", "Nachmittag: 2 Anrufe/s"), {}], [T("Evening: 0.6 calls/s", "Abend: 0,6 Anrufe/s"), { load: 0.6 }], [T("On the edge: 1 call/s", "Auf der Kante: 1 Anruf/s"), { load: 1 }], [T("Rush hour: 5 calls/s", "Stoßzeit: 5 Anrufe/s"), { load: 5 }], [T("Better software: 2 ms", "Bessere Software: 2 ms"), { window: 2 }], [T("Smaller network: 40 switches", "Kleineres Netz: 40 Vermittlungen"), { switches: 40 }]],
  verdict(r) {
    const m = r.mine, R = T(`One reset causes ${n(m.r, 1)} further resets on average.`, `Ein Neustart löst im Schnitt ${n(m.r, 1)} weitere aus.`);
    if (!m.long) return ["ok", T("Every wave dies out", "Jede Welle läuft aus"), R + " " + (m.r < 1 ? T("Below 1, the wave has no future.", "Unter 1 hat die Welle keine Zukunft.") : T("That's slightly above 1, but a little luck still ended all 60 waves within the hour.", "Das liegt über 1, aber mit etwas Glück endeten trotzdem alle 60 Wellen innerhalb der Stunde."))];
    return [m.long === 60 ? "bad" : m.long >= 30 ? "bad" : "warn", T(`${m.long} of 60 waves are still going after an hour`, `${m.long} von 60 Wellen laufen nach einer Stunde noch`), R + " " + T(`On average, ${n(m.down)} of ${r.p.switches} switches are down. Only less traffic helps now.`, `Im Schnitt sind ${n(m.down)} von ${r.p.switches} Vermittlungen unten. Jetzt hilft nur weniger Verkehr.`)];
  },
  tiles: (r, a) => [[T("One reset causes (R)", "Ein Neustart löst aus (R)"), q => n(q.mine.r, 1)], [T("Still going after 1 hour", "Laufen nach 1 Stunde noch"), q => q.mine.long + T(" of 60", " von 60")], [T("Switches down, average", "Vermittlungen unten, im Schnitt"), q => q.mine.long ? n(q.mine.down) + T(" of ", " von ") + q.p.switches : "0"]].map(([l, f]) => [l, f(r), f(a)])
};

/* ---------- 5 ---------- */
X.slow = {
  nr: 5, model: "slow", defaults: E.SLOW, formula: true,
  tab: () => T("Make something slow", "Etwas langsam machen"),
  title: () => T("Make Something Slow", "Etwas langsam machen"),
  ask: () => T("A service answers late, but with status 200. How many workers does that cost?", "Ein Dienst antwortet spät, aber mit Status 200. Wie viele Worker kostet das?"),
  lead: () => T("In the article, Toxiproxy makes a real connection slow. A web page can't do that to your services, so this page calculates the effect with Little's law and writes the commands for you.",
    "Im Artikel macht Toxiproxy eine echte Verbindung langsam. Eine Webseite kann das mit deinen Diensten nicht, deshalb rechnet diese Seite die Wirkung mit Littles Gesetz aus und schreibt dir die passenden Befehle."),
  knobs: () => [
    range("extra", 0, 30, 0.5, T("Extra delay", "Zusätzliche Verzögerung"), v => nice(v) + " s"),
    steps("timeout", [0, 1, 2, 3, 5, 8, 10, 15, 20, 30, 60], T("Timeout of the caller", "Timeout des Aufrufers"), v => v ? v + " s" : T("none", "keiner")),
    range("calls", 0.2, 50, 0.2, T("Calls to this service", "Aufrufe dieses Dienstes"), rps),
    range("normal", 0.1, 5, 0.1, T("Normal answer time", "Normale Antwortzeit"), v => nice(v) + " s"),
    range("workers", 5, 200, 5, T("Workers of the caller", "Worker des Aufrufers"), v => String(v))],
  tries: () => [[T("Article settings", "Werte des Artikels"), {}], [T("The provider hangs", "Der Anbieter hängt"), { extra: 30 }], [T("It hangs, and there is no timeout", "Er hängt, und es gibt keinen Timeout"), { extra: 30, timeout: 0 }], [T("It hangs, timeout 3 s", "Er hängt, Timeout 3 s"), { extra: 30, timeout: 3 }], [T("Healthy", "Gesund"), { extra: 0 }]],
  verdict(r) {
    const p = r.p, status = r.cut ? T(`The caller gives up after ${nice(r.duration)} s.`, `Der Aufrufer gibt nach ${nice(r.duration)} s auf.`) : p.extra ? T(`Every call takes ${nice(r.duration)} s and still reports status 200, “OK.”`, `Jeder Aufruf dauert ${nice(r.duration)} s und meldet trotzdem Status 200, „OK“.`) : T("No extra delay.", "Keine zusätzliche Verzögerung.");
    if (r.busy > p.workers) return ["bad", T("The pool is full", "Der Pool ist voll"), status + " " + T(`${n(r.busy)} workers would be needed, and there are ${p.workers}. The line in front of it grows by ${n(r.growth, 1)} requests per second.`, `Nötig wären ${n(r.busy)} Worker, vorhanden sind ${p.workers}. Die Schlange davor wächst um ${n(r.growth, 1)} Anfragen pro Sekunde.`)];
    return [r.use > 0.7 ? "warn" : "ok", T(`${n(r.busy)} of ${p.workers} workers are busy with waiting`, `${n(r.busy)} von ${p.workers} Workern sind mit Warten beschäftigt`), status + " " + T(`Normally, it's ${n(r.before)}.`, `Normal sind es ${n(r.before)}.`)];
  },
  tiles: (r, a) => [[T("Duration of a call", "Dauer eines Aufrufs"), q => nice(q.duration) + " s"], [T("What the caller sees", "Was der Aufrufer sieht"), q => q.cut ? "Timeout" : "200 OK"], [T("Busy workers", "Belegte Worker"), q => n(q.busy)], [T("Most calls the pool can handle", "Mehr Aufrufe schafft der Pool nicht"), q => n(q.most, 1) + ps()]].map(([l, f]) => [l, f(r), f(a)]),
  commands: p => `toxiproxy-server &\ntoxiproxy-cli create -l localhost:8001 -u localhost:8000 search\ncurl -s -o /dev/null -w "%{http_code} after %{time_total} s\\n" http://localhost:8001/\n` + (p.extra ? `toxiproxy-cli toxic add -t latency -a latency=${Math.round(p.extra * 1000)} search\ncurl -s -o /dev/null -w "%{http_code} after %{time_total} s\\n" http://localhost:8001/\ntoxiproxy-cli toxic remove -n latency_downstream search` : "")
};

/* ---------- 6 ---------- */
X.sick = {
  nr: 6, model: "sick", defaults: E.SICK, formula: true,
  tab: () => T("Sick GPU", "Kranke GPU"),
  title: () => T("Pretend That a GPU Is Sick", "So tun, als wäre eine GPU krank"),
  ask: () => T("A GPU reports a memory error. How long does its replica still get customers?", "Eine GPU meldet einen Speicherfehler. Wie lange bekommt ihr Replikat noch Kunden?"),
  lead: () => T("In the article, NVIDIA's DCGM injects a false error on a real machine. This page can't reach your GPUs. It calculates what your alarm and your spare capacity are worth, if the sick replica answers nobody.",
    "Im Artikel meldet NVIDIAs DCGM einen erfundenen Fehler auf einer echten Maschine. Diese Seite kommt an deine GPUs nicht heran. Sie rechnet aus, was dein Alarm und deine Reserve wert sind, wenn das kranke Replikat niemandem mehr antwortet."),
  knobs: () => [
    steps("seconds", [1, 2, 5, 10, 20, 30, 60, 120, 300, 900, 3600, 14400, 86400, 259200], T("Until the replica leaves the rotation", "Bis das Replikat aus der Verteilung ist"), sec),
    range("load", 5, 90, 1, T("Requests to the service", "Anfragen an den Dienst"), rps),
    range("replicas", 2, 20, 1, T("Replicas", "Replikate"), v => String(v)),
    range("safe", 2, 20, 0.5, T("Safe load per replica", "Sichere Last pro Replikat"), rps),
    range("budget", 0, 100, 5, T("Retry budget", "Budget für Wiederholungen"), pct)],
  tries: () => [[T("The drill, passed", "Die Übung, bestanden"), {}], [T("Alarm after 5 minutes", "Alarm nach 5 Minuten"), { seconds: 300 }], [T("Somebody finds the entry on Thursday", "Jemand findet den Eintrag am Donnerstag"), { seconds: 259200 }], [T("One replica fewer", "Ein Replikat weniger"), { replicas: 5 }], [T("Generous retries, 50%", "Großzügige Wiederholungen, 50 %"), { budget: 50 }], [T("At night, 20 requests/s", "Nachts, 20 Anfragen/s"), { load: 20 }]],
  verdict(r) {
    const fail = [r.fast, r.calm, r.room].filter(x => !x).length, hit = T(`About ${n(r.hit)} requests run into the sick replica before it's taken out.`, `Etwa ${n(r.hit)} Anfragen laufen in das kranke Replikat, bevor es herausgenommen wird.`);
    return [!fail ? "ok" : r.room ? "warn" : "bad", !fail ? T("Drill passed", "Übung bestanden") : !r.room ? T("The healthy replicas are next", "Die gesunden Replikate sind die nächsten") : T(`${many(fail, "criterion", "criteria")} not met`, `${many(fail, "Kriterium", "Kriterien")} nicht erfüllt`), hit];
  },
  tiles: (r, a) => [[T("Requests that hit the sick replica", "Anfragen an das kranke Replikat"), q => n(q.hit)], [T("Load per healthy replica, with retries", "Last pro gesundem Replikat, mit Wiederholungen"), q => n(q.left, 1) + ps()], [T("Headroom after the loss, without retries", "Reserve nach dem Verlust, ohne Wiederholungen"), q => pct(Math.round(q.headroom * 100))]].map(([l, f]) => [l, f(r), f(a)]),
  commands: () => "dcgmi policy --set 0,0 -e\ndcgmi test --inject --gpuid 0 -f 319 -v 4"
};

/* ---------- 7 ---------- */
X.multi = {
  nr: 7, model: "multi", defaults: E.MULTI, formula: true,
  tab: () => T("Your multiplier", "Dein Multiplikator"),
  title: () => T("Count Your Own Multiplier", "Zähle deinen eigenen Multiplikator"),
  ask: () => T("The user clicks once. How often does the database hear about it?", "Der Nutzer klickt einmal. Wie oft hört die Datenbank davon?"),
  lead: () => T("Enter every layer between the user's finger and your most important database, and the number of attempts in each. If the last one fails, the attempts multiply.",
    "Trage jede Schicht zwischen dem Finger des Nutzers und deiner wichtigsten Datenbank ein, mit der Zahl der Versuche. Fällt die letzte aus, multiplizieren sich die Versuche."),
  knobs: () => [range("load", 1, 100, 1, T("Clicks by users", "Klicks der Nutzer"), rps)],
  names: () => T(["Browser", "Gateway", "Service", "Library", "Driver"], ["Browser", "Gateway", "Dienst", "Bibliothek", "Treiber"]),
  tries: () => [[T("Article: 3 attempts, 5 layers", "Artikel: 3 Versuche, 5 Schichten"), {}], [T("Only one layer repeats", "Nur eine Schicht wiederholt"), { layers: [1, 1, 3, 1, 1] }], [T("Everybody tries twice", "Alle versuchen es zweimal"), { layers: [2, 2, 2, 2, 2] }], [T("Nobody repeats", "Niemand wiederholt"), { layers: [1, 1, 1, 1, 1] }]],
  verdict: r => r.factor > 10 ? ["bad", T(`One click becomes ${nice(r.factor)} requests`, `Aus einem Klick werden ${nice(r.factor)} Anfragen`), T("That's more than ten. You know what you're doing next week.", "Das sind mehr als zehn. Du weißt, was du nächste Woche machst.")]
    : r.factor > 1 ? ["ok", T(`One click becomes ${nice(r.factor)} requests at most`, `Aus einem Klick werden höchstens ${nice(r.factor)} Anfragen`), T("Not more than ten. A retry budget would make it smaller still.", "Nicht mehr als zehn. Ein Budget für Wiederholungen macht es noch kleiner.")]
      : ["ok", T("One click stays one request", "Ein Klick bleibt eine Anfrage"), T("Nothing multiplies. But nobody repairs a short hiccup either.", "Nichts multipliziert sich. Aber einen kurzen Schluckauf fängt auch niemand ab.")],
  tiles: (r, a) => [[T("Multiplier, worst case", "Multiplikator, schlimmster Fall"), q => nice(q.factor) + "×"], [T("Requests at the last layer", "Anfragen an der letzten Schicht"), q => nice(q.load) + ps()]].map(([l, f]) => [l, f(r), f(a)])
};

window.LAB = { X, T, n, nice, pct, clock, sec, wait, ps, get lang() { return lang; }, set lang(v) { lang = v; } };
})();
