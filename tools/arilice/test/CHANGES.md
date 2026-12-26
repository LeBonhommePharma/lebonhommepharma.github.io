# Every line of a test that changed after it was first saved

A test is written before the code it checks, and never bent to let the code pass. When one had to change, this is where and why. No check was removed or made easier.

## The test itself could not run as written (only its set-up changed)

- `tilt.mjs`, `start`: turns to the right page before it presses a song. The tenth song is on the third page, so the test pressed a card that was not there. Seen failing with leaning switched off, for that same song; passes on the real game.
- `feel.mjs`, `catches`: counts a moment when every girl on the screen has caught her note, instead of exactly one catch. A perfect run for two always catches both notes at once, so nothing was ever counted. Seen failing with a burst for two that stays flat; passes on the real game.
- `feel.mjs`, part `burst`: for two, plays a second song as well. With two catches at a time the streak climbs by two, so one song gives only three moments in the first step, and the test wants more than three. The numbers it compares, and by how much they must grow, are unchanged.
- `env.mjs`: the stand-in browser can now take back a listener (`removeEventListener`), as every browser can.
- `env.mjs`: the stand-in browser now also tells the page about the notch at the sides, which a phone on its side has.

- `env.mjs`: a browser that is killed closes its open lines. It left them open, so the check "at most 3 lines" in `pair.mjs` counted three dead browsers. Only a killed one does so: a phone that locks or loses its network leaves its line half open for a minute, and `pair.mjs half` holds the game to the same three lines in that case. The check is unchanged, and seen failing on a game that really stacks lines.

## What was asked for changed, so the check follows it

- `logic.mjs`, "turning the phone": it used to demand that the song stops when the phone is turned. The ask is now the opposite: the game goes on as if nothing had happened. The line now demands the same song, still running, nothing lost, and that pause and resume still work.
- `new.mjs`, part `gifts`: 28 kinds of decoration became 33 (two places), because five that are won only together were asked for later. The line before it still demands that exactly 27 kinds come from ordinary presents.

- The secret word. Asked for at first, then removed: "Fuck the secret word login let's do everything without it as I think about it it is redundantly not needed". Everything that tested it is deleted, not weakened: the wrong word, capitals and dots, guessing getting slower, the master word, her word bringing her tree to a second phone (all in `new.mjs`), the half-typed word when the phone is turned (`turn.mjs`), and the login in `store.sh`. Where a test only used the word to get in (`new`, `board`, `pair`, `voice`), it now taps the girl's picture, as she will. The stand-in store in `env.mjs` follows the new tables.
- In its place, `new.mjs`, parts `who` and `mine`, written before the code: one tap and nothing to type; a phone writes to the one row its own key made; and nobody can take her name, or her tree, from her.

- With no word, nothing tells a phone that a stranger who tapped Alice is not her Alice. So a phone shows another tree under the name Alice or Ariel only once the two have played together. `new.mjs trees` now has the two girls meet first; `board.mjs show` compares the points, which are the same on every phone, and expects a made-up name for anyone that phone has not met, and finds the visitor's own row by its mark instead of by its points, which two players can share; and `new.mjs trees` checks that everyone can still look at any tree on the board, under its made-up name. `new.mjs carry` finds the tree in the row of the phone that hung it, where it used to look under the name, and has the two phones meet before it counts both trees.

## Checks added next to them

- `feel.mjs`, part `burst`: two on one phone while only one of them catches, so that the first repair cannot hide a burst that stays flat on a single catch. Seen failing on exactly that.
- `roster.mjs`: the 28 kinds from before, by name and by number, are all still there; and a girl alone, in the hardest world with a next to perfect run, never wins one of the five.
- `pair.mjs`, part `half`: a phone that locks while it waits, and one that locks in the middle of a song, each leaving a dead line behind. The invite still works, once, and the lines alive and half alive are never more than three.
- `tabs.mjs`: the game open in two tabs, starting from a tree the live page itself saved. All six decorations are there whichever tab is closed first; two copies put together at the start count as news; and "saved" is said only for the tree that is really there. Seen failing on the version of pull request 102 that had the fault, and passing after its repair. Two more parts since, each from a reviewer's remark on that pull request: `poorer`, a tab that knows less changes only a setting and must not write over the tree of the other; and `late`, a tab that opens at any of eighteen moments while the other one hangs something. Both fail on the page as merged and on the one before it, and pass now.
