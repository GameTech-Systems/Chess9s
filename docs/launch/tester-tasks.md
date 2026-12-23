# Tester tasks (soft launch, S29)

Give each tester the link and these tasks, and watch or ask them to note what happens. Watching beats asking whether they liked it: note where they stop, hesitate or ask for help. Quotas are in `docs/LAUNCH.md`, Gate 2.

## Tell each tester first

- Start with 2-player Standard (against the computer or a friend), then try a 3-player game.
- Nothing is Official yet: computer self-play found the sides even, and human playtests are what this round is for.
- Report any rule that felt unclear, and any move the board allowed or refused that surprised you. Say what you expected instead.
- There are no accounts, ratings or tournaments, so don't expect them.

## Five tasks

1. **Start a game without help.** From chess9s.com, start any game. Note the time to their first move and anything they had to ask.
2. **Say what the Coast pieces do.** After a few moves, ask them to explain the Dragon Tail, a Dragon Head and the Sun or Moon in their own words.
3. **Invite a friend to a room.** Make an online room and get a second person into it.
4. **Get back into a room.** Mid-game in a room, close the tab, then return to the same seat.
5. **Finish a game.** Play to a result. At least one group plays a 3-player game (one in a room, one on one screen).

## What to note

- Where they hesitate, misread a rule or ask for help, and what they expected instead.
- For every finished game: the ruleset, how many moves it lasted, about how many minutes, how it ended (checkmate, draw and why, resignation, time) and who won. "Save game record" (under More, or on the panel when the game ends) keeps the ruleset, moves and result in a file; ask for the file. Record games that were given up too, with the move and the reason.
- Device, browser and screen size.
- Anything that looks broken, with a screenshot if they can.

## Results sheet

One row a finished or abandoned game, so game length and the balance between the sides can be read from people and not only from computer self-play.

| Date | Ruleset | Players (people / computer level) | Moves | Minutes | How it ended | Winner's side | Record saved? |
| ---- | ------- | --------------------------------- | ----- | ------- | ------------ | ------------- | ------------- |

Use initials or a number for testers, never full names. Keep the filled-in sheet out of this repository.

## Device checks

- **Computer on phones.** On a mid-range Android phone and on an iPhone, play the computer at Hard and time its first three moves (seconds each). Note if the page freezes. Hard stops thinking after 3 seconds, so no move should take much longer; if the browser can't run it in the background, a line under the levels says Hard plays at Medium's strength.
- **Offline.** On one phone: visit once, install the app if offered, turn on airplane mode and play a game against the computer.
- **Screen reader.** One whole game with NVDA on Windows and one with VoiceOver on iPhone, by the checklist below.

## Screen-reader checklist (S108)

One whole game, twice: **NVDA on Windows** (Chrome or Firefox, with a keyboard) and **VoiceOver on iPhone** (Safari, by touch). Use a 2-player game against the computer at Easy, then, if time allows, a 3-player game on one screen. Note what was said, in the tester's own words, wherever it differs from what is written here.

Same for both:

1. **Start.** Open chess9s.com and start a game against the computer (Standard, you play Light). Can you get from the page's start to the board without help? (A "Skip to the board" link comes first.)
2. **Find the board.** The board is announced as a group, "Chess Nines board, light seat", with a line on the arrow keys.
3. **Pick up a piece.** Choose a pawn. Expect: "Light Pawn on e2 picked up. It can reach 2 squares." Put it back by choosing the same square: "Selection cleared."
4. **Hear where it can go.** With a piece picked up, move across the squares. Squares it can move to say "move here", squares with a piece it can take say "capture here", and your own pieces that can move say "can move".
5. **Move.** Put the piece on a square that says "move here". Expect the move: "Light Pawn e2 to e4." followed by the turn: "Dark to move."
6. **The computer's move.** The computer's reply is read without you doing anything, in the same words ("Dark Knight c8 to d6. Light to move."). Note if it is read twice or not at all.
7. **Check.** Play until a King is in check (or ask the owner for a short recorded game). Expect "In check." after the move.
8. **Checkmate or a draw.** Expect "Checkmate. Light wins." (or the draw's reason, then "Draw."), once, and no further "to move".
9. **Undo and New game.** Undo says "Move taken back." and whose move it is; New game says "New game." and the turn.
10. **Leave and come back.** Move focus out of the board and back in: it returns to the square you were on.

NVDA on Windows (keyboard):

- **Tab** reaches the board in one stop (not 81); **Tab** again leaves it. **Arrow keys** move between squares the way the board is drawn: Up, down, left and right are as drawn on the screen, whichever seat the board is turned to; a key at the edge of the board does nothing and does not wrap.
- **Enter** or **Space** picks up a piece and puts it down on a square that says "move here".
- Turn on Browse mode and Focus mode alternately (NVDA+Space): in Browse mode the squares are listed as buttons; check that both modes can play a move.
- The live region speaks after your own keystroke without cutting off the square just read: note any move said twice or swallowed.

VoiceOver on iPhone (touch):

- Swipe right through the page: the first stop is the "Skip to the board" link, then the page's controls.
- On the board, swipe right and left to go from square to square (reading order from the top left of the board as drawn); double-tap picks up a piece and puts it down on a square that says "move here". Rotor: Containers lists the board and its panel.
- With a Bluetooth keyboard, the arrow keys and Enter work as for NVDA.
- Turn the phone to landscape once: the board and panel stay readable and nothing is cut off.

3-player game on one screen (either reader): the board turns to the seat to move, and the seat is in the board's name ("Chess Nines board, dark seat"). A King taken or a Tail turned to stone is said in words, for example "Dark's King was captured by the Dragon. Dark is out and its pieces are stone.", followed by whose turn it is.

Record, for each reader: version and browser, which steps passed, the exact words heard where they differ, and anything that took more than a minute to find.

## Where feedback goes

The pinned post in the playtest-feedback Discussions category. Testers without a GitHub account send notes to the owner, who files them.
