import {
  TURN_PHASES, PIN_LOCATIONS, BOARD_CONFIG, PLAYER_COLORS, TURN_ORDER, START_HELP, DEFAULT_RULES, normalizeRules
} from './constants.js';
import { MoveValidator } from './MoveValidator.js';

// Create initial pin state for a player
const createPlayerPins = (playerId) => {
  const pins = [];
  for (let i = 1; i <= BOARD_CONFIG.PINS_PER_PLAYER; i++) {
    pins.push({
      id: `p${playerId}-${i}`,
      playerId,
      location: PIN_LOCATIONS.START,
      slotNumber: i,
      trackPosition: null,
      distanceTraveled: 0
    });
  }
  return pins;
};

// Create initial player state
const createPlayer = (playerId) => ({
  id: playerId,
  color: PLAYER_COLORS[playerId].name,
  colorHex: PLAYER_COLORS[playerId].hex,
  colorCss: PLAYER_COLORS[playerId].css,
  pins: createPlayerPins(playerId),
  pinsHome: 0,
  rollCount: 0,
  isActive: true
});

// Create initial game state.
// Accepts either a player count (1..N ids are created) or an explicit array
// of player ids - the server needs the latter to assign non-consecutive ids
// (e.g. [1, 4] for a 2-player game seated diagonally on the board).
export const createInitialState = (playerIdsOrCount = 4, rules = DEFAULT_RULES) => {
  const playerIds = Array.isArray(playerIdsOrCount)
    ? playerIdsOrCount
    : Array.from({ length: playerIdsOrCount }, (_, i) => i + 1);

  const players = {};
  for (const id of playerIds) {
    players[id] = createPlayer(id);
  }
  const playerCount = playerIds.length;
  const seatedInTurnOrder = TURN_ORDER.filter(id => players[id]);

  return {
    config: {
      playerCount,
      isDemo: false,
      rules: normalizeRules(rules)
    },
    turn: {
      currentPlayer: seatedInTurnOrder[0],
      phase: TURN_PHASES.ROLL_DICE,
      rollsRemaining: 1,
      movesRemaining: 0,
      hasRolledDoubles: false,
      consecutiveDoubles: 0,
      grantExtraRoll: false
    },
    dice: {
      values: [null, null],
      availableDice: [],    // Expanded dice values for moves
      isRolling: false,
      usedDice: [],
      rollHistory: []
    },
    players,
    ui: {
      selectedPin: null,
      validMoves: [],
      highlightedSpaces: [],
      animatingPin: null,
      message: 'Rolling the dice…'
    },
    result: {
      isGameOver: false,
      winner: null,
      rankings: []
    }
  };
};

export const ACTIONS = {
  INIT_GAME: 'INIT_GAME',
  ROLL_DICE: 'ROLL_DICE',
  SELECT_PIN: 'SELECT_PIN',
  DESELECT_PIN: 'DESELECT_PIN',
  SET_VALID_MOVES: 'SET_VALID_MOVES',
  EXECUTE_MOVE: 'EXECUTE_MOVE',
  END_ANIMATION: 'END_ANIMATION',
  NEXT_TURN: 'NEXT_TURN',
  RESOLVE_TURN: 'RESOLVE_TURN',
  PASS_TURN: 'PASS_TURN',
  FORFEIT_PLAYER: 'FORFEIT_PLAYER',
  SET_MESSAGE: 'SET_MESSAGE',
  RESET_GAME: 'RESET_GAME',
  SYNC_STATE: 'SYNC_STATE'
};

const colorOf = (playerId) => PLAYER_COLORS[playerId]?.name ?? `Player ${playerId}`;

// Does the "start help" rule give the current player a 1 on this roll?
export const startHelpApplies = (state) => {
  const player = state.players[state.turn.currentPlayer];
  switch (state.config.rules?.startHelp) {
    case START_HELP.FIRST_ROLL:
      return player.rollCount === 0;
    case START_HELP.ALL_IN_START:
      return player.pins.every(pin => pin.location === PIN_LOCATIONS.START);
    default:
      return false;
  }
};

// Roll two dice for the current player; with start help the first die is a 1
export const rollDiceValues = (state, random = Math.random) => {
  const die = () => Math.floor(random() * 6) + 1;
  return startHelpApplies(state) ? [1, die()] : [die(), die()];
};

// Check if dice are doubles
const isDoubles = (values) => values[0] === values[1];

// Check if player has won (all pins home)
const checkWinner = (player) => {
  return player.pins.every(pin => pin.location === PIN_LOCATIONS.HOME);
};

// Find the next active player in seat order (skips empty seats, e.g. [1, 4] in 2-player games)
const getNextPlayer = (currentPlayer, players) => {
  const playerIds = TURN_ORDER.filter(id => players[id]);
  const currentIndex = playerIds.indexOf(currentPlayer);
  for (let i = 1; i <= playerIds.length; i++) {
    const nextId = playerIds[(currentIndex + i) % playerIds.length];
    if (players[nextId] && players[nextId].isActive) {
      return nextId;
    }
  }
  return currentPlayer;
};

// Get available dice for moves based on roll
// Normal roll: [4, 1] = two separate moves
// Doubles: [3, 3] = four moves of 3
const getAvailableDiceValues = (values) => {
  if (isDoubles(values)) {
    // Doubles give 4 moves of that value
    return [values[0], values[0], values[0], values[0]];
  }
  // Normal roll: each die is used separately
  return [values[0], values[1]];
};

const withValidMoves = (state, moves) => ({
  ...state,
  ui: {
    ...state.ui,
    validMoves: moves,
    highlightedSpaces: moves.map(m => ({ location: m.toLocation, position: m.toPosition }))
  }
});

export const gameReducer = (state, action) => {
  switch (action.type) {
    case ACTIONS.INIT_GAME: {
      const { playerCount, rules } = action.payload;
      return createInitialState(playerCount, rules);
    }

    case ACTIONS.ROLL_DICE: {
      // Accept optional server-provided dice values
      const values = action.payload?.values || rollDiceValues(state);
      const helped = startHelpApplies(state);
      const { currentPlayer } = state.turn;
      const doubles = isDoubles(values);
      const isDoubleSixes = doubles && values[0] === 6;

      // Get available dice values (doubles = 4 of same value)
      const availableDice = getAvailableDiceValues(values);
      const movesRemaining = availableDice.length;
      let consecutiveDoubles = doubles ? state.turn.consecutiveDoubles + 1 : 0;

      return {
        ...state,
        turn: {
          ...state.turn,
          phase: TURN_PHASES.SELECT_PIN,
          movesRemaining,
          hasRolledDoubles: doubles,
          consecutiveDoubles,
          // Double 6s grant extra roll after moves
          grantExtraRoll: isDoubleSixes
        },
        players: {
          ...state.players,
          [currentPlayer]: {
            ...state.players[currentPlayer],
            rollCount: (state.players[currentPlayer].rollCount ?? 0) + 1
          }
        },
        dice: {
          ...state.dice,
          values,              // Original roll [3, 3]
          availableDice,       // Expanded for moves [3, 3, 3, 3]
          isRolling: false,
          usedDice: [],
          rollHistory: [...state.dice.rollHistory, values]
        },
        ui: {
          ...state.ui,
          selectedPin: null,
          validMoves: [],
          message: (doubles
            ? `Doubles! ${movesRemaining} moves of ${values[0]}`
            : `${colorOf(currentPlayer)} rolled ${values[0]} and ${values[1]}`)
            + (helped ? ' (easy start: one die is a 1)' : '')
        }
      };
    }

    case ACTIONS.SELECT_PIN: {
      const { pinId } = action.payload;
      return {
        ...state,
        ui: {
          ...state.ui,
          selectedPin: pinId
        }
      };
    }

    case ACTIONS.DESELECT_PIN: {
      return {
        ...state,
        ui: {
          ...state.ui,
          selectedPin: null,
          validMoves: [],
          highlightedSpaces: []
        }
      };
    }

    case ACTIONS.SET_VALID_MOVES: {
      return withValidMoves(state, action.payload.moves);
    }

    case ACTIONS.EXECUTE_MOVE: {
      const { move } = action.payload;
      const { pinId, toLocation, toPosition, diceUsed, capturedPin } = move;

      // Update the moving pin
      const playerId = parseInt(pinId.split('-')[0].substring(1));
      const updatedPlayers = { ...state.players };

      // Find and update the pin
      const playerPins = updatedPlayers[playerId].pins.map(pin => {
        if (pin.id === pinId) {
          // Determine slotNumber based on location
          let newSlotNumber = null;
          if (toLocation === PIN_LOCATIONS.HOME || toLocation === PIN_LOCATIONS.START) {
            newSlotNumber = toPosition;
          }

          // Calculate distance traveled
          let newDistanceTraveled = pin.distanceTraveled;
          if (move.fromLocation === PIN_LOCATIONS.START && toLocation === PIN_LOCATIONS.TRACK) {
            // Entering the track from start
            newDistanceTraveled = 0;
          } else if (move.fromLocation === PIN_LOCATIONS.TRACK && toLocation === PIN_LOCATIONS.TRACK) {
            // Moving on track (normal or shortcut)
            const trackDistance = (toPosition - move.fromPosition + BOARD_CONFIG.MAIN_TRACK_LENGTH) % BOARD_CONFIG.MAIN_TRACK_LENGTH;
            newDistanceTraveled = pin.distanceTraveled + trackDistance;
          }

          return {
            ...pin,
            location: toLocation,
            slotNumber: newSlotNumber,
            trackPosition: toLocation === PIN_LOCATIONS.TRACK ? toPosition : null,
            distanceTraveled: newDistanceTraveled
          };
        }
        return pin;
      });

      updatedPlayers[playerId] = {
        ...updatedPlayers[playerId],
        pins: playerPins,
        pinsHome: playerPins.filter(p => p.location === PIN_LOCATIONS.HOME).length
      };

      // Handle captured pin
      if (capturedPin) {
        const capturedPlayerId = parseInt(capturedPin.id.split('-')[0].substring(1));
        const capturedPlayerPins = updatedPlayers[capturedPlayerId].pins.map(pin => {
          if (pin.id === capturedPin.id) {
            // Find highest available start slot
            const usedSlots = updatedPlayers[capturedPlayerId].pins
              .filter(p => p.location === PIN_LOCATIONS.START && p.id !== pin.id)
              .map(p => p.slotNumber);
            let newSlot = BOARD_CONFIG.PINS_PER_PLAYER;
            while (usedSlots.includes(newSlot) && newSlot > 0) {
              newSlot--;
            }

            return {
              ...pin,
              location: PIN_LOCATIONS.START,
              slotNumber: newSlot,
              trackPosition: null,
              distanceTraveled: 0
            };
          }
          return pin;
        });

        updatedPlayers[capturedPlayerId] = {
          ...updatedPlayers[capturedPlayerId],
          pins: capturedPlayerPins
        };
      }

      // Update dice usage
      const newUsedDice = [...state.dice.usedDice, ...diceUsed];
      const movesRemaining = state.turn.movesRemaining - 1;

      // Check for winner
      const isWinner = checkWinner(updatedPlayers[playerId]);

      return {
        ...state,
        players: updatedPlayers,
        turn: {
          ...state.turn,
          phase: TURN_PHASES.ANIMATING,
          movesRemaining
        },
        dice: {
          ...state.dice,
          usedDice: newUsedDice
        },
        ui: {
          ...state.ui,
          selectedPin: null,
          validMoves: [],
          highlightedSpaces: [],
          animatingPin: pinId,
          message: capturedPin
            ? `${colorOf(playerId)} knocked out a ${colorOf(capturedPin.playerId)} pin!`
            : toLocation === PIN_LOCATIONS.HOME
              ? `${colorOf(playerId)} moved a pin into Home`
              : `${colorOf(playerId)} is moving…`
        },
        result: isWinner ? {
          isGameOver: true,
          winner: playerId,
          rankings: [...state.result.rankings, playerId]
        } : state.result
      };
    }

    case ACTIONS.END_ANIMATION: {
      const { movesRemaining, grantExtraRoll } = state.turn;

      // Check if game is over
      if (state.result.isGameOver) {
        return {
          ...state,
          turn: {
            ...state.turn,
            phase: TURN_PHASES.GAME_OVER
          },
          ui: {
            ...state.ui,
            animatingPin: null,
            message: `${colorOf(state.result.winner)} wins!`
          }
        };
      }

      // More moves remaining?
      if (movesRemaining > 0) {
        return {
          ...state,
          turn: {
            ...state.turn,
            phase: TURN_PHASES.SELECT_PIN
          },
          ui: {
            ...state.ui,
            animatingPin: null,
            message: `${movesRemaining} move(s) remaining`
          }
        };
      }

      // Double 6s grant extra roll
      if (grantExtraRoll) {
        return {
          ...state,
          turn: {
            ...state.turn,
            phase: TURN_PHASES.ROLL_DICE,
            grantExtraRoll: false
          },
          ui: {
            ...state.ui,
            animatingPin: null,
            message: 'Double 6s! Rolling again…'
          }
        };
      }

      // End turn
      return {
        ...state,
        turn: {
          ...state.turn,
          phase: TURN_PHASES.NEXT_TURN
        },
        ui: {
          ...state.ui,
          animatingPin: null
        }
      };
    }

    case ACTIONS.NEXT_TURN: {
      const nextPlayer = getNextPlayer(
        state.turn.currentPlayer,
        state.players
      );

      return {
        ...state,
        turn: {
          ...state.turn,
          currentPlayer: nextPlayer,
          phase: TURN_PHASES.ROLL_DICE,
          rollsRemaining: 1,
          movesRemaining: 0,
          hasRolledDoubles: false,
          consecutiveDoubles: 0,
          grantExtraRoll: false
        },
        dice: {
          ...state.dice,
          values: [null, null],
          availableDice: [],
          usedDice: []
        },
        ui: {
          ...state.ui,
          selectedPin: null,
          validMoves: [],
          highlightedSpaces: [],
          message: `${colorOf(nextPlayer)}'s turn`
        }
      };
    }

    case ACTIONS.RESOLVE_TURN: {
      // Decide what the current player does next after a roll or a finished move:
      // hand over the turn, offer the valid moves, or flag that nothing can be played
      if (state.turn.phase === TURN_PHASES.NEXT_TURN) {
        return gameReducer(state, { type: ACTIONS.NEXT_TURN });
      }
      if (state.turn.phase !== TURN_PHASES.SELECT_PIN) return state;

      const moves = new MoveValidator(state).getValidMoves();
      if (moves.length === 0) {
        const resolved = withValidMoves(state, []);
        return {
          ...resolved,
          turn: { ...state.turn, phase: TURN_PHASES.NO_MOVES },
          ui: {
            ...resolved.ui,
            message: state.turn.grantExtraRoll
              ? 'No valid moves! But double 6s - roll again!'
              : 'No valid moves! Turn passes to next player.'
          }
        };
      }

      const resolved = withValidMoves(state, moves);
      const movablePinCount = new Set(moves.map(m => m.pinId)).size;
      return {
        ...resolved,
        ui: { ...resolved.ui, message: `Select a pin to move (${movablePinCount} available)` }
      };
    }

    case ACTIONS.PASS_TURN: {
      // The remaining dice cannot be used - double 6s still earn another roll
      if (!state.turn.grantExtraRoll) {
        return gameReducer(state, { type: ACTIONS.NEXT_TURN });
      }
      return {
        ...state,
        turn: { ...state.turn, phase: TURN_PHASES.ROLL_DICE, grantExtraRoll: false },
        ui: { ...state.ui, message: 'Double 6s! Rolling again…' }
      };
    }

    case ACTIONS.SET_MESSAGE: {
      const { message } = action.payload;
      return {
        ...state,
        ui: {
          ...state.ui,
          message
        }
      };
    }

    case ACTIONS.FORFEIT_PLAYER: {
      // A player left for good: drop them from the rotation, the last one standing wins
      const { playerId } = action.payload;
      if (!state.players[playerId]) return state;

      const players = {
        ...state.players,
        [playerId]: { ...state.players[playerId], isActive: false }
      };
      const remaining = Object.values(players).filter(p => p.isActive);

      if (remaining.length <= 1) {
        const winner = remaining[0]?.id ?? null;
        return {
          ...state,
          players,
          turn: { ...state.turn, phase: TURN_PHASES.GAME_OVER },
          ui: {
            ...state.ui,
            selectedPin: null,
            validMoves: [],
            highlightedSpaces: [],
            message: winner ? `${colorOf(winner)} wins!` : 'Game over'
          },
          result: {
            isGameOver: true,
            winner,
            rankings: winner ? [...state.result.rankings, winner] : state.result.rankings
          }
        };
      }

      const next = { ...state, players };
      return state.turn.currentPlayer === playerId
        ? gameReducer(next, { type: ACTIONS.NEXT_TURN })
        : next;
    }

    case ACTIONS.RESET_GAME: {
      // Same seats and rules again unless told otherwise, so a 2-player game stays at seats 1 and 4
      const seats = action.payload?.playerCount || Object.keys(state.players).map(Number);
      return createInitialState(seats, state.config.rules);
    }

    case ACTIONS.SYNC_STATE: {
      // Replace game state from server, preserve local animatingPin if active
      // (no-op on the server, which never dispatches SYNC_STATE against itself)
      const incoming = action.payload.state;
      return {
        ...incoming,
        ui: {
          ...incoming.ui,
          animatingPin: state.ui.animatingPin || incoming.ui.animatingPin
        }
      };
    }

    default:
      return state;
  }
};
