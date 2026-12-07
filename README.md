# Sunset Strikers

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/naipi11/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/naipi11/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete five-a-side soccer game made for the
[make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).
No libraries, no network, no image or audio files — every pixel is drawn
in code on canvas and every sound is synthesized with WebAudio.

## The derby

Sunset Strikers (amber) host Teal Tide (teal) for a 90-minute match
played in two real minutes at sunset, with a crowd that jumps when the
ball crosses the line. Pass to shape the move, press to win it back,
sprint only while your legs last — stamina decides who is still
running at the final whistle.

## How to play

- **Move** — WASD / arrow keys. **Shift** sprints and drains stamina.
- **Shoot** — Space, J, or click anywhere: the ball rises toward your
  aim (the mouse when you have moved it, otherwise the far goal).
- **Pass** — X / K passes to the teammate most in line with your aim.
- **Switch** — Tab takes control of the home player nearest the ball.
- **Pause / mute / restart** — P / M / R. Enter or click kicks off.

Goalkeepers guard their line and dive at shots; defenders press the
carrier and poke the ball loose if they stay glued to him; teammates
make runs up-field when you have the ball. After a goal the conceding
side restarts from the centre spot.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Screenshots are deterministic renders of the game itself:
`?shot=start|play|goal|end&seed=1` stages each moment (see `shots.json`).

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library.
