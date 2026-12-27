import random
from collections import deque

SPEED, PATIENCE = 9.4, 10         # requests/s per replica, seconds until a user gives up

def run(attempts=3, budget=None, bouncer=False, fix=(), load=36, fault=180,
        minutes=20, seed=1):
    rnd, queue, entered, back, credit = random.Random(seed), deque(), {}, {}, 0.0
    good, sent, purse = [0] * (minutes * 60), [0] * (minutes * 60), 0.0

    def again(t, n):                              # one more attempt, if allowed
        nonlocal purse
        if n < attempts and (budget is None or purse >= 1):
            purse -= budget is not None
            back.setdefault(t + rnd.randint(1, 5), []).append(n + 1)

    for t in range(minutes * 60):
        replicas = 3 if 120 <= t < 120 + fault else 6      # one switch, three replicas
        if t == 600 and "flush" in fix: queue.clear()
        turned_away = 0.9 if "shed" in fix and 600 <= t < 660 else 0
        fresh = [1] * sum(rnd.random() < load / 100 for _ in range(100))
        if budget: purse = min(50, purse + budget * len(fresh))
        for n in fresh + back.pop(t, []):
            sent[t] += 1
            full = bouncer and len(queue) > SPEED * replicas * PATIENCE / 2
            if full: again(t, n)                           # an honest and quick no
            elif rnd.random() >= turned_away:
                job = {"since": t, "attempt": n, "served": False}
                queue.append(job); entered.setdefault(t, []).append(job)
        credit = min(credit, 1) + SPEED * replicas
        while queue and credit >= 1:                       # first come, first served
            credit -= 1
            job = queue.popleft(); job["served"] = True
            good[t] += t - job["since"] <= PATIENCE        # too late is worth nothing
        for job in entered.pop(t - PATIENCE, []):
            if not job["served"]: again(t, job["attempt"]) # this user presses the button
    return good, sent

CASES = [("no retries", dict(attempts=1)), ("3 attempts", dict()),
         ("3 attempts, 10% budget", dict(budget=0.1)),
         ("budget and a bouncer", dict(budget=0.1, bouncer=True)),
         ("3 attempts, shed at 10:00", dict(fix=("shed",))),
         ("3 attempts, flush at 10:00", dict(fix=("flush",))),
         ("3 attempts, both at 10:00", dict(fix=("shed", "flush")))]

if __name__ == "__main__":
    marks = (2, 4, 6, 8, 10, 12, 15, 20)
    print("useful answers/s in minute " + "".join(f"{m:6}" for m in marks))
    for name, how in CASES:
        good, _ = run(**how)
        row = [sum(good[60 * m - 60:60 * m]) / 60 for m in marks]
        print(f"{name:27}" + "".join(f"{x:6.1f}" for x in row))
    print("\nlongest fault that heals by itself, with 3 attempts")
    for load in (24, 30, 33, 36, 40):
        low, high = 0, 640
        while high - low > 10:                             # guess the number, by halves
            mid = (low + high) // 2
            healthy = sum(run(load=load, fault=mid)[0][-60:]) > 55 * load
            low, high = (mid, high) if healthy else (low, mid)
        print(f"{load} requests/s: about {low} s" + (" or more" if low >= 630 else ""))
