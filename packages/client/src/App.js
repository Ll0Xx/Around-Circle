import React, { useState, useEffect } from 'react';
import { GameProvider, useGameState } from './context/GameContext';
import { MultiplayerProvider, useMultiplayer } from './context/MultiplayerContext';
import GameBoard from './components/GameBoard/GameBoard';
import GameUI from './components/UI/GameUI';
import LobbyScreen from './components/UI/LobbyScreen';
import WaitingRoom from './components/UI/WaitingRoom';
import { ROOM_STATES } from 'around-circle-shared';

// Inner component that handles screen routing and multiplayer state syncing
function AppInner() {
  const [screen, setScreen] = useState('lobby'); // lobby | waiting | game
  const [isDemo, setIsDemo] = useState(false);
  const multiplayer = useMultiplayer();
  const { actions } = useGameState();

  // Sync multiplayer state into local game state
  useEffect(() => {
    if (!multiplayer.serverGameState) return;
    actions.syncState(multiplayer.serverGameState);
  }, [multiplayer.serverGameState]);

  // When valid moves arrive from server, set them locally
  useEffect(() => {
    if (multiplayer.validMoves && multiplayer.validMoves.length > 0) {
      actions.setValidMoves(multiplayer.validMoves);
    }
  }, [multiplayer.validMoves]);

  // Transition to waiting room when room is joined
  useEffect(() => {
    if (multiplayer.roomCode && multiplayer.roomState === ROOM_STATES.LOBBY) {
      setScreen('waiting');
    }
  }, [multiplayer.roomCode, multiplayer.roomState]);

  // Transition to game when game starts
  useEffect(() => {
    if (multiplayer.roomState === ROOM_STATES.PLAYING) {
      setIsDemo(false);
      setScreen('game');
    }
  }, [multiplayer.roomState]);

  // Back to the lobby when the room is gone (left, or the seat could not be reclaimed)
  useEffect(() => {
    if (!multiplayer.roomCode && !isDemo && screen !== 'lobby') {
      setScreen('lobby');
    }
  }, [multiplayer.roomCode, isDemo, screen]);

  const handleStartDemo = () => {
    setIsDemo(true);
    actions.initGame(4);
    setScreen('game');
  };

  const handleLeaveGame = () => {
    if (!isDemo) {
      multiplayer.leaveRoom();
    }
    setScreen('lobby');
  };

  // Multiplayer actions to pass down to game components
  const mpActions = isDemo ? null : {
    localPlayerId: multiplayer.localPlayerId,
    rollDice: multiplayer.rollDice,
    selectPin: multiplayer.selectPin,
    executeMove: multiplayer.executeMove,
  };

  if (screen === 'lobby') {
    return <LobbyScreen onStartDemo={handleStartDemo} />;
  }

  if (screen === 'waiting') {
    return <WaitingRoom />;
  }

  // Game screen
  return (
    <div style={{ position: 'relative', width: '100%', height: '100vh' }}>
      <GameBoard multiplayer={mpActions} />
      <GameUI multiplayer={mpActions} onLeaveGame={handleLeaveGame} />
    </div>
  );
}

function App() {
  return (
    <MultiplayerProvider>
      <GameProvider initialPlayerCount={4}>
        <AppInner />
      </GameProvider>
    </MultiplayerProvider>
  );
}

export default App;
