import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialState, gameReducer, chooseBotMove, MoveValidator, ACTIONS, TURN_PHASES, PIN_LOCATIONS
} from '../src/index.js';
import { buildState, track, seededRandom } from './helpers.js';

const movesFor = (state) => new MoveValidator(state).getValidMoves();

describe('chooseBotMove', () => {
  test('knocks out an opponent when it can', () => {
    const state = buildState({ dice: [3, 5], pins: { 'p1-1': track(40), 'p4-1': track(43) } });
    const move = chooseBotMove(state, { moves: movesFor(state) });
    assert.equal(move.pinId, 'p1-1');
    assert.equal(move.capturedPin?.id, 'p4-1');
  });

  test('takes a pin into Home rather than moving another one along the track', () => {
    // Only the 4 is left: p1-1 can enter Home (2 steps to the entrance at 33, then slot 2)
    const state = buildState({ dice: [4, 2], usedDice: [2], pins: { 'p1-1': track(31), 'p1-2': track(50) } });
    const move = chooseBotMove(state, { moves: movesFor(state) });
    assert.equal(move.pinId, 'p1-1');
    assert.equal(move.toLocation, PIN_LOCATIONS.HOME);
  });

  test('moves a pin out of reach of an opponent behind it', () => {
    // Red at 14 can hit p1-1 at 20 with a 6; after a 3 it is 9 ahead. p1-2 would gain as much.
    const state = buildState({
      dice: [3, 1], usedDice: [1],
      pins: { 'p1-1': track(20), 'p1-2': track(50), 'p4-1': track(14) }
    });
    const move = chooseBotMove(state, { moves: movesFor(state) });
    assert.equal(move.pinId, 'p1-1');
  });

  test('returns null when there is nothing to play', () => {
    assert.equal(chooseBotMove(createInitialState(2)), null);
  });
});

// Play a whole game: `pick(state)` chooses each move for the current player
const playGame = (seats, pick, random) => {
  let state = createInitialState(seats);
  for (let step = 0; step < 20_000; step++) {
    const { phase } = state.turn;
    if (phase === TURN_PHASES.GAME_OVER) return state;
    if (phase === TURN_PHASES.ROLL_DICE) {
      const values = [Math.floor(random() * 6) + 1, Math.floor(random() * 6) + 1];
      state = gameReducer(state, { type: ACTIONS.ROLL_DICE, payload: { values } });
    } else if (phase === TURN_PHASES.NO_MOVES) {
      state = gameReducer(state, { type: ACTIONS.PASS_TURN });
      continue;
    } else if (phase === TURN_PHASES.SELECT_PIN && state.ui.validMoves.length > 0) {
      const move = pick(state);
      assert.ok(state.ui.validMoves.includes(move), 'picks one of the moves on offer');
      state = gameReducer(state, { type: ACTIONS.EXECUTE_MOVE, payload: { move } });
      state = gameReducer(state, { type: ACTIONS.END_ANIMATION });
    }
    state = gameReducer(state, { type: ACTIONS.RESOLVE_TURN });
  }
  assert.fail('game did not finish');
};

describe('bot games', () => {
  test('four bots play games through to a winner', () => {
    for (let game = 0; game < 3; game++) {
      const random = seededRandom(game + 1);
      const state = playGame(4, s => chooseBotMove(s, { random }), random);
      assert.ok(state.result.winner);
    }
  });

  test('the bot beats a player who moves at random', () => {
    let botWins = 0;
    const games = 20;
    for (let game = 0; game < games; game++) {
      const random = seededRandom(100 + game);
      // Blue (1) is the bot, Red (4) picks any valid move
      const pick = (s) => (s.turn.currentPlayer === 1
        ? chooseBotMove(s, { random })
        : s.ui.validMoves[Math.floor(random() * s.ui.validMoves.length)]);
      if (playGame([1, 4], pick, random).result.winner === 1) botWins++;
    }
    assert.ok(botWins >= 16, `bot won ${botWins} of ${games}`);
  });
});
