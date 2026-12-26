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

- `new.mjs touch`, the check that every button is on the screen. It compared a button's place with the width of the playing column, which was the width of the screen as long as the game only stood upright. On its side the column is the middle of the glass, and pause and sound live at the edges of the glass, outside it, so the check called them off the screen when they were on it. It is not loosened to the whole screen for everything: a button now says itself where it lives. One of the playing column is still held to the column, both ways up; one that says it lives at the edge of the glass is held to the glass. Upright the two are the same line, and the test says so, so nothing that was held to the column upright is held to anything wider. As many buttons are looked at as before, 348, 72 of them at the edge. Seen failing on the page before its buttons said where they live (820 by 500, on its side), and on two broken pages: a button of the column drifting out of it on its side, and pause sliding off the glass.

- `store.sh` is written anew for the one database file that takes the place of the two before. What it asked of the login is gone with the login; everything it asked of the scoreboard (who may touch what, honest players, made-up scores, floods, a full board, twenty clients at once) is asked as before, now of one table for everybody, and the trees are asked for in full, which they never were: a tree only grows, stays with its own phone, holds no words, and stops at a size.

- `voice.mjs boost`, the song it is played on: the first in place of the second. It compares a perfect silent run with the same run hummed, and the second song has a grumpy one on the path at beat 67.75. The test's player never dodges, so it missed note 43 of 46 every time, sung or silent: there never was a perfect silent run to compare with. On the first song the same player catches 98 of 98. No assertion is touched, "a perfect silent run" included: 2903 points silent, 3896 humming half right, 4996 right on the tune, the song 1.15 times as fast. Seen failing on a page where humming pays nothing. The second song is not left out for it: see `voice.mjs dodge` below.

- `voice.mjs two`, its helper: it presses "Ariel" only when the page asks who is playing. A phone that never saw the game used to be asked on its way in from an invite; now it goes straight into the game (`pair.mjs first`), so there is no such button there. The helper in `pair.mjs` already did it this way. No assertion is touched.

## Checks added next to them

- `feel.mjs`, part `burst`: two on one phone while only one of them catches, so that the first repair cannot hide a burst that stays flat on a single catch. Seen failing on exactly that.
- `roster.mjs`: the 28 kinds from before, by name and by number, are all still there; and a girl alone, in the hardest world with a next to perfect run, never wins one of the five.
- `pair.mjs`, part `half`: a phone that locks while it waits, and one that locks in the middle of a song, each leaving a dead line behind. The invite still works, once, and the lines alive and half alive are never more than three.
- `board.mjs`, part `look`: somebody else's tree, opened from the board, is only looked at. A visitor, each girl, and one who has played with her tap and drag 160 times on her decorations and everywhere else, press every button, and come back to it; her row is the same to the letter, nobody takes anything home, and nothing is written under a key that is not the phone's own. Seen failing on a page where a tap takes the decoration.
- `tabs.mjs`: the game open in two tabs, starting from a tree the live page itself saved. All six decorations are there whichever tab is closed first; two copies put together at the start count as news; and "saved" is said only for the tree that is really there. Seen failing on the version of pull request 102 that had the fault, and passing after its repair. Two more parts since, each from a reviewer's remark on that pull request: `poorer`, a tab that knows less changes only a setting and must not write over the tree of the other; and `late`, a tab that opens at any of eighteen moments while the other one hangs something. Both fail on the page as merged and on the one before it, and pass now.
- `new.mjs`, part `wait`: told by the store that the tree is not written yet, the page asks again until it is, and no longer. Seen failing before the page listened to that word.
- `dodge.mjs`: a second player, beside the first one, which stays as it is. The first only ever goes for the next note, so nothing with an obstacle in it could be tested by playing. This one steps aside, or waits, and is back for the next note.
- `voice.mjs`, part `dodge`: the second song, played by it, silent and sung. All 46 notes caught, none of the five grumpy ones bumped into; each note is worth 1.50 times as much sung, beside a grumpy one and across the one at beat 67.75 too. 1205 points silent, 2075 sung, 1991 sung by the player who doesn't dodge. Seen failing where humming pays nothing, and where the bonus is halved while one of them goes by.
- `voice.mjs`, part `live`: the same from the microphone on, through the page's own sound graph and measure, with nobody setting the number by hand. Seen failing where humming pays nothing, and where the page stops listening beside a grumpy one.
- `new.mjs`, part `clear`: every one of the 20 songs can be played without a miss and without running into anyone, 171 grumpy ones in all. Seen failing where a grumpy one stands on a note.
- `pair.mjs`, part `first`: a phone that never opened the game before comes in straight from the invite, without being asked who it is; an invite that is over decides nothing. Seen failing before the page did so.
- `feel.mjs`, part `slow`: a phone that can't paint in time gets fewer points and is smooth again; one that keeps up, or saves its battery, stays sharp. Five kinds of phone, each playing the same first 63 notes of the same song, up to the same moment of it, so the bar of more than 60 caught is one a perfect player clears by three on every phone. Seen failing on a page that keeps all its points (35 ms a picture to the end) and on one that goes back and forth between fewer and all. As first written it played 1500 pictures on each phone: 25 seconds at full speed, in which only 36 notes come by, so no page could pass, and the slow phones were given a longer stretch than the fast one. What it asks is unchanged.
- `all.mjs`: runs every part of every test side by side, and stops if a file has a part that is not on its list. `real.mjs`: the built page in real Chrome and in Safari's engine: a tree saved by the page online now, the browser killed; singing with real sound; two phones through an invite.
- `new.mjs`, part `apart`: no button lies on another, with every button on the screen at once (microphone, leaning, her power full, two phones, one phone), at 11 sizes upright and on its side. Seen failing on the page before it: the new microphone button lay on Ariel's power.
- `tilt.mjs`, part `first`: a page that opens straight into a song, from an invite or after a kill, asks the phone at her first touch, only if she had chosen to lean it, and once. Seen failing before the page did.
- `store.mjs`: the built page itself plays against the real database file, each call made by name as the hosted API makes it.

## Three faults that are on the page that is live, and go with this update

All three need the game open twice in the same browser. All three were already on the page before pull request 102 (compared on both); none came in with its merge code, which repaired one half of the third.

1. A tab that knows less changes only a setting and writes over what the other tab hung since. (`tabs.mjs poorer`)
2. A tab that opens at the very moment the other one hangs something can lose it, or put it back where it was. (`tabs.mjs late`)
3. When two copies are put together, the richer grade is not always kept. Pull request 102 repaired it for a decoration that hangs in both; still wrapped in both, or hung in one and wrapped in the other, it could fall back to the poorer one until now. (`tabs.mjs poorer`)

## Two limits, for the one who asked

- Nobody can prove who plays, so a patient cheater can climb the board at 400 points a second, and could fill it so that no new player gets a row (such a player plays on, on their own phone). Nobody who is already in can be changed, slowed or pushed out by it if they hold a tree or more than 20 000 points.
- A tree stops being shared at about 2000 decorations. Her own phone keeps all of them.
