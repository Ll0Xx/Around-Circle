import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { MoveValidator } from '../src/index.js';
import { buildState, track, home, describeMoves } from './helpers.js';

// Board reference: entry points 1:36 2:18 3:54 4:0, home entries 1:33 2:15 3:51 4:69,
// inner corners 6, 24, 42, 60.
const movesFor = (options, pinId) => {
  const moves = new MoveValidator(buildState(options)).getValidMoves();
  return describeMoves(pinId ? moves.filter(m => m.pinId === pinId) : moves);
};

describe('dice availability', () => {
  test('no moves without a roll', () => {
    assert.deepEqual(movesFor({}), []);
  });

  test('used dice are not available again', () => {
    assert.deepEqual(movesFor({ dice: [1, 4], usedDice: [1] }), []);
    assert.deepEqual(movesFor({ dice: [1, 4], usedDice: [1, 4] }), []);
  });

  test('doubles do not produce duplicate moves', () => {
    const moves = new MoveValidator(buildState({ dice: [1, 1] })).getValidMoves();
    assert.deepEqual(describeMoves(moves), ['p1-1->track:36']);
  });
});

describe('leaving the start area', () => {
  test('the front pin exits onto the entry point with a die matching its slot', () => {
    assert.deepEqual(movesFor({ dice: [1, 4] }), ['p1-1->track:36']);
  });

  test('no moves when no die matches the front slot', () => {
    assert.deepEqual(movesFor({ dice: [2, 3] }), []);
  });

  test('a pin may exit with its slot number once the slots in front are empty', () => {
    assert.deepEqual(
      movesFor({ dice: [2, 6], pins: { 'p1-1': track(40) } }),
      ['p1-1->track:42', 'p1-1->track:46', 'p1-2->track:36']
    );
  });

  test('pins can shift forward into empty start slots', () => {
    assert.deepEqual(
      movesFor({ dice: [1, 5], pins: { 'p1-1': track(40) } }),
      ['p1-1->track:41', 'p1-1->track:45', 'p1-2->start:1']
    );
  });

  test('cannot exit onto an own pin', () => {
    assert.deepEqual(
      movesFor({ dice: [1, 4], pins: { 'p1-6': track(36) } }),
      ['p1-6->track:37', 'p1-6->track:40']
    );
  });

  test('exiting onto an enemy pin captures it', () => {
    const moves = new MoveValidator(buildState({ dice: [1, 4], pins: { 'p2-1': track(36) } })).getValidMoves();
    assert.equal(moves.length, 1);
    assert.equal(moves[0].capturedPin.id, 'p2-1');
  });
});

describe('track movement', () => {
  test('cannot jump over any pin', () => {
    assert.deepEqual(
      movesFor({ dice: [1, 4], pins: { 'p1-1': track(10), 'p2-1': track(12) } }, 'p1-1'),
      ['p1-1->track:11']
    );
  });

  test('landing on an enemy pin captures it', () => {
    const moves = new MoveValidator(
      buildState({ dice: [2, 5], pins: { 'p1-1': track(10), 'p2-1': track(12) } })
    ).getValidMoves().filter(m => m.pinId === 'p1-1');
    assert.deepEqual(describeMoves(moves), ['p1-1->track:12']);
    assert.equal(moves[0].capturedPin.id, 'p2-1');
  });

  test('cannot land on an own pin', () => {
    assert.deepEqual(
      movesFor({ dice: [2, 4], pins: { 'p1-1': track(10), 'p1-2': track(12) } }, 'p1-1'),
      []
    );
  });

  test('wraps around the end of the track', () => {
    assert.deepEqual(
      movesFor({ dice: [3, 5], currentPlayer: 2, pins: { 'p2-1': track(70) } }, 'p2-1'),
      ['p2-1->track:1', 'p2-1->track:3']
    );
  });
});

describe('entering home', () => {
  test('dice beyond the home entry continue into the home slots', () => {
    assert.deepEqual(
      movesFor({ dice: [4, 2], pins: { 'p1-1': track(31) } }, 'p1-1'),
      ['p1-1->home:2', 'p1-1->track:33']
    );
  });

  test('from the home entry the die value is the home slot', () => {
    assert.deepEqual(
      movesFor({ dice: [6, 1], pins: { 'p1-1': track(33) } }, 'p1-1'),
      ['p1-1->home:1', 'p1-1->home:6']
    );
  });

  test('cannot jump over a pin on the track before the home entry', () => {
    const moves = new MoveValidator(
      buildState({ dice: [4, 1], pins: { 'p1-1': track(31), 'p2-1': track(32) } })
    ).getValidMoves().filter(m => m.pinId === 'p1-1');
    assert.deepEqual(describeMoves(moves), ['p1-1->track:32']);
  });

  test('cannot jump over own pins inside home', () => {
    assert.deepEqual(
      movesFor({ dice: [2, 3], pins: { 'p1-1': track(33), 'p1-2': home(1) } }, 'p1-1'),
      []
    );
  });
});

describe('moving inside home', () => {
  test('moves deeper with exact rolls only', () => {
    assert.deepEqual(movesFor({ dice: [3, 5], pins: { 'p1-1': home(2) } }, 'p1-1'), ['p1-1->home:5']);
  });

  test('cannot jump over own pins', () => {
    assert.deepEqual(
      movesFor({ dice: [3, 1], pins: { 'p1-1': home(2), 'p1-2': home(4) } }, 'p1-1'),
      ['p1-1->home:3']
    );
  });

  test('a pin in the final slot never moves', () => {
    assert.deepEqual(movesFor({ dice: [1, 2], pins: { 'p1-1': home(6) } }, 'p1-1'), []);
  });
});

describe('shortcuts between inner corners', () => {
  // Player 4 enters at 0 and turns home at 69, so corners 6..60 are all on the way
  test('rolls of 1..3 jump that many corners ahead', () => {
    assert.deepEqual(
      movesFor({ dice: [1, 2], currentPlayer: 4, pins: { 'p4-1': track(6) } }, 'p4-1'),
      ['p4-1->track:24*', 'p4-1->track:42*', 'p4-1->track:7', 'p4-1->track:8']
    );
    assert.deepEqual(
      movesFor({ dice: [3, 5], currentPlayer: 4, pins: { 'p4-1': track(6) } }, 'p4-1'),
      ['p4-1->track:11', 'p4-1->track:60*', 'p4-1->track:9']
    );
  });

  test('cannot jump over a pin on an intermediate corner', () => {
    assert.deepEqual(
      movesFor({ dice: [2, 5], currentPlayer: 4, pins: { 'p4-1': track(6), 'p1-1': track(24) } }, 'p4-1'),
      ['p4-1->track:11', 'p4-1->track:8']
    );
  });

  test('a shortcut onto an enemy pin captures it', () => {
    const moves = new MoveValidator(
      buildState({ dice: [1, 5], currentPlayer: 4, pins: { 'p4-1': track(6), 'p1-1': track(24) } })
    ).getValidMoves().filter(m => m.isShortcut);
    assert.equal(moves.length, 1);
    assert.equal(moves[0].capturedPin.id, 'p1-1');
  });

  test('cannot shortcut past the own home entry', () => {
    // Player 1 at corner 24 is 9 steps from home entry 33; every shortcut overshoots it
    assert.deepEqual(
      movesFor({ dice: [1, 2], pins: { 'p1-1': track(24) } }, 'p1-1'),
      ['p1-1->track:25', 'p1-1->track:26']
    );
  });
});
