import random
from collections import deque

def run(steps, room=56.4, home=24, minutes=20, seed=5):
    """steps = {second: share of the lost region's users that may come in}"""
    rnd = random.Random(seed)
    guests = [[rnd.uniform(0, 60), rnd.random(), True] for _ in range(1440)]
    queue, entered, back, credit, share = deque(), {}, {}, 0.0, 0.0
    good = [0] * (minutes * 60)
    for t in range(minutes * 60):
        share = steps.get(t, share)
        fresh = [(1, 1)] * sum(rnd.random() < home / 100 for _ in range(100))
        for g in guests:
            if g[0] <= t:
                g[0] += 60                              # one question per minute
                if g[1] < share:
                    fresh.append((1, 2 if g[2] else 1)) # cold cache: double work
                    g[2] = False
        for n, work in fresh + back.pop(t, []):
            queue.append([t, n, work, False])
            entered.setdefault(t, []).append(queue[-1])
        credit = min(credit, 1) + room
        while queue and credit >= queue[0][2]:
            job = queue.popleft()
            job[3] = True
            credit -= job[2]
            good[t] += t - job[0] <= 10
        for _, n, work, served in entered.pop(t - 10, []):
            if not served and n < 3:
                back.setdefault(t + rnd.randint(1, 5), []).append((n + 1, work))
    return good

if __name__ == "__main__":
    marks = (1, 2, 3, 4, 5, 6, 8, 10, 20)
    print("useful answers/s in minute" + "".join(f"{m:6}" for m in marks))
    for name, steps in [("everybody at once", {60: 1.0}),
                        ("two halves", {60: 0.5, 120: 1.0}),
                        ("four quarters", {60: 0.25, 120: 0.5, 180: 0.75, 240: 1.0})]:
        good = run(steps)
        row = [sum(good[60 * m - 60:60 * m]) / 60 for m in marks]
        print(f"{name:26}" + "".join(f"{x:6.1f}" for x in row))
