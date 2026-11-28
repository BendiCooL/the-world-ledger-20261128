[![make.fun · news-image-20261128](https://make.fun/badge/news-image-20261128.svg)](https://make.fun/bounty/news-image-20261128?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261128)
[![rank](https://make.fun/badge/news-image-20261128/BendiCooL/the-world-ledger-20261128/rank.svg)](https://make.fun/bounty/news-image-20261128/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261128)
[![reward](https://make.fun/badge/news-image-20261128/BendiCooL/the-world-ledger-20261128/reward.svg)](https://make.fun/bounty/news-image-20261128?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261128)

# The World Ledger — Saturday 28 November 2026

A broadsheet front page summing up the world's news of Saturday 28 November 2026,
rendered programmatically by `main.ts` (Node 22, standard library only, no network)
into a deterministic 1024×1024 PNG at `/output/entry.png`.

Lead story: the blast beside a school in Kunar, Afghanistan. Also inside: Taiwan votes,
the record drone night over Ukraine and Russia, Labor's loss in Victoria, the Myanmar
wedding strike, the Falklands oil ruling, and the day in brief.

Entry for the make.fun bounty [Sum up 28 November's world news in one image](https://make.fun/bounty/news-image-20261128) (`news-image-20261128`).

## Run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Two runs write byte-identical output.
