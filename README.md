# The World in One Day — 3 December 2026

[![make.fun · news-image-20261203](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/yusfiyan/news-image-20261203/rank.svg)](https://make.fun/bounty/news-image-20261203/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/yusfiyan/news-image-20261203/reward.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)

A one-page newspaper front page summing up Thursday 3 December 2026 in six
stories — drawn entirely from code. No image files, no font files, no
network: a hand-made 7×9 pixel font, hand-rolled canvas helpers, and a
hand-written PNG encoder (CRC32 + zlib deflate). The output is deterministic:
run it twice and the bytes are identical.

## The six stories

1. **BLAST ROCKS RIYADH** — Loud boom heard in the capital as smoke rises
   over central Olaya.
2. **RELEASE THE EPSTEIN FILES** — Unanimous vote sends the bill to Trump.
3. **TRUMP WANTS $1.5 TRILLION FOR DEFENSE** — President urges Congress to match China.
4. **KIM ENDS CHINA VISIT** — Xi welcomes Kim, pledges closer ties.
5. **BOAT DISASTER OFF MAURITANIA** — At least 50 dead, dozens missing.
6. **GUKESH DRAWS GAME 7** — Sindarov keeps a two-point lead.

Also today: German embassy in Kyiv damaged as 24 killed in Russian strikes;
India's Lok Sabha passes delimitation bills 363-166.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/entry.png` — a 1024×1024 RGBA PNG.
