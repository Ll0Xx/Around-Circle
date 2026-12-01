import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, gameReducer, rollDiceValues, ACTIONS, TURN_PHASES, PIN_LOCATIONS } from '../src/index.js';
import { buildState, placePins, track, home, start, findPin } from './helpers.js';

const roll = (state, values) => gameReducer(state, { type: ACTIONS.ROLL_DICE, payload: { values } });
const execute = (state, move) => gameReducer(state, { type: ACTIONS.EXECUTE_MOVE, payload: { move } });

describe('createInitialState', () => {
  test('creates N consecutive players with all pins in start slots 1..6', () => {
    const state = createInitialState(4);
    assert.deepEqual(Object.keys(state.players).map(Number), [1, 2, 3, 4]);
    for (const player of Object.values(state.players)) {
      assert.deepEqual(player.pins.map(p => p.slotNumber), [1, 2, 3, 4, 5, 6]);
      assert.ok(player.pins.every(p => p.location === PIN_LOCATIONS.START));
    }
    assert.equal(state.turn.currentPlayer, 1);
    assert.equal(state.turn.phase, TURN_PHASES.ROLL_DICE);
  });

  test('accepts explicit non-consecutive player ids', () => {
    const state = createInitialState([1, 4]);
    assert.deepEqual(Object.keys(state.players).map(Number), [1, 4]);
    assert.equal(state.config.playerCount, 2);
    assert.equal(state.turn.currentPlayer, 1);
  });
});

describe('ROLL_DICE', () => {
  test('normal roll gives one move per die', () => {
    const state = roll(createInitialState(4), [3, 5]);
    assert.equal(state.turn.phase, TURN_PHASES.SELECT_PIN);
    assert.deepEqual(state.dice.availableDice, [3, 5]);
    assert.equal(state.turn.movesRemaining, 2);
    assert.equal(state.turn.hasRolledDoubles, false);
    assert.equal(state.turn.grantExtraRoll, false);
    assert.equal(state.turn.consecutiveDoubles, 0);
  });

  test('doubles give four moves of that value', () => {
    const state = roll(createInitialState(4), [3, 3]);
    assert.deepEqual(state.dice.availableDice, [3, 3, 3, 3]);
    assert.equal(state.turn.movesRemaining, 4);
    assert.equal(state.turn.hasRolledDoubles, true);
    assert.equal(state.turn.consecutiveDoubles, 1);
    assert.equal(state.turn.grantExtraRoll, false);
  });

  test('double sixes grant an extra roll', () => {
    const state = roll(createInitialState(4), [6, 6]);
    assert.equal(state.turn.grantExtraRoll, true);
  });

  test('resets used dice and records roll history', () => {
    let state = roll(createInitialState(4), [1, 2]);
    state = { ...state, dice: { ...state.dice, usedDice: [1] } };
    state = roll(state, [4, 5]);
    assert.deepEqual(state.dice.usedDice, []);
    assert.deepEqual(state.dice.rollHistory, [[1, 2], [4, 5]]);
  });

  test('rolls random values 1..6 when none are provided', () => {
    for (let i = 0; i < 50; i++) {
      const { values } = gameReducer(createInitialState(4), { type: ACTIONS.ROLL_DICE }).dice;
      assert.equal(values.length, 2);
      for (const v of values) assert.ok(Number.isInteger(v) && v >= 1 && v <= 6);
    }
  });
});

describe('EXECUTE_MOVE', () => {
  const exitMove = {
    pinId: 'p1-1', playerId: 1, diceUsed: [1],
    fromLocation: PIN_LOCATIONS.START, fromPosition: 1,
    toLocation: PIN_LOCATIONS.TRACK, toPosition: 36,
    isShortcut: false, isHomeEntry: false, capturedPin: null
  };

  test('moves a pin from start onto the track', () => {
    const state = execute(buildState({ dice: [1, 4] }), exitMove);
    const pin = findPin(state, 'p1-1');
    assert.equal(pin.location, PIN_LOCATIONS.TRACK);
    assert.equal(pin.trackPosition, 36);
    assert.equal(pin.slotNumber, null);
    assert.equal(pin.distanceTraveled, 0);
    assert.deepEqual(state.dice.usedDice, [1]);
    assert.equal(state.turn.movesRemaining, 1);
    assert.equal(state.turn.phase, TURN_PHASES.ANIMATING);
    assert.equal(state.ui.animatingPin, 'p1-1');
  });

  test('accumulates distance traveled on track moves, including wraparound', () => {
    let state = buildState({ dice: [4, 5], pins: { 'p1-1': { ...track(70), distanceTraveled: 10 } } });
    state = execute(state, {
      ...exitMove, diceUsed: [4],
      fromLocation: PIN_LOCATIONS.TRACK, fromPosition: 70, toPosition: 2
    });
    const pin = findPin(state, 'p1-1');
    assert.equal(pin.trackPosition, 2);
    assert.equal(pin.distanceTraveled, 14);
  });

  test('sends a captured pin back to the highest free start slot', () => {
    let state = buildState({ dice: [1, 4], pins: { 'p2-1': track(36) } });
    const capturedPin = findPin(state, 'p2-1');
    state = execute(state, { ...exitMove, capturedPin });

    const captured = findPin(state, 'p2-1');
    assert.equal(captured.location, PIN_LOCATIONS.START);
    assert.equal(captured.trackPosition, null);
    assert.equal(captured.distanceTraveled, 0);
    // Slots 2..6 are still occupied, so slot 1 is the only free one
    assert.equal(captured.slotNumber, 1);
    assert.equal(findPin(state, 'p1-1').trackPosition, 36);
  });

  test('captured pin takes slot 6 when it is free', () => {
    let state = buildState({
      dice: [1, 4],
      pins: { 'p2-1': track(36), 'p2-6': track(50) }
    });
    state = execute(state, { ...exitMove, capturedPin: findPin(state, 'p2-1') });
    assert.equal(findPin(state, 'p2-1').slotNumber, 6);
  });

  test('moving into home updates slot and pinsHome count', () => {
    let state = buildState({ dice: [4, 5], pins: { 'p1-1': track(31) } });
    state = execute(state, {
      ...exitMove, diceUsed: [4],
      fromLocation: PIN_LOCATIONS.TRACK, fromPosition: 31,
      toLocation: PIN_LOCATIONS.HOME, toPosition: 2, isHomeEntry: true
    });
    const pin = findPin(state, 'p1-1');
    assert.equal(pin.location, PIN_LOCATIONS.HOME);
    assert.equal(pin.slotNumber, 2);
    assert.equal(pin.trackPosition, null);
    assert.equal(state.players[1].pinsHome, 1);
    assert.equal(state.result.isGameOver, false);
  });

  test('declares a winner when the last pin reaches home', () => {
    let state = buildState({
      dice: [1, 4],
      pins: {
        'p1-1': track(32),
        'p1-2': home(2), 'p1-3': home(3), 'p1-4': home(4), 'p1-5': home(5), 'p1-6': home(6)
      }
    });
    state = execute(state, {
      ...exitMove,
      fromLocation: PIN_LOCATIONS.TRACK, fromPosition: 32,
      toLocation: PIN_LOCATIONS.HOME, toPosition: 1, isHomeEntry: true
    });
    assert.equal(state.result.isGameOver, true);
    assert.equal(state.result.winner, 1);
    assert.deepEqual(state.result.rankings, [1]);
  });
});

describe('END_ANIMATION', () => {
  const animating = (turn, result) => {
    const state = buildState({ dice: [1, 4] });
    return {
      ...state,
      turn: { ...state.turn, phase: TURN_PHASES.ANIMATING, ...turn },
      ui: { ...state.ui, animatingPin: 'p1-1' },
      result: { ...state.result, ...result }
    };
  };
  const end = (state) => gameReducer(state, { type: ACTIONS.END_ANIMATION });

  test('returns to pin selection while moves remain', () => {
    const state = end(animating({ movesRemaining: 1 }));
    assert.equal(state.turn.phase, TURN_PHASES.SELECT_PIN);
    assert.equal(state.ui.animatingPin, null);
  });

  test('grants another roll after double sixes are used up', () => {
    const state = end(animating({ movesRemaining: 0, grantExtraRoll: true }));
    assert.equal(state.turn.phase, TURN_PHASES.ROLL_DICE);
    assert.equal(state.turn.grantExtraRoll, false);
  });

  test('ends the turn when no moves remain', () => {
    const state = end(animating({ movesRemaining: 0 }));
    assert.equal(state.turn.phase, TURN_PHASES.NEXT_TURN);
  });

  test('moves to GAME_OVER when the game has a winner', () => {
    const state = end(animating({ movesRemaining: 1 }, { isGameOver: true, winner: 1 }));
    assert.equal(state.turn.phase, TURN_PHASES.GAME_OVER);
  });
});

describe('RESET_GAME', () => {
  test('starts over with the same seats', () => {
    const state = gameReducer(createInitialState([1, 4]), { type: ACTIONS.RESET_GAME });
    assert.deepEqual(Object.keys(state.players).map(Number), [1, 4]);
  });
});

describe('NEXT_TURN', () => {
  const nextFrom = (state, currentPlayer) =>
    gameReducer({ ...state, turn: { ...state.turn, currentPlayer } }, { type: ACTIONS.NEXT_TURN });

  test('goes clockwise around the seats, like the pins: Blue, Green, Red, Yellow', () => {
    const state = createInitialState(4);
    assert.equal(nextFrom(state, 1).turn.currentPlayer, 3);
    assert.equal(nextFrom(state, 3).turn.currentPlayer, 4);
    assert.equal(nextFrom(state, 4).turn.currentPlayer, 2);
    assert.equal(nextFrom(state, 2).turn.currentPlayer, 1);
  });

  test('skips empty seats in 3-player games', () => {
    const state = createInitialState([1, 2, 3]);
    assert.equal(nextFrom(state, 1).turn.currentPlayer, 3);
    assert.equal(nextFrom(state, 3).turn.currentPlayer, 2);
    assert.equal(nextFrom(state, 2).turn.currentPlayer, 1);
  });

  test('cycles through non-consecutive player ids', () => {
    const state = createInitialState([1, 4]);
    assert.equal(nextFrom(state, 1).turn.currentPlayer, 4);
    assert.equal(nextFrom(state, 4).turn.currentPlayer, 1);
  });

  test('skips inactive players', () => {
    const base = createInitialState(4);
    const state = { ...base, players: { ...base.players, 3: { ...base.players[3], isActive: false } } };
    assert.equal(nextFrom(state, 1).turn.currentPlayer, 4);
  });

  test('resets turn and dice state', () => {
    let state = roll(createInitialState(4), [6, 6]);
    state = gameReducer(state, { type: ACTIONS.NEXT_TURN });
    assert.equal(state.turn.phase, TURN_PHASES.ROLL_DICE);
    assert.equal(state.turn.movesRemaining, 0);
    assert.equal(state.turn.grantExtraRoll, false);
    assert.equal(state.turn.consecutiveDoubles, 0);
    assert.deepEqual(state.dice.values, [null, null]);
    assert.deepEqual(state.dice.availableDice, []);
  });
});

describe('SYNC_STATE', () => {
  test('replaces state but keeps a locally running animation', () => {
    const local = { ...createInitialState(4) };
    local.ui = { ...local.ui, animatingPin: 'p1-1' };
    const incoming = placePins(roll(createInitialState(4), [2, 3]), { 'p1-1': start(1) });

    const state = gameReducer(local, { type: ACTIONS.SYNC_STATE, payload: { state: incoming } });
    assert.deepEqual(state.dice.values, [2, 3]);
    assert.equal(state.ui.animatingPin, 'p1-1');
  });
});

describe('RESOLVE_TURN', () => {
  const resolve = (state) => gameReducer(state, { type: ACTIONS.RESOLVE_TURN });

  test('offers the valid moves after a roll', () => {
    const state = resolve(roll(createInitialState(4), [1, 4]));
    assert.equal(state.turn.phase, TURN_PHASES.SELECT_PIN);
    assert.deepEqual(state.ui.validMoves.map(m => m.pinId), ['p1-1']);
    assert.deepEqual(state.ui.highlightedSpaces, [{ location: PIN_LOCATIONS.TRACK, position: 36 }]);
    assert.equal(state.ui.message, 'Select a pin to move (1 available)');
  });

  test('flags NO_MOVES when none of the dice can be used', () => {
    const state = resolve(roll(createInitialState(4), [2, 3]));
    assert.equal(state.turn.phase, TURN_PHASES.NO_MOVES);
    assert.deepEqual(state.ui.validMoves, []);
    assert.equal(state.turn.currentPlayer, 1);
  });

  test('recomputes moves for the remaining dice after a move', () => {
    let state = resolve(roll(createInitialState(4), [1, 4]));
    state = execute(state, state.ui.validMoves[0]);
    state = gameReducer(state, { type: ACTIONS.END_ANIMATION });
    state = resolve(state);
    assert.equal(state.turn.phase, TURN_PHASES.SELECT_PIN);
    assert.deepEqual(state.ui.validMoves.map(m => `${m.pinId}:${m.toPosition}`), ['p1-1:40']);
  });

  test('hands the turn to the next player when the turn is over', () => {
    const base = createInitialState(4);
    const state = resolve({ ...base, turn: { ...base.turn, phase: TURN_PHASES.NEXT_TURN } });
    assert.equal(state.turn.currentPlayer, 3);
    assert.equal(state.turn.phase, TURN_PHASES.ROLL_DICE);
  });

  test('leaves other phases untouched', () => {
    const state = createInitialState(4);
    assert.equal(resolve(state), state);
  });
});

describe('PASS_TURN', () => {
  const pass = (state) => gameReducer(state, { type: ACTIONS.PASS_TURN });
  const noMoves = (dice) => gameReducer(roll(createInitialState(4), dice), { type: ACTIONS.RESOLVE_TURN });

  test('passes to the next player and clears the dice', () => {
    const state = pass(noMoves([2, 3]));
    assert.equal(state.turn.currentPlayer, 3);
    assert.equal(state.turn.phase, TURN_PHASES.ROLL_DICE);
    assert.deepEqual(state.dice.values, [null, null]);
  });

  test('double sixes keep the turn for another roll', () => {
    const state = pass(noMoves([6, 6]));
    assert.equal(state.turn.currentPlayer, 1);
    assert.equal(state.turn.phase, TURN_PHASES.ROLL_DICE);
    assert.equal(state.turn.grantExtraRoll, false);
  });
});

describe('FORFEIT_PLAYER', () => {
  const forfeit = (state, playerId) => gameReducer(state, { type: ACTIONS.FORFEIT_PLAYER, payload: { playerId } });

  test('removes the player from the rotation', () => {
    const state = forfeit(createInitialState(4), 3);
    assert.equal(state.players[3].isActive, false);
    assert.equal(state.turn.currentPlayer, 1);
    assert.equal(state.result.isGameOver, false);
    assert.equal(gameReducer(state, { type: ACTIONS.NEXT_TURN }).turn.currentPlayer, 4);
  });

  test("hands over the turn when it was the forfeiting player's turn", () => {
    const state = forfeit(roll(createInitialState(4), [1, 4]), 1);
    assert.equal(state.turn.currentPlayer, 3);
    assert.equal(state.turn.phase, TURN_PHASES.ROLL_DICE);
  });

  test('the last remaining player wins', () => {
    const state = forfeit(createInitialState([1, 4]), 1);
    assert.equal(state.turn.phase, TURN_PHASES.GAME_OVER);
    assert.deepEqual(state.result, { isGameOver: true, winner: 4, rankings: [4] });
  });

  test('ignores unknown players', () => {
    const state = createInitialState([1, 4]);
    assert.equal(forfeit(state, 2), state);
  });
});

describe('start help rule', () => {
  const sixes = () => 0.99; // every random die is a 6
  const withRule = (startHelp, players = 4) => createInitialState(players, { startHelp });

  test('is off by default and rolls normally', () => {
    const state = createInitialState(4);
    assert.equal(state.config.rules.startHelp, 'off');
    assert.deepEqual(rollDiceValues(state, sixes), [6, 6]);
  });

  test('unknown values fall back to off', () => {
    assert.equal(withRule('always').config.rules.startHelp, 'off');
  });

  test('first roll: one die is a 1 on a player\'s first roll only', () => {
    let state = withRule('firstRoll');
    assert.deepEqual(rollDiceValues(state, sixes), [1, 6]);
    state = roll(state, [3, 5]);
    assert.equal(state.players[1].rollCount, 1);
    assert.deepEqual(rollDiceValues(state, sixes), [6, 6]);
  });

  test('all in Start: helps while every pin is in Start, not once one is out or Home', () => {
    const state = withRule('allInStart');
    assert.deepEqual(rollDiceValues(state, sixes), [1, 6]);
    assert.deepEqual(rollDiceValues(placePins(state, { 'p1-1': track(40) }), sixes), [6, 6]);
    assert.deepEqual(rollDiceValues(placePins(state, { 'p1-1': home(6) }), sixes), [6, 6]);
  });

  test('the roll message says when the rule gave the 1', () => {
    const state = gameReducer(withRule('allInStart'), { type: ACTIONS.ROLL_DICE });
    assert.equal(state.dice.values[0], 1);
    assert.match(state.ui.message, /easy start/);
  });

  test('playing again keeps the rules', () => {
    const state = gameReducer(withRule('firstRoll', [1, 4]), { type: ACTIONS.RESET_GAME });
    assert.equal(state.config.rules.startHelp, 'firstRoll');
  });
});

describe('messages', () => {
  test('name players by color', () => {
    const state = gameReducer(createInitialState(4), { type: ACTIONS.NEXT_TURN });
    assert.equal(state.ui.message, "Green's turn");
  });

  test('a knock-out names both colors', () => {
    let state = buildState({ dice: [1, 4], pins: { 'p4-1': track(36) } });
    state = execute(state, {
      pinId: 'p1-1', playerId: 1, diceUsed: [1],
      fromLocation: PIN_LOCATIONS.START, fromPosition: 1,
      toLocation: PIN_LOCATIONS.TRACK, toPosition: 36,
      capturedPin: findPin(state, 'p4-1')
    });
    assert.equal(state.ui.message, 'Blue knocked out a Red pin!');
  });
});
