import math, random

def crash(load, rounds, rnd, switches=114):
    deadly = 1 - math.exp(-load * 0.010)         # a second call within 10 milliseconds
    down, trail = {0}, []
    while down and len(trail) < rounds:          # one round = one reset, about 5 seconds
        trail.append(len(down))
        lucky = (1 - deadly) ** len(down)        # none of the returning switches hits me
        down = {s for s in range(switches) if s not in down and rnd.random() > lucky}
    return trail

rnd = random.Random(1990)
print("calls/s   one reset causes   still going after 1 hour   switches down")
for load in (0.3, 0.6, 1, 2, 5):
    runs = [crash(load, 720, rnd) for _ in range(60)]
    long = [r for r in runs if len(r) == 720]
    down = sum(map(sum, long)) / (720 * len(long)) if long else 0
    print(f"{load:7} {113 * (1 - math.exp(-load * 0.010)):18.1f} "
          f"{len(long):19} of 60 {down:15.0f}")
