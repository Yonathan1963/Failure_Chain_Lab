/* Prints the four tables of Appendix D (Part 24) with the engine of the web page and
   compares them, character by character, with the output of the Python programs.
   Run with: node tests/check-article-numbers.js */
"use strict";
const fs = require("fs"), path = require("path"), E = require("../js/engine.js");
const pad = (x, n) => String(x).padStart(n), f1 = (x, n) => pad(E.one(x).toFixed(1), n);
const out = {};

{ const marks = [2, 4, 6, 8, 10, 12, 15, 20], rows = [["no retries", { attempts: 1 }], ["3 attempts", {}], ["3 attempts, 10% budget", { budget: 10 }],
    ["budget and a bouncer", { budget: 10, bouncer: 1 }], ["3 attempts, shed at 10:00", { fix: "shed" }], ["3 attempts, flush at 10:00", { fix: "flush" }], ["3 attempts, both at 10:00", { fix: "both" }]];
  out.chain = "useful answers/s in minute " + marks.map(m => pad(m, 6)).join("") + "\n" +
    rows.map(([n, p]) => n.padEnd(27) + E.minuteMeans(E.chain(p).good, marks).map(x => f1(x, 6)).join("") + "\n").join("") +
    "\nlongest fault that heals by itself, with 3 attempts\n" +
    [24, 30, 33, 36, 40].map(load => { const s = E.longestFault({ load }); return `${load} requests/s: about ${s} s${s >= 630 ? " or more" : ""}\n`; }).join(""); }

{ const rows = [["one pool", 0, 0], ["two pools", 1, 0], ["one pool, circuit breaker", 0, 1], ["two pools, circuit breaker", 1, 1]];
  out.pool = "p95 of the wait for a worker         chat   search   told at once\n" +
    rows.map(([n, walls, breaker]) => { const r = E.pool({ walls, breaker }); return `${n.padEnd(30)} ${f1(r.chat, 8)} s ${f1(r.search, 6)} s ${pad(r.refused, 14)}\n`; }).join(""); }

{ const marks = [1, 2, 3, 4, 5, 6, 8, 10, 20];
  out.failover = "useful answers/s in minute" + marks.map(m => pad(m, 6)).join("") + "\n" +
    [["everybody at once", 1], ["two halves", 2], ["four quarters", 4]].map(([n, groups]) => n.padEnd(26) + E.minuteMeans(E.failover({ groups }).good, marks).map(x => f1(x, 6)).join("") + "\n").join(""); }

out.switches = "calls/s   one reset causes   still going after 1 hour   switches down\n" +
  E.switches({}).rows.map(r => `${pad(r.load, 7)} ${f1(r.r, 18)} ${pad(r.long, 19)} of 60 ${pad(r.down.toFixed(0), 15)}\n`).join("");

let bad = 0;
for (const name in out) {
  const want = fs.readFileSync(path.join(__dirname, "../python/expected", name + ".txt"), "utf8").replace(/\r/g, "").split("\n"), got = out[name].split("\n");
  const wrong = want.map((l, i) => i).filter(i => want[i] !== got[i]);
  if (wrong.length || want.length !== got.length) { bad++; console.log(`DIFFERENT  ${name}`); for (const i of wrong) console.log(`  Python: ${want[i]}\n  page:   ${got[i]}`); }
  else console.log(`same       ${name}.py`);
}
console.log(bad ? `${bad} of 4 tables differ.` : "All four tables match the Python programs.");
process.exit(bad ? 1 : 0);
