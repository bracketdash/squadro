# Squadro Trainer

1. Go here: https://bracketdash.github.io/squadro/
2. Play the game as normal: tap one of your pieces to move it along its lane. Lime goes first. The line above the board says whose turn it is, and who won. The piece slides to where it stops, and any it jumps slide back to their edge. The last move is marked in yellow, where the piece was and where it went. The arrow at the top right switches between normal and fast animations. (If your device is set to reduce motion, the pieces just change places.)
3. See the best next move: the piece to move is highlighted, and the hint under the board says when a player can force a win.
4. To match a game already in progress, tap Edit board, tap a piece, then a square on its lane to move it there (tap the piece again to turn it around, so it's coming back; a piece coming back onto its own edge is home), then tap Done. Switch whose turn it is at any time and undo moves (on a phone, with the arrow beside whose turn it is).
5. Or play against MinnieMax: the control bar has a row for each player: P1 for Lime (who moves first) and P2 for Orange. Choose Low, Mid or High in one row and MinnieMax plays that side by itself, thinking that hard; Manual, the default, is you. The best move always shows on your turns (*Highlight best move*, under the rows, stays on): this is for finding good moves, not a replacement for the real game. Choose an effort in both rows to watch MinnieMax play itself.

## How it works

The suggestions come from [MinnieMax](https://github.com/bracketdash/minnie-max), which assumes both players play their best, so the suggested move is the one that holds up against the strongest reply. It gets about 1 second to think over a suggestion; when it plays a side, Low, Mid or High gives it about half a second, 1 second or 4.6 seconds, and it looks as many moves ahead as it can in that time. Beyond that it judges a board by how far along each player's four best pieces are, since four pieces home wins.

The rules live in `squadro.js`. For editing, it also reads a piece's place on its trip from the board, from waiting on its own edge, out across the crossings to the far edge and back, to home: going out and coming back pass the same squares, facing opposite ways, so tapping the picked piece again flips it between the two. A board that a game can't have (a piece off its lane, two in one lane, or two on one square) can't be made, and a saved step like that is dropped.

Jumped pieces go back to the start of their trip, so a game could go around in circles: if the same position comes up three times, the game is a draw.

## Built with

[MinnieMax](https://bracketdash.github.io/minnie-max/) does the thinking and draws the control bar, and [Playset](https://bracketdash.github.io/playset/) draws the page: its stylesheet, the help window and the light / dark / system switch. Both load from jsDelivr, so the folder is just the page, `app.js` (the page's code), `squadro.js` (the rules) and `styles.css`. Open `index.html` straight from disk, or see it live. The tests use the seeded random numbers from Playset's utils plugin.

Tests: `npm install`, then `npm test`. `tests/rules.test.js` checks that the last move, and the pieces it jumped, are found in random games. It also checks the speeds, the jumps, the turn at the far side, the win, which boards a game can have, and moving and turning pieces while editing. `tests/page.test.js` checks that `index.html` asks for the newest copy of each file. Run `npm run stamp` after changing one, so nobody's browser mixes the new page with an old file it had saved.
