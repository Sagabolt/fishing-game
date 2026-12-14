[![made for make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![Play on make.fun](https://make.fun/bounty/best-fishing-game-20261213-1200/badge/play)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![Entry on make.fun](https://make.fun/bounty/best-fishing-game-20261213-1200/badge/entry)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![make.fun bounty](https://make.fun/bounty/best-fishing-game-20261213-1200/badge/bounty)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/bounty/best-fishing-game-20261213-1200/badge/rank.svg?account=sagabolt)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/bounty/best-fishing-game-20261213-1200/badge/reward.svg?account=sagabolt)](https://make.fun/bounty/best-fishing-game-20261213-1200)

# 🌅 Senja di Dermaga — Sunset at the Pier

A cozy, complete fishing life on a lantern-lit Indonesian pier. Cast into
layered water where 12 species swim at their own depths, hook them on the
bite, and fight the line-tension meter to land them — then sell your catch
at the warung, upgrade your rod, bait and boat, and fill the logbook as
morning turns to golden dusk and then to a moonlit night full of glowing
Moon Eels and Lanternfish.

## How to play

- **Cast** — hold SPACE / mouse to charge (dotted trajectory preview),
  release to throw. Farther casts sink deeper, where rarer fish live.
- **Hook** — wait for the red **!**, then press fast. Clicking early
  scares the fish; hesitating lets it escape.
- **Reel** — hold to reel in, release while the fish struggles.
  Push the tension meter into the red and the line snaps.
- **Sell & upgrade** — press **B** for the Warung: sell your basket and
  upgrade rod (reel speed + line strength), bait (faster, rarer bites)
  and boat & lamp (farther, deeper, night fish drawn to the light).
- **Logbook** — press **L**: 12 species across 5 rarity tiers, with
  counts, personal-best sizes and hints for the ones still hiding.
- **Goals** — six milestones from your first fish to a Legendary catch,
  each paying bonus coins. Progress auto-saves in the browser.
- **M** mutes the synthesized soundscape (waves, plips, reel clicks,
  catch arpeggios — all WebAudio, no audio files).

Every catch moves the clock: sardines at dawn, mahi-mahi at midday,
golden koi and king mackerel at dusk, moon eels after dark.

## Tech

Plain static files, fully offline, no libraries and no network requests:
`game/index.html` + ES modules in `game/src/` (`data`, `world` — pure
simulation logic, `render` — canvas art, `audio` — WebAudio synth,
`main` — input/loop/save, `rng` — seeded RNG). `main.ts` (Node 22,
standard library only) copies `game/` and `screenshots/` to `/output`
and writes the make.fun `dossier.json` with the vendored library in
`vendor/makefun-game.ts`.

Run locally: `node serve.ts`, then open http://localhost:8080.
Screenshot scenes: `?shot=cast|catch|shop|night&seed=7`.

## License

MIT — see `LICENSE`.
