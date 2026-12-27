/* Failure Chain Lab: the models behind the seven experiments.
   Experiments 1 to 4 are the Python programs chain.py, pool.py, failover.py and
   switches.py (Appendix D of Part 24) with the same random numbers, so the default
   settings give exactly the numbers of the article. Experiments 5 to 7 are formulas.
   Runs in the browser and in Node.js. No dependencies. */
"use strict";
(function (root) {

/* Mersenne Twister, seeded like Python's random.Random(seed) for small integers */
function Random(seed) {
  const N = 624;
  let mt = new Uint32Array(N), idx = N;
  mt[0] = 19650218;
  for (let i = 1; i < N; i++) mt[i] = Math.imul(1812433253, mt[i - 1] ^ (mt[i - 1] >>> 30)) + i;
  let i = 1;
  const wrap = () => { if (++i >= N) { mt[0] = mt[N - 1]; i = 1; } };
  for (let k = N; k; k--) { mt[i] = (mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1664525)) + seed; wrap(); }
  for (let k = N - 1; k; k--) { mt[i] = (mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1566083941)) - i; wrap(); }
  mt[0] = 0x80000000;
  function int32() {
    if (idx >= N) {
      for (let k = 0; k < N; k++) {
        const y = (mt[k] & 0x80000000) | (mt[(k + 1) % N] & 0x7fffffff);
        mt[k] = mt[(k + 397) % N] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
      }
      idx = 0;
    }
    let y = mt[idx++];
    y ^= y >>> 11; y ^= (y << 7) & 0x9d2c5680; y ^= (y << 15) & 0xefc60000; y ^= y >>> 18;
    return y >>> 0;
  }
  const random = () => ((int32() >>> 5) * 67108864 + (int32() >>> 6)) / 9007199254740992;
  return {
    random,
    uniform: (a, b) => a + (b - a) * random(),
    exponential: rate => -Math.log(1 - random()) / rate,
    oneToFive() { let r; do r = int32() >>> 29; while (r >= 5); return 1 + r; },   /* randint(1, 5) */
    save: () => [mt.slice(), idx],
    load(s) { mt = s[0].slice(); idx = s[1]; }
  };
}

const push = (map, key, value) => { const a = map.get(key); if (a) a.push(value); else map.set(key, [value]); };
const take = (map, key) => { const a = map.get(key); map.delete(key); return a || []; };
const sum = (a, from = 0, to = a.length) => { let s = 0; for (let i = from; i < to; i++) s += a[i]; return s; };
const minuteMeans = (a, marks) => marks.map(m => sum(a, 60 * m - 60, 60 * m) / 60);
const arrivals = (rnd, rate) => { let n = 0; for (let i = 0; i < 100; i++) n += rnd.random() < rate / 100; return n; };
/* A service is well again if the last minute was served (the test in chain.py) */
const healthy = (good, load) => sum(good, good.length - 60) > 55 * load;
/* When the service is back: the second after the last ten seconds in which fewer than 80 percent
   of the new requests got a useful answer. 0 = it was never away, -1 = still away at the end */
function backSince(good, fresh) {
  let g = 0, f = 0, last = -1;
  for (let t = 0; t < good.length; t++) {
    g += good[t]; f += fresh[t];
    if (t >= 10) { g -= good[t - 10]; f -= fresh[t - 10]; }
    if (t >= 60 && g < 0.8 * f) last = t;
  }
  return last < 0 ? 0 : last >= good.length - 60 ? -1 : last + 1;
}

/* ---------- experiment 1: chain.py ---------- */
const CHAIN = { load: 36, replicas: 6, lost: 3, fault: 180, attempts: 3, budget: 0, bouncer: 0, patience: 10, fix: "none", speed: 9.4, seed: 1 };
function chain(params) {                       /* budget in percent, 0 = no limit */
  const p = Object.assign({}, CHAIN, params), S = 1200, budget = p.budget / 100;
  const rnd = Random(p.seed), entered = new Map(), back = new Map();
  const shed = p.fix === "shed" || p.fix === "both", flush = p.fix === "flush" || p.fix === "both";
  const good = new Array(S).fill(0), sent = new Array(S).fill(0), arrived = new Array(S).fill(0), waiting = new Array(S).fill(0);
  let queue = [], head = 0, credit = 0, purse = 0;
  const again = (t, n) => {
    if (n < p.attempts && (!budget || purse >= 1)) { if (budget) purse -= 1; push(back, t + rnd.oneToFive(), n + 1); }
  };
  for (let t = 0; t < S; t++) {
    const speed = p.speed * (t >= 120 && t < 120 + p.fault ? p.replicas - Math.min(p.lost, p.replicas) : p.replicas);
    if (t === 600 && flush) { queue = []; head = 0; }
    const away = shed && t >= 600 && t < 660 ? 0.9 : 0;
    const fresh = arrivals(rnd, p.load);
    arrived[t] = fresh;
    if (budget) purse = Math.min(50, purse + budget * fresh);
    const tries = new Array(fresh).fill(1).concat(take(back, t));
    for (const n of tries) {
      sent[t]++;
      if (p.bouncer && queue.length - head > speed * p.patience / 2) again(t, n);
      else if (rnd.random() >= away) { const job = { since: t, attempt: n, served: false }; queue.push(job); push(entered, t, job); }
    }
    credit = Math.min(credit, 1) + speed;
    while (head < queue.length && credit >= 1) {
      credit -= 1;
      const job = queue[head++]; job.served = true;
      if (t - job.since <= p.patience) good[t]++;
    }
    for (const job of take(entered, t - p.patience)) if (!job.served) again(t, job.attempt);
    waiting[t] = queue.length - head;
  }
  return { p, good, sent, arrived, waiting, ok: healthy(good, p.load), back: backSince(good, arrived) };
}
/* Longest fault that heals by itself, found by halving like in chain.py. 630 = that long or longer */
function longestFault(params) {
  let low = 0, high = 640;
  while (high - low > 10) {
    const mid = Math.floor((low + high) / 2);
    if (chain(Object.assign({}, params, { fault: mid, fix: "none" })).ok) low = mid; else high = mid;
  }
  return low;
}

/* ---------- experiment 2: pool.py ---------- */
const POOL = { load: 24, share: 40, workers: 60, chat: 36, walls: 0, breaker: 0, timeout: 10, hang: 5, errors: 5, pause: 15, seed: 3 };
function Heap() {                              /* events in order of time, then number */
  const h = [], less = (a, b) => a.at < b.at || (a.at === b.at && a.n < b.n);
  return {
    get size() { return h.length; },
    push(e) { let i = h.length; h.push(e); while (i) { const q = (i - 1) >> 1; if (!less(e, h[q])) break; h[i] = h[q]; i = q; } h[i] = e; },
    pop() {
      const top = h[0], e = h.pop(), n = h.length; if (!n) return top;
      let i = 0;
      for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && less(h[c + 1], h[c])) c++; if (!less(h[c], e)) break; h[i] = h[c]; i = c; }
      h[i] = e; return top;
    }
  };
}
function pool(params) {
  const p = Object.assign({}, POOL, params), rnd = Random(p.seed), events = Heap(), END = 180 + 60 * p.hang;
  let t = 0, n = 0;
  while (t < 720) {
    t += rnd.exponential(p.load); n++;
    events.push({ at: t, n, done: false, kind: rnd.random() < p.share / 100 ? "search" : "chat", took: 0 });
  }
  const chat = Math.min(p.chat, p.workers - 1);
  const free = p.walls ? { chat, search: p.workers - chat } : { all: p.workers };
  const line = {}; for (const k in free) line[k] = { q: [], head: 0 };
  const waits = { chat: [], search: [] }, all = [], busy = { chat: 0, search: 0 }, samples = [];
  let failures = 0, openUntil = 0, refused = 0;
  while (events.size) {
    const e = events.pop(), now = e.at, name = p.walls ? e.kind : "all", l = line[name];
    while (samples.length * 5 <= now && samples.length <= 144) samples.push({ chat: busy.chat, search: busy.search, waiting: Object.keys(line).map(k => [k, line[k].q.length - line[k].head]) });
    if (!e.done) l.q.push(e);
    else {
      free[name]++; busy[e.kind]--;
      if (e.kind === "search") {
        failures = e.took >= p.timeout ? failures + 1 : 0;
        if (p.breaker && failures >= p.errors) openUntil = now + p.pause;
      }
    }
    while (free[name] && l.head < l.q.length) {
      const { at: since, kind } = l.q[l.head++];
      if (kind === "search" && now < openUntil) { refused++; all.push([since, kind, now - since, true]); continue; }
      if (since >= 180 && since < END) waits[kind].push(now - since);
      all.push([since, kind, now - since, false]);
      free[name]--; busy[kind]++;
      const hangs = kind === "search" && now >= 180 && now < END;
      const took = hangs ? p.timeout : kind === "search" ? rnd.uniform(0.6, 1.0) : rnd.uniform(0.3, 0.7);
      events.push({ at: now + took, n: ++n, done: true, kind, took });
    }
  }
  const p95 = x => x.length ? x.sort((a, b) => a - b)[Math.floor(0.95 * x.length)] : 0;
  return { p, chat: p95(waits.chat), search: p95(waits.search), refused, all, samples, end: END, chatPool: chat };
}

/* ---------- experiment 3: failover.py ---------- */
const FAILOVER = { guests: 24, home: 24, room: 56.4, groups: 1, interval: 60, cold: 2, attempts: 3, patience: 10, gate: "clock", seed: 5 };
function failover(params) {                    /* gate "queue" is an addition to the Python program */
  const p = Object.assign({}, FAILOVER, params), S = 1200, rnd = Random(p.seed);
  const guests = []; for (let i = 0; i < Math.round(p.guests * 60); i++) guests.push([rnd.uniform(0, 60), rnd.random(), true]);
  const queue = [], entered = new Map(), back = new Map(), openings = [];
  const good = new Array(S).fill(0), home = new Array(S).fill(0), sent = new Array(S).fill(0), arrived = new Array(S).fill(0), waiting = new Array(S).fill(0);
  let head = 0, credit = 0, share = 0, work = 0, group = 0, last = -Infinity;
  for (let t = 0; t < S; t++) {
    if (group < p.groups && t >= 60 && t >= last + p.interval && (p.gate === "clock" || !group || work <= p.room)) {
      share = ++group / p.groups; last = t; openings.push(t);
    }
    const fresh = []; for (let i = arrivals(rnd, p.home); i; i--) fresh.push([1, 1, true]);
    for (const g of guests) if (g[0] <= t) {
      g[0] += 60;                              /* one question per minute */
      if (g[1] < share) { fresh.push([1, g[2] ? p.cold : 1, false]); g[2] = false; }
    }
    arrived[t] = fresh.length;
    for (const [n, w, own] of fresh.concat(take(back, t))) { const job = { t, n, w, own, served: false }; queue.push(job); push(entered, t, job); work += w; sent[t]++; }
    credit = Math.min(credit, 1) + p.room;
    while (head < queue.length && credit >= queue[head].w) {
      const job = queue[head++]; job.served = true; credit -= job.w; work -= job.w;
      if (t - job.t <= p.patience) { good[t]++; if (job.own) home[t]++; }
    }
    for (const job of take(entered, t - p.patience)) if (!job.served && job.n < p.attempts) push(back, t + rnd.oneToFive(), [job.n + 1, job.w, job.own]);
    waiting[t] = queue.length - head;
  }
  const since = backSince(good, arrived);
  return { p, good, home, sent, arrived, waiting, openings, inside: group === p.groups ? last : -1, ok: since >= 0, back: since };
}

/* ---------- experiment 4: switches.py ---------- */
const SWITCHES = { load: 2, window: 10, switches: 114, seed: 1990 };
const LOADS = [0.3, 0.6, 1, 2, 5], ROUNDS = 720, RUNS = 60;
const spread = p => (p.switches - 1) * (1 - Math.exp(-p.load * p.window / 1000));
function crash(p, rnd, watch) {
  const deadly = 1 - Math.exp(-p.load * p.window / 1000), trail = [], n = p.switches;
  let down = new Uint8Array(n), count = 1; down[0] = 1;
  while (count && trail.length < ROUNDS) {
    trail.push(watch ? { count, down } : count);
    const lucky = Math.pow(1 - deadly, count), next = new Uint8Array(n);
    count = 0;
    for (let s = 0; s < n; s++) if (!down[s] && rnd.random() > lucky) { next[s] = 1; count++; }
    down = next;
  }
  return trail;
}
function manyCrashes(p, rnd) {
  const runs = [];
  for (let i = 0; i < RUNS; i++) { const start = rnd.save(), trail = crash(p, rnd); runs.push({ start, rounds: trail.length, long: trail.length === ROUNDS, down: sum(trail) }); }
  const long = runs.filter(r => r.long);
  return { load: p.load, r: spread(p), long: long.length, down: long.length ? sum(long.map(r => r.down)) / (ROUNDS * long.length) : 0, runs };
}
function switches(params) {                    /* the five loads of the article, and the chosen one */
  const p = Object.assign({}, SWITCHES, params), rnd = Random(p.seed);
  const rows = LOADS.map(load => manyCrashes(Object.assign({}, p, { load }), rnd));
  return { p, rows, mine: rows.find(r => r.load === p.load) || manyCrashes(p, Random(p.seed)) };
}
function watchCrash(p, start) { const rnd = Random(1); rnd.load(start); return crash(p, rnd, true); }

/* ---------- experiments 5 to 7: formulas ---------- */
const SLOW = { calls: 9.6, normal: 0.8, extra: 4, timeout: 10, workers: 60 };
function slow(params) {                        /* Little's law: busy workers = calls per second x duration */
  const p = Object.assign({}, SLOW, params), full = p.normal + p.extra, cut = p.timeout > 0 && full > p.timeout;
  const duration = cut ? p.timeout : full, before = p.calls * (p.timeout > 0 ? Math.min(p.normal, p.timeout) : p.normal), busy = p.calls * duration;
  return { p, cut, duration, before, busy, use: busy / p.workers, most: p.workers / duration, growth: Math.max(0, p.calls - p.workers / duration) };
}
const SICK = { load: 36, replicas: 6, safe: 8, seconds: 10, budget: 10 };
function sick(params) {                        /* one replica hangs and still gets its share of the requests */
  const p = Object.assign({}, SICK, params), stuck = p.load / p.replicas;
  const retries = Math.min(p.budget / 100, 1 / p.replicas), left = p.load * (1 + retries) / (p.replicas - 1), after = p.load / (p.replicas - 1);
  return { p, stuck, hit: stuck * p.seconds, retries, left, after, headroom: p.safe / after - 1,
    fast: p.seconds <= 10, calm: retries <= 0.1 + 1e-9, room: left <= p.safe + 1e-9 };
}
const MULTI = { load: 36, layers: [3, 3, 3, 3, 3] };
function multi(params) {
  const p = Object.assign({}, MULTI, params); let x = 1;
  const steps = p.layers.map(n => x *= n);
  return { p, steps, factor: x, load: x * p.load };
}

/* One digit after the point, rounded like Python: exact halves go to the even digit */
function one(x) { const y = x * 4; if (Number.isInteger(y) && !Number.isInteger(x * 2)) { const f = Math.floor(x * 10); return (f % 2 ? f + 1 : f) / 10; } return +x.toFixed(1); }

const api = { Random, sum, minuteMeans, one, CHAIN, chain, longestFault, POOL, pool, FAILOVER, failover, SWITCHES, LOADS, ROUNDS, RUNS, switches, watchCrash, spread, SLOW, slow, SICK, sick, MULTI, multi };
if (typeof module !== "undefined" && module.exports) module.exports = api; else root.ENGINE = api;
})(typeof window !== "undefined" ? window : globalThis);
