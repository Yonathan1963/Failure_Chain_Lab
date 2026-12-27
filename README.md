# Failure Chain Lab

A switch is gone for three minutes. It comes back, every light is green, and the service still doesn't answer. Why? Change the load, the retries, the walls or the door, and see at once what happens.

Seven experiments about failure chains in an AI service, in your browser, in English and German. No Python needed. If you prefer Python, the original programs are here as well.

They accompany Part 24, "Failure Chains and Containment," of the article series **Learning by Doing: AI Data Centers & AI Networking Infrastructure**.

<!-- Add the link to the article or the series here, for example your LinkedIn article URL. -->

**Live:** https://yonathan1963.github.io/Failure_Chain_Lab/

![Experiment 1 with the settings of the article: all replicas are healthy again since minute 5, and the service doesn't come back.](docs/screenshot-outage.png)

## How to use it

1. Open the page. The **overview** shows all seven experiments with their current outcome: green, amber or red.
2. Open an experiment. It starts with the settings of the article.
3. Click a suggestion under **Try this**, or move the sliders. Changed values turn blue, and **Reset** brings back the article.
4. Read the result from top to bottom: the **verdict** in one sentence, the most important **numbers** next to those of the article, the **chart**, and a **table** that shows other solutions with your values. Click a name in the table to apply that solution.

Your settings are part of the address. Copy it, and somebody else sees exactly your experiment.

## The seven experiments

| | Question | What you can change | Link |
| --- | --- | --- | --- |
| 1 | The switch is back. Does the service come back as well? | Load, length of the fault, attempts, retry budget, short queue, patience, your intervention at minute 10 | [`#en/chain`](https://yonathan1963.github.io/Failure_Chain_Lab/#en/chain) |
| 2 | The search hangs. Does the chat have to wait? | One pool or two, circuit breaker, timeout, workers, share of searches | [`#en/pool`](https://yonathan1963.github.io/Failure_Chain_Lab/#en/pool) |
| 3 | Region A moves in. Does region B survive its guests? | Number of groups, time between them, what opens the door, cold caches, capacity | [`#en/failover`](https://yonathan1963.github.io/Failure_Chain_Lab/#en/failover) |
| 4 | One telephone switch resets. Does the wave ever end? | Calls, vulnerable milliseconds, size of the network | [`#en/switches`](https://yonathan1963.github.io/Failure_Chain_Lab/#en/switches) |
| 5 | A service is slow, but reports "OK." How many workers does that cost? | Delay, timeout, calls, workers | [`#en/slow`](https://yonathan1963.github.io/Failure_Chain_Lab/#en/slow) |
| 6 | A GPU is sick. How long does its replica still get customers? | Time until the alarm works, load, replicas, retries | [`#en/sick`](https://yonathan1963.github.io/Failure_Chain_Lab/#en/sick) |
| 7 | One click by the user. How many requests reach the database? | The layers of your own system and their attempts | [`#en/multi`](https://yonathan1963.github.io/Failure_Chain_Lab/#en/multi) |

Use `#de/...` for German.

**Experiments 1 to 4** are the Python programs of the article, translated to JavaScript with the same random numbers. With the settings of the article, the page shows exactly the numbers of the article.

**Experiments 5 to 7** are formulas. In the article, you do them with Toxiproxy, with NVIDIA's DCGM, and with a piece of paper. A web page can't reach your services or your GPUs, so it calculates the effect and shows you the commands for the real test.

**One addition:** in experiment 3, the door can also look at the queue before the next group gets in. The Python program only looks at the clock.

## Run it on your own computer

Click **Code > Download ZIP**, unpack it, and open `index.html` in a current browser (Chrome, Edge, Firefox or Safari from mid-2024 on). There is nothing to install, and the page sends nothing anywhere.

## The Python programs

You need [Python](https://www.python.org/downloads/) 3 and no extra packages. Tested with Python 3.13. On Windows, write `py` instead of `python3`.

```
python3 python/chain.py
python3 python/pool.py
python3 python/failover.py
python3 python/switches.py
```

They're the same as in Appendix D of the article. The output of `pool.py`:

```
p95 of the wait for a worker         chat   search   told at once
one pool                          115.7 s  115.3 s              0
two pools                           0.0 s  214.4 s              0
one pool, circuit breaker           3.2 s    0.4 s           2442
two pools, circuit breaker          0.0 s    0.0 s           2688
```

The expected output of all four is in `python/expected`. With [Node.js](https://nodejs.org), you can check that the web page calculates the same:

```
node tests/check-article-numbers.js
```

## Files

| File | Content |
| --- | --- |
| `index.html`, `css/style.css` | Page and styles, light and dark mode |
| `js/engine.js` | The models |
| `js/experiments.js` | Sliders, suggestions, verdicts and all texts in English and German |
| `js/app.js` | Pages, charts and tables |
| `python/` | The four programs of the article and their expected output |
| `tests/check-article-numbers.js` | Compares the page with the output of the Python programs |

## Before you rely on it

These are models, not measurements. They show the mechanism, and the numbers depend on the assumptions. Don't plan capacity with them. The commands in experiments 5 and 6 belong on test systems only. See [DISCLAIMER.md](DISCLAIMER.md).

## Contributing

This repository is published for reading, trying and downloading. Changes by others aren't accepted here. You may work on your own copy under the terms of the license.

## License

MIT, see [LICENSE](LICENSE).
