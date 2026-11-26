import React, { useState, useEffect } from 'react';
import { GameProvider, useGameState } from './context/GameContext';
import { MultiplayerProvider, useMultiplayer } from './context/MultiplayerContext';
import { GameControllerProvider } from './context/GameControllerContext';
import GameBoard from './components/GameBoard/GameBoard';
import GameUI from './components/UI/GameUI';
import LobbyScreen from './components/UI/LobbyScreen';
import WaitingRoom from './components/UI/WaitingRoom';
import { ROOM_STATES } from 'around-circle-shared';

// Inner component that handles screen routing
function AppInner() {
  const [screen, setScreen] = useState('lobby'); // lobby | waiting | game
  const [isDemo, setIsDemo] = useState(false);
  const multiplayer = useMultiplayer();
  const { actions } = useGameState();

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

  if (screen === 'lobby') {
    return <LobbyScreen onStartDemo={handleStartDemo} />;
  }

  if (screen === 'waiting') {
    return <WaitingRoom />;
  }

  // Game screen
  return (
    <GameControllerProvider mode={isDemo ? 'local' : 'online'}>
      <div style={{ position: 'relative', width: '100%', height: '100vh' }}>
        <GameBoard />
        <GameUI onLeaveGame={handleLeaveGame} />
      </div>
    </GameControllerProvider>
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
