import heapq, random
from collections import deque

def run(shared, breaker, seed=3):
    """24 requests/s, 40% of them search. Search hangs from minute 3 to minute 8."""
    rnd, events, t, n = random.Random(seed), [], 0.0, 0
    while t < 720:
        t, n = t + rnd.expovariate(24), n + 1
        events.append((t, n, "arrives", "search" if rnd.random() < 0.4 else "chat", 0.0))
    free = {"all": 60} if shared else {"chat": 36, "search": 24}
    line = {pool: deque() for pool in free}
    failures, open_until, refused, waits = 0, 0.0, 0, {"chat": [], "search": []}
    while events:
        now, _, what, kind, took = heapq.heappop(events)
        pool = "all" if shared else kind
        if what == "arrives":
            line[pool].append((now, kind))
        else:                                                  # a worker is free again
            free[pool] += 1
            if kind == "search":
                failures = failures + 1 if took >= 10 else 0
                if breaker and failures >= 5: open_until = now + 15
        while free[pool] and line[pool]:
            since, kind = line[pool].popleft()
            if kind == "search" and now < open_until:
                refused += 1                                   # an honest answer at once
                continue
            if 180 <= since < 480: waits[kind].append(now - since)
            free[pool] -= 1
            hangs = kind == "search" and 180 <= now < 480
            normal = (0.6, 1.0) if kind == "search" else (0.3, 0.7)
            took = 10 if hangs else rnd.uniform(*normal)
            n += 1
            heapq.heappush(events, (now + took, n, "is done", kind, took))
    p95 = lambda x: sorted(x)[int(0.95 * len(x))]
    return p95(waits["chat"]), p95(waits["search"]), refused

print("p95 of the wait for a worker         chat   search   told at once")
for name, shared, breaker in [("one pool", True, False), ("two pools", False, False),
                              ("one pool, circuit breaker", True, True),
                              ("two pools, circuit breaker", False, True)]:
    chat, search, refused = run(shared, breaker)
    print(f"{name:30} {chat:8.1f} s {search:6.1f} s {refused:14}")
