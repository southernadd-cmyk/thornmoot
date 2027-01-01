# Thornmoot

Six goblins run the town. One is the tyrant it buried, in a borrowed face, and one is helping him. A single-player hidden-role game for one or two switches, with no time limits. Adapted from Secret Hitler; see [CREDITS.md](CREDITS.md).

[Play Thornmoot](https://southernadd-cmyk.github.io/thornmoot/) · [Play through the Switch Game Hub](https://southernadd-cmyk.github.io/switch/)

**Current game manifest:** v1.1.0. Play as Hearthfolk, a Thornsworn traitor or the secret Briar King. The other five goblins have their own beliefs, suspicions and personalities. Each turn you decide what to say, whom to trust and which laws to support; the other goblins act for themselves.

## How to play

- Begin with **Guided first moot** to learn through three rounds, or choose **New moot** and select a side (or let the deal decide).
- Each round the Speaker nominates a Steward. The council votes; if they approve, the Speaker and Steward discard and enact laws. Even an honest pair can receive only Thorn laws, so a bad outcome is not proof of treachery.
- Ask up to two questions each round and consult your notebook: track votes, enacted laws, contradictory claims and your own suspicions. If you are on the Thorn side, bluff carefully.
- Try asking whom a goblin suspects, then use your second question to ask what would change their mind. Their condition goes in the notebook. If it happens later, you can ask whether they still feel the same. The other goblins can also ask you to explain a vote that went against what you said.
- The 3D council hall sits above a brass-edged clerk’s desk with the minutes, named ballot plaques, notebook and question tools. The selected action has an outline and arrow as well as colour, and smaller screens rearrange the presentation without changing the choices.
- Hearthfolk win with five Hearth laws or by banishing the King; the Thorn side wins with six Thorn laws or by getting the Briar King elected Steward after three Thorn laws. See **How to play** in the game for the complete rules.

### Detective debrief

After a full game, choose **Detective debrief** to revisit three moments. See how the game ended, compare a claim with the cards actually drawn or handed over, and check a vote against your final notebook marks. When changing your vote alone would have changed the decision, the review says so. A forced Thorn law can clear up a misunderstanding.

Use **Next clue**, **Previous clue** and **Back to result** at your own pace. The review is optional and uses the completed game only. Play again and Title remain available immediately.

### Career records

Choose **Career records** on the title screen. The record lists wins and losses
for each of the three roles; choose a role to see its current and best winning
streak. Streaks count consecutive completed games in that role, regardless of
games played in the other roles. Records start with the first full game
completed after this update; training and abandoned games are excluded. Random
deals count under the role actually dealt. Each Hub profile has its own local
record; standalone records stay separate.

## Switch controls and accessibility

- **One switch:** wait for the highlight, then press your switch to choose.
- **Two switches:** Next switch moves the highlight; Select switch chooses. Holding Next can optionally move backwards.
- There are no time limits or required simultaneous inputs. The game displays decisions, dialogue, votes and laws in text, not just through the council-hall animations. Optional speech reads the choices and information; settings offer scan modes and speed, sound mute, music and effects volume.
- In the Hub, the game receives shared scanning, speech and supported visual preferences (high contrast, larger text, highlight colour and reduced motion). It declares Hub profile saves; unfinished full games and game preferences are stored in the current player's local browser records. Standalone progress is separate. The guided moot is not a saved full game.
- To leave a full game without losing it, open Settings and choose **Stop for now**, then **Leave the game** on the title screen when embedded. Use **Carry on** later to resume. These are local saves, not cloud accounts.
- See the [Hub accessibility guide](https://github.com/southernadd-cmyk/switch/blob/main/accessibility.md) for setup and shared requirements. The automated checks below use simulated switch input and do not establish full physical-device, audio or WCAG acceptance.

Run it: `node tools/serve.cjs`, then open http://localhost:8170

## Development

### How the goblins think
- `js/filter.mjs`: each mind weighs all 30 arrangements of the hidden roles together with the laws left in the pile, using only what its seat has seen.
- `js/mind.mjs`: decisions. The Thorn side also tracks what the table believes and what an honest goblin in its chair would believe, and bluffs from those. `DIALS` sets the balance.
- `js/talk.mjs`: questions and answers. Reasons are real events or admitted hunches; claims are remembered. Goblins question the player too, and what the player says is remembered the same way. The lines themselves are in `js/voice.mjs`.
- `js/record.mjs` and `js/inquiry.mjs`: the notebook, question menu and public doubt all use the same sequence of promises, nominations, votes and reported counts. Repeating an opinion does not multiply its weight. New games opt in via the replay flag; existing saves and the scripted lesson retain their previous decision rules.
- `js/folk.mjs`: the five personalities.
- `js/notebook.mjs`: the player's notebook: votes, laws, stories that don't match and the player's own marks. Made only from what has been seen and said.
- `js/tale.mjs`: the opening story, and what each law does to the town.
- `js/hall.mjs`: the council hall. Laws on the boards, votes on paddles, briars for Thorn laws, torches at the window for unrest. The page also says all of it in words.
- `js/signs.mjs`: the pictures on the plaques. The faces in `assets/faces` are taken from `tools/faces.html`.
- `js/stage.mjs`: the picture fills the window; `frame` tells the camera which edges are under words, and it composes the shot for the rest.
- `js/sound.mjs`: mutters, table sounds and music, all made as they play. Settings hold a mute and two volumes.
- `js/lesson.mjs`: the guided first moot. `node tools/find-lesson.mjs` finds deals for it; run it if a change to the goblins breaks the lesson's tests.
- `js/tables.mjs`: how each role tends to behave, counted from self-play.

### Tools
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

## Licence and credits

Thornmoot is released under CC BY-NC-SA 4.0, the same licence as the original Secret Hitler. It is an independent non-commercial adaptation, not endorsed by the creators of Secret Hitler. See [CREDITS.md](CREDITS.md) for the original game attribution, model, typeface, Three.js and sound credits and the full licence terms.
