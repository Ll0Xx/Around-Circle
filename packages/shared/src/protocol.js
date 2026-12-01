// WebSocket event names and room lifecycle states shared by server and client

export const ROOM_STATES = {
  LOBBY: 'LOBBY',
  PLAYING: 'PLAYING',
  FINISHED: 'FINISHED'
};

// Client -> Server
export const C2S = {
  ROOM_CREATE: 'room:create',
  ROOM_JOIN: 'room:join',
  ROOM_LEAVE: 'room:leave',
  ROOM_SET_RULES: 'room:setRules',
  GAME_START: 'game:start',
  GAME_ROLL_DICE: 'game:rollDice',
  GAME_SELECT_PIN: 'game:selectPin',
  GAME_EXECUTE_MOVE: 'game:executeMove',
};

// Server -> Client
export const S2C = {
  ROOM_JOINED: 'room:joined',
  ROOM_UPDATED: 'room:updated',
  ROOM_ERROR: 'room:error',
  ROOM_RECONNECT_FAILED: 'room:reconnectFailed',
  GAME_STARTED: 'game:started',
  GAME_STATE: 'game:state',
  GAME_DICE_ROLLED: 'game:diceRolled',
  GAME_VALID_MOVES: 'game:validMoves',
  GAME_MOVE_EXECUTED: 'game:moveExecuted',
  GAME_TURN_CHANGED: 'game:turnChanged',
  GAME_NO_MOVES: 'game:noMoves',
  GAME_OVER: 'game:gameOver',
  GAME_PLAYER_DISCONNECTED: 'game:playerDisconnected',
};
