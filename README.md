# Thornmoot

Six goblins run the town. One is the tyrant it buried, in a borrowed face, and one is helping him. A single-player hidden-role game for one or two switches, with no time limits. Adapted from Secret Hitler; see [CREDITS.md](CREDITS.md).

Play the test version: https://southernadd-cmyk.github.io/thornmoot/

Run it: `node tools/serve.cjs`, then open http://localhost:8170

## How the goblins think
- `js/filter.mjs`: each mind weighs all 30 arrangements of the hidden roles together with the laws left in the pile, using only what its seat has seen.
- `js/mind.mjs`: decisions. The Thorn side also tracks what the table believes and what an honest goblin in its chair would believe, and bluffs from those. `DIALS` sets the balance.
- `js/talk.mjs`: questions and answers. Reasons are real events or admitted hunches; claims are remembered. Goblins question the player too, and what the player says is remembered the same way. The lines themselves are in `js/voice.mjs`.
- `js/folk.mjs`: the five personalities.
- `js/notebook.mjs`: the player's notebook: votes, laws, stories that don't match and the player's own marks. Made only from what has been seen and said.
- `js/tale.mjs`: the opening story, and what each law does to the town.
- `js/hall.mjs`: the council hall. Laws on the boards, votes on paddles, briars for Thorn laws, torches at the window for unrest. The page also says all of it in words.
- `js/signs.mjs`: the pictures on the plaques. The faces in `assets/faces` are taken from `tools/faces.html`.
- `js/stage.mjs`: the picture fills the window; `frame` tells the camera which edges are under words, and it composes the shot for the rest.
- `js/sound.mjs`: mutters, table sounds and music, all made as they play. Settings hold a mute and two volumes.
- `js/lesson.mjs`: the guided first moot. `node tools/find-lesson.mjs` finds deals for it; run it if a change to the goblins breaks the lesson's tests.
- `js/tables.mjs`: how each role tends to behave, counted from self-play.

## Tools
- `npm test`: rules, fairness (minds never see hidden roles), random play, scanner.
- `node tools/selfplay.mjs 500`: how often each side wins. Add `read=.7` and so on to try a dial.
- `node tools/tricks.mjs`: whether one simple habit can beat the table.
- `node tools/listen.mjs 7`: overhear a game's answers, with liars starred.
- `node tools/evidence.mjs`: how often answers rest on a real event.
- `node tools/calibrate.mjs 2 700`: recount behaviour after changing how minds decide, then check the balance again.
- `node tools/check-browser.cjs`: whole games in a silent browser, by switch presses.
- `node tools/shoot.cjs tools/hall.html out.png 1500 1160`: pictures of the hall in eight states, with drawing speed.
- `node tools/shoot.cjs tools/check-sound.html out.png 300 200`: measures every sound without playing it.
- `node tools/pack-goblins.cjs`: rebuild the models from the originals in `tools/goblin-source`.
