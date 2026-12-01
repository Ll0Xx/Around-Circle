import { test, describe, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { S2C, ROOM_STATES, TURN_PHASES } from 'around-circle-shared';
import { makeSocket, eventsOf, lastEvent, lobby, startedGame, seededRandom } from './helpers.js';

const TURN_TIMEOUT = 30_000;
const RECONNECT_TIMEOUT = 60_000;
const NO_MOVES_DELAY = 1_500;
const AUTO_ROLL_DELAY = 800;

beforeEach(() => mock.timers.enable({ apis: ['setTimeout'] }));
afterEach(() => mock.timers.reset());

// Advance one step for whoever's turn it is: wait for the automatic roll or for an unusable
// roll to pass, or pick a move (pickMove chooses the index)
const playStep = (room, bySeat, pickMove = () => 0) => {
  const { phase, currentPlayer } = room.gameState.turn;
  if (phase === TURN_PHASES.ROLL_DICE) {
    mock.timers.tick(AUTO_ROLL_DELAY);
  } else if (phase === TURN_PHASES.NO_MOVES) {
    mock.timers.tick(NO_MOVES_DELAY);
  } else if (phase === TURN_PHASES.SELECT_PIN) {
    room.handleExecuteMove(bySeat(currentPlayer), pickMove(room.gameState.ui.validMoves));
  } else {
    throw new Error(`stuck in phase ${phase}`);
  }
};

describe('lobby', () => {
  test('first player hosts and each join gets a seat and reconnect token', () => {
    const { sockets } = lobby(3);
    const joined = sockets.map(s => lastEvent(s, S2C.ROOM_JOINED));
    assert.deepEqual(joined.map(j => j.playerId), [1, 2, 3]);
    assert.deepEqual(joined.map(j => j.isHost), [true, false, false]);
    for (const j of joined) assert.match(j.reconnectToken, /^[0-9a-f-]{36}$/);
    assert.equal(new Set(joined.map(j => j.reconnectToken)).size, 3);
  });

  test('ids freed by leaving players are reused', () => {
    const { room, sockets } = lobby(3);
    room.removePlayer(sockets[1]);
    const newcomer = makeSocket();
    room.addPlayer(newcomer, 'New');
    assert.equal(lastEvent(newcomer, S2C.ROOM_JOINED).playerId, 2);
  });

  test('host role passes on when the host leaves', () => {
    const { room, sockets } = lobby(2);
    room.removePlayer(sockets[0]);
    assert.equal(room.hostSocketId, sockets[1].id);
  });

  test('names are trimmed and capped, with a default for empty names', () => {
    const { room } = lobby(0);
    const [a, b] = [makeSocket(), makeSocket()];
    room.addPlayer(a, `  ${'x'.repeat(50)}  `);
    room.addPlayer(b, '   ');
    const names = lastEvent(b, S2C.ROOM_UPDATED).players.map(p => p.name);
    assert.deepEqual(names, ['x'.repeat(20), 'Player 2']);
  });

  test('rejects a fifth player and joins after the game started', () => {
    const { room } = lobby(4);
    const late = makeSocket();
    room.addPlayer(late, 'Late');
    assert.equal(lastEvent(late, S2C.ROOM_ERROR).message, 'Room is full');

    const game = startedGame(2);
    const another = makeSocket();
    game.room.addPlayer(another, 'Late');
    assert.equal(lastEvent(another, S2C.ROOM_ERROR).message, 'Game already in progress');
  });
});

describe('starting a game', () => {
  test('only the host can start, with at least 2 players', () => {
    const solo = lobby(1);
    solo.room.startGame(solo.sockets[0]);
    assert.equal(lastEvent(solo.sockets[0], S2C.ROOM_ERROR).message, 'Need at least 2 players');

    const { room, sockets } = lobby(2);
    room.startGame(sockets[1]);
    assert.equal(lastEvent(sockets[1], S2C.ROOM_ERROR).message, 'Only the host can start the game');
    assert.equal(room.state, ROOM_STATES.LOBBY);
  });

  test('two players sit diagonally as players 1 and 4', () => {
    const { room, sockets } = startedGame(2);
    assert.deepEqual(Object.keys(room.gameState.players).map(Number), [1, 4]);
    assert.equal(lastEvent(sockets[1], S2C.ROOM_JOINED).playerId, 4);
  });

  test('seats are compacted after lobby changes, and every socket learns its seat', () => {
    const { room, sockets } = lobby(4);
    room.removePlayer(sockets[1]);            // seats 1, 3, 4 remain
    room.startGame(sockets[0]);
    assert.deepEqual(Object.keys(room.gameState.players).map(Number), [1, 2, 3]);
    const seats = [sockets[0], sockets[2], sockets[3]].map(s => lastEvent(s, S2C.ROOM_JOINED).playerId);
    assert.deepEqual(seats, [1, 2, 3]);
    for (const [seat, socketId] of room.playerIdToSocket) {
      assert.equal(room.players.get(socketId).playerId, seat);
    }
  });
});

describe('turns', () => {
  test('dice roll by themselves shortly after a turn starts', () => {
    const { room, bySeat } = startedGame(2);
    mock.timers.tick(AUTO_ROLL_DELAY - 1);
    assert.equal(room.gameState.turn.phase, TURN_PHASES.ROLL_DICE);
    mock.timers.tick(1);
    assert.notEqual(room.gameState.turn.phase, TURN_PHASES.ROLL_DICE);
    assert.equal(eventsOf(bySeat(4), S2C.GAME_DICE_ROLLED).length, 1, 'everyone sees the roll');
  });

  test('a roll request rolls at once, and the automatic roll then does not roll again', () => {
    const { room, bySeat } = startedGame(2);
    room.handleRollDice(bySeat(1));
    mock.timers.tick(AUTO_ROLL_DELAY);
    assert.equal(eventsOf(bySeat(1), S2C.GAME_DICE_ROLLED).length, 1);
  });

  test('only the current player may act', () => {
    const { room, bySeat } = startedGame(2);
    room.handleRollDice(bySeat(4));
    assert.equal(lastEvent(bySeat(4), S2C.ROOM_ERROR).message, 'Not your turn');
    assert.equal(room.gameState.turn.phase, TURN_PHASES.ROLL_DICE);
  });

  test("a stale move index cannot move the previous player's pin", () => {
    mock.method(Math, 'random', seededRandom(7));
    const { room, bySeat } = startedGame(2);

    // Play until a turn ends right after a move, then replay an old index as the next player
    for (let i = 0; i < 500; i++) {
      const { phase, currentPlayer } = room.gameState.turn;
      playStep(room, bySeat);
      const now = room.gameState.turn;
      if (phase === TURN_PHASES.SELECT_PIN && now.currentPlayer !== currentPlayer) {
        const next = bySeat(now.currentPlayer);
        const before = JSON.stringify(room.gameState.players);
        room.handleExecuteMove(next, 0);
        assert.equal(lastEvent(next, S2C.ROOM_ERROR).message, 'Invalid move');
        assert.equal(JSON.stringify(room.gameState.players), before);
        return;
      }
    }
    assert.fail('scenario not reached');
  });

  for (const playerCount of [2, 3, 4]) {
    test(`${playerCount}-player random games run to a winner without errors`, () => {
      for (let game = 0; game < 10; game++) {
        mock.method(Math, 'random', seededRandom(playerCount * 100 + game));
        const { room, sockets, bySeat } = startedGame(playerCount);
        const pick = (moves) => Math.floor(Math.random() * moves.length);

        for (let step = 0; room.state !== ROOM_STATES.FINISHED; step++) {
          assert.ok(step < 100_000, `game ${game} did not finish`);
          playStep(room, bySeat, pick);
        }

        assert.ok(room.gameState.result.winner, 'game has a winner');
        for (const socket of sockets) {
          assert.deepEqual(eventsOf(socket, S2C.ROOM_ERROR), [], `${socket.id} got an error`);
          // Anti-cheat: valid moves only reach the player whose turn it is
          const seat = [...room.playerIdToSocket].find(([, id]) => id === socket.id)[0];
          for (const [event, data] of socket.events) {
            if (data?.state && data.state.turn.currentPlayer !== seat) {
              assert.deepEqual(data.state.ui.validMoves, [], `${socket.id} saw moves on ${event}`);
            }
          }
        }
        mock.restoreAll();
      }
    });
  }
});

describe('disconnects', () => {
  test('the others see who lost connection', () => {
    const { room, bySeat } = startedGame(2);
    room.removePlayer(bySeat(4));
    const { players } = lastEvent(bySeat(1), S2C.ROOM_UPDATED);
    assert.equal(players.find(p => p.playerId === 4).connected, false);
  });

  test('a player reconnects with their token and gets the game back', () => {
    const { room, bySeat, tokenOf } = startedGame(2);
    const host = bySeat(1);
    room.removePlayer(host);

    const back = makeSocket();
    assert.equal(room.reconnectPlayer(back, tokenOf(host)), true);
    const joined = lastEvent(back, S2C.ROOM_JOINED);
    assert.equal(joined.playerId, 1);
    assert.equal(joined.isHost, true, 'host rights survive the reconnect');
    assert.ok(lastEvent(back, S2C.GAME_STATE).state);
  });

  test('reconnecting needs the right token for a disconnected seat', () => {
    const { room, bySeat, tokenOf } = startedGame(2);
    const wrong = makeSocket();
    assert.equal(room.reconnectPlayer(wrong, 'not-a-token'), false);
    assert.ok(lastEvent(wrong, S2C.ROOM_RECONNECT_FAILED));

    const stillConnected = makeSocket();
    assert.equal(room.reconnectPlayer(stillConnected, tokenOf(bySeat(4))), false);
  });

  test("a disconnected player's turn is skipped after the timeout, without rolling for them", () => {
    const { room, bySeat } = startedGame(2);
    room.removePlayer(bySeat(1));
    mock.timers.tick(TURN_TIMEOUT - 1);
    assert.equal(room.gameState.turn.currentPlayer, 1);
    assert.deepEqual(eventsOf(bySeat(4), S2C.GAME_DICE_ROLLED), []);
    mock.timers.tick(1);
    assert.equal(room.gameState.turn.currentPlayer, 4);
  });

  test('reconnecting cancels the turn timeout and rolls for the returning player', () => {
    const { room, bySeat, tokenOf } = startedGame(2);
    const host = bySeat(1);
    room.removePlayer(host);
    mock.timers.tick(10_000);
    const back = makeSocket();
    room.reconnectPlayer(back, tokenOf(host));
    assert.equal(room.turnTimer, null);
    mock.timers.tick(AUTO_ROLL_DELAY);
    assert.equal(eventsOf(back, S2C.GAME_DICE_ROLLED).length, 1);
  });

  test('the timeout moves on to the next disconnected player and is not reset by others', () => {
    // Seats 1, 2, 3 take turns 1 -> 3 -> 2
    const { room, bySeat } = startedGame(3);
    room.removePlayer(bySeat(1));
    mock.timers.tick(25_000);
    room.removePlayer(bySeat(3));      // must not restart player 1's countdown
    mock.timers.tick(5_000);
    assert.equal(room.gameState.turn.currentPlayer, 3);
    mock.timers.tick(TURN_TIMEOUT);
    assert.equal(room.gameState.turn.currentPlayer, 2);
  });

  test('a player who does not come back forfeits and the last one standing wins', () => {
    const { room, bySeat } = startedGame(2);
    const host = bySeat(1);
    room.removePlayer(bySeat(4));
    mock.timers.tick(RECONNECT_TIMEOUT);

    assert.equal(room.state, ROOM_STATES.FINISHED);
    const { state } = lastEvent(host, S2C.GAME_STATE);
    assert.equal(state.result.isGameOver, true);
    assert.equal(state.result.winner, 1);
    assert.equal(room.turnTimer, null);
    assert.equal(room.reconnectTimers.size, 0);
  });

  test('leaving on purpose gives up the seat at once and passes the turn on', () => {
    // Seats 1, 2, 3 take turns 1 -> 3 -> 2
    const { room, bySeat } = startedGame(3);
    const other = bySeat(2);
    room.removePlayer(bySeat(1), { forfeit: true });

    assert.equal(room.state, ROOM_STATES.PLAYING);
    assert.equal(room.playerIdToSocket.has(1), false);
    assert.equal(room.reconnectTimers.size, 0, 'no seat held for a reconnect');
    assert.equal(room.gameState.turn.currentPlayer, 3);
    assert.deepEqual(lastEvent(other, S2C.ROOM_UPDATED).players.map(p => p.playerId), [2, 3]);
  });

  test('when the second-to-last player leaves, the one left wins', () => {
    const { room, bySeat } = startedGame(2);
    room.removePlayer(bySeat(1), { forfeit: true });

    assert.equal(room.state, ROOM_STATES.FINISHED);
    assert.equal(lastEvent(bySeat(4), S2C.GAME_OVER).winner, 4);
    assert.equal(room.autoRollTimer, null);
  });
});

describe('room rules', () => {
  test('the host sets rules in the lobby and everyone sees them', () => {
    const { room, sockets } = lobby(2);
    room.setRules(sockets[0], { startHelp: 'firstRoll' });
    assert.deepEqual(lastEvent(sockets[1], S2C.ROOM_UPDATED).rules, { startHelp: 'firstRoll' });
  });

  test('only the host may change them, only before the game, and bad values become the default', () => {
    const { room, sockets } = lobby(2);
    room.setRules(sockets[1], { startHelp: 'firstRoll' });
    assert.equal(lastEvent(sockets[1], S2C.ROOM_ERROR).message, 'Only the host can change the rules');
    room.setRules(sockets[0], { startHelp: 'cheat' });
    assert.equal(room.rules.startHelp, 'off');

    room.startGame(sockets[0]);
    room.setRules(sockets[0], { startHelp: 'firstRoll' });
    assert.equal(lastEvent(sockets[0], S2C.ROOM_ERROR).message, 'Rules can only change before the game starts');
  });

  test('the game plays with the rules: first rolls include a 1', () => {
    const { room, sockets } = lobby(2);
    room.setRules(sockets[0], { startHelp: 'firstRoll' });
    room.startGame(sockets[0]);
    assert.equal(room.gameState.config.rules.startHelp, 'firstRoll');

    mock.timers.tick(AUTO_ROLL_DELAY);
    assert.equal(lastEvent(sockets[0], S2C.GAME_DICE_ROLLED).values[0], 1);
  });
});
