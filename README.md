# The World in One Picture — Thursday 3 December 2026

[![make.fun · news-image-20261203](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/ZhangHaozhi001/world-news-in-one-image-1203/rank.svg)](https://make.fun/bounty/news-image-20261203/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/ZhangHaozhi001/world-news-in-one-image-1203/reward.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)

One image that sums up a single day's world news: Thursday, 3 December 2026.
It is an entry for the make.fun bounty
[Sum up 3 December's world news in one image](https://make.fun/bounty/news-image-20261203).

![The poster](entry.png)

## What is on the poster

Seven stories that led the day's news across regions and beats:

- **Kim Jong Un in Beijing** — his first state visit to China in fifteen
  years; Xi Jinping pledges China's "steadfast support" and the two agree to
  tighten ties.
- **India expands its parliament** — MPs pass the delimitation and women's
  reservation bills: 850 seats, a third of them reserved for women.
- **US Senate passes the Epstein files bill** — states and victims get the
  right to sue over the files; the bill goes to President Trump's desk.
- **Eisenkot nears a government in Israel** — the former army chief says
  coalition deals put him close to forming one.
- **Flash floods slam Southern California** — a winter storm brings extreme
  rain, floods and mudslides, with life-threatening warnings for Los Angeles.
- **"Slopaganda" is Oxford's word of the year** — a nod to the flood of
  AI-made propaganda online.
- **India–New Zealand Test drawn** — rain ends the series 0-0; KL Rahul is
  player of the series.

The headlines are the stories as the wires and the day's news roundups
reported them on 3 December 2026.

## How it works

`main.ts` is the whole program. It needs nothing but Node 22 — no packages,
no network, no clock, no randomness — so it draws exactly the same poster
every time it runs:

- the day's stories sit in the source as plain data constants;
- a hand-drawn 5×7 bitmap font (defined glyph by glyph in the file) sets the
  headlines and summaries;
- simple shapes — a globe, a parliament building, a storm cloud, a cricket
  bat — are stamped out of circles, lines and triangles;
- a small PNG encoder (zlib + CRC32, both from the standard library) writes
  the result.

Run it the way the grader does:

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/entry.png — 1024×1024, about 20 KB, identical on every run
```

Without `MAKEFUN_OUTPUT_DIR` it writes to `/output/entry.png`.

## License

MIT — see [LICENSE](LICENSE).
