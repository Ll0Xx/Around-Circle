# Around Circle — Game Rules

| | |
|---|---|
| **Players** | 2 – 4 |
| **Components** | Cross-shaped board, 6 pins per player, 2 six-sided dice (2d6) |
| **Goal** | Be the first to move all 6 pins from the Start area to Home |

> These are the rules of the game. The engine in `packages/shared` follows all of them except
> the mandatory maximum move — see [Implementation status](#implementation-status) at the end.

---

## 1. The board

![Board scheme](../packages/client/src/game_field_scheme.png)

- **Main track** — 72 spaces around the cross. All movement on it is **clockwise**.
- **Start area** — each player has a vertical line of 6 slots (1 – 6) next to the track.
- **Home** — each player has a row of 6 slots leading from the track toward the center.
- **Inner corners** — the 4 corners where the arms of the cross meet. They allow shortcuts
  across the center (see [Corner jump](#41-corner-jump-shortcuts)).

| Player | Color | Enters track at | Turns into Home at |
|---|---|---|---|
| 1 | Blue | 36 | 33 |
| 2 | Yellow | 18 | 15 |
| 3 | Green | 54 | 51 |
| 4 | Red | 0 | 69 |

Inner corners are track spaces 6, 24, 42 and 60. In a 2-player game the players sit
diagonally (Blue and Red).

## 2. Turn order

Turns pass **clockwise** around the board, the same direction the pins travel:
**Blue → Green → Red → Yellow** (east → south → west → north). Empty seats are skipped.
Blue starts if present.

On your turn:

1. Roll both dice. The game rolls them for you a moment after your turn starts.
2. Use the dice to move pins (see [Dice](#3-dice)). Each die is a separate move.
3. When all moves are used — or none of the remaining dice can be used — the turn passes
   to the next player (unless double sixes give another roll).

## 3. Dice

- **Separate moves** — each die is used as its own move, on the same pin or on different
  pins. Dice values are never added together into one move.
- **Doubles** — rolling a double (e.g. 3 + 3) gives **4 moves** of that value.
- **Double sixes** — rolling 6 + 6 gives 4 moves of 6 **plus an additional roll**.
- **Mandatory maximum move** *(planned, not enforced yet)* — you must always play the highest
  possible move.
  *Example:* you roll 3 and 5, and can only move one pin 3 spaces or another pin 5 spaces —
  you must use the 5.

## 4. Moving on the track

- **No jumping** — a pin can never jump over another pin, yours or an opponent's.
  This applies everywhere: the Start area, the main track and Home.
- **No stacking** — a pin can never end its move on a space occupied by your own pin.
- **Knock out** — if your move ends exactly on a space occupied by an opponent's pin,
  that pin is sent back to its owner's Start area, into the **highest available slot**.

### 4.1 Corner jump (shortcuts)

The inner corners allow rapid travel across the center of the board.

- **The jump** — if your pin stands on an inner corner and you roll a **1, 2 or 3**, you may
  use that die to jump to another inner corner, moving clockwise. The die value is the
  number of corners you jump:
  - **1** — the next corner
  - **2** — the opposite corner
  - **3** — the third corner
- **No jumping over corners** — you cannot jump past a corner that has a pin on it (yours or
  an opponent's). E.g. a jump of 2 is blocked if the next corner is occupied.
- **Aggressive jump** — you may land on a corner occupied by an opponent's pin to knock it out.
- **Own pin** — you cannot land on a corner occupied by your own pin.
- **Home entrance** — you cannot jump past your own Home entrance
  (see [Entering Home](#6-entering-home)).

## 5. Leaving the Start area

Pins begin in a vertical line in slots 1 – 6 and must be "unlocked" to enter the track.

- **Exact roll to exit** — to move a pin onto the track you must use a die whose value
  matches the pin's current slot number.
  - Pin in slot 1 needs a **1**.
  - Pin in slot 4 needs a **4**.
- **No jumping** — a pin cannot exit past pins standing in front of it.
- **Internal sorting** — you may use a die to move a pin forward inside the Start area into
  empty space, so it can be unlocked with a lower roll.

## 6. Entering Home

- **The entrance** — you must roll the **exact number** to land on an empty slot in your
  Home row.
- **No second lap** — a pin can never move past its Home entrance. If the roll is too high to
  land in Home, or the path into Home is blocked by your own pins, that pin cannot use that
  die — use it for another pin, or it is lost.
- **Arranging Home** — inside Home pins cannot jump over each other. If there are gaps
  between your pins, use exact rolls to shuffle the front pins forward and make room for
  the ones behind.

## 7. Optional rule: easy start

Chosen before the game: by the host in an online room's waiting room, or in **Settings** for
games against bots. Off by default.

| Option | When it applies |
|---|---|
| Off | Never (standard rules) |
| First roll of the game | Each player's very first roll |
| While all your pins are in Start | Whenever none of your pins is on the track or in Home |

When it applies, one die always shows **1** and the other is rolled as usual, so a pin can
leave Start instead of waiting turn after turn for a 1.

## 8. Winning

- A player finishes once all 6 of their pins are in Home.
- The first player to finish wins and the game ends.

> Planned: a game room setting to let the remaining players continue for 2nd, 3rd and
> 4th place.

---

## Implementation status

How the engine (`packages/shared/src/MoveValidator.js`, `GameReducer.js`) compares with the
rules above. Each implemented rule is covered by a test in `packages/shared/test/`.

| Rule | Status |
|---|---|
| Clockwise movement, 72-space track; turns in the same direction | ✅ Implemented |
| Dice as separate moves, doubles = 4 moves | ✅ Implemented |
| Double sixes give another roll | ✅ Implemented — also when no move is possible |
| **Mandatory maximum move** | ⏳ Planned — not enforced yet, any valid move may be played (`MoveValidator.filterMaximumMoves` only removes duplicates) |
| No jumping (Start, track, Home) | ✅ Implemented |
| No landing on own pin | ✅ Implemented — also blocks exiting Start onto your own pin |
| Knock out → highest free Start slot | ✅ Implemented |
| Exit Start with exact slot number, internal sorting | ✅ Implemented |
| Corner jump (1 – 3 corners ahead, no jumping over occupied corners, knock out on landing) | ✅ Implemented |
| Corner jump cannot pass own Home entrance | ✅ Implemented |
| Exact roll into Home, no jumping inside Home | ✅ Implemented |
| No second lap | ✅ Implemented |
| Game ends with the first finisher | ✅ Implemented — placings for the other players are planned as a room setting |
| Turn passes when no die can be used | ✅ Implemented (not stated in the rules above, added for completeness) |

Online play adds rules that only apply to multiplayer games: a disconnected player's
turn is skipped after 30 seconds, and their seat is forfeited after 60 seconds. A player who
leaves the game on purpose forfeits at once. When only one player is left, they win.
