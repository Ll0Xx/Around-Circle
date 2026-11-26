# Around Circle — client

React + Three.js client, bootstrapped with Create React App. Setup, scripts and configuration
are in the [root README](../../README.md).

- `src/context/` — game state (`GameContext`), server connection (`MultiplayerContext`) and the
  local/online game controller (`GameControllerContext`)
- `src/components/GameBoard/` — 3D board, split into hooks for the scene, pins, move markers
  and click handling
- `src/components/UI/` — lobby, waiting room, dice and player panels
- `src/utils/positionCalculator.js` — maps board positions to 3D coordinates
