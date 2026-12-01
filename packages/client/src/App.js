import React, { useState, useEffect } from 'react';
import { GameProvider, useGameState } from './context/GameContext';
import { MultiplayerProvider, useMultiplayer } from './context/MultiplayerContext';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { GameControllerProvider } from './context/GameControllerContext';
import GameBoard from './components/GameBoard/GameBoard';
import GameUI from './components/UI/GameUI';
import LobbyScreen from './components/UI/LobbyScreen';
import WaitingRoom from './components/UI/WaitingRoom';
import SettingsScreen from './components/UI/SettingsScreen';
import { ROOM_STATES } from 'around-circle-shared';

// In games against bots you play Blue, who moves first
const HUMAN_SEAT = 1;

// Same seating as online rooms: two players sit diagonally
const seatsFor = (playerCount) => (playerCount === 2
  ? [1, 4]
  : Array.from({ length: playerCount }, (_, i) => i + 1));

// Inner component that handles screen routing
function AppInner() {
  const [screen, setScreen] = useState('lobby'); // lobby | settings | waiting | game
  const [isDemo, setIsDemo] = useState(false);
  const [bots, setBots] = useState([]); // seats played by the computer in local games
  const multiplayer = useMultiplayer();
  const { actions } = useGameState();
  const { settings } = useSettings();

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
    const inRoom = screen === 'waiting' || (screen === 'game' && !isDemo);
    if (!multiplayer.roomCode && inRoom) {
      setScreen('lobby');
    }
  }, [multiplayer.roomCode, isDemo, screen]);

  // botCount: 1-3 bots against you, or 0 for four people sharing one screen
  const handleStartLocal = (botCount) => {
    const seats = botCount > 0 ? seatsFor(botCount + 1) : seatsFor(4);
    setIsDemo(true);
    setBots(botCount > 0 ? seats.filter(id => id !== HUMAN_SEAT) : []);
    actions.initGame(seats, { startHelp: settings.startHelp });
    setScreen('game');
  };

  const handleLeaveGame = () => {
    if (!isDemo) {
      multiplayer.leaveRoom();
    }
    setScreen('lobby');
  };

  if (screen === 'lobby') {
    return <LobbyScreen onStartLocal={handleStartLocal} onOpenSettings={() => setScreen('settings')} />;
  }

  if (screen === 'settings') {
    return <SettingsScreen onBack={() => setScreen('lobby')} />;
  }

  if (screen === 'waiting') {
    return <WaitingRoom />;
  }

  // Game screen
  return (
    <GameControllerProvider mode={isDemo ? 'local' : 'online'} bots={bots}>
      {/* 100% rather than 100vh: on phones 100vh also counts the space behind the browser's bars */}
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        <GameBoard />
        <GameUI onLeaveGame={handleLeaveGame} />
      </div>
    </GameControllerProvider>
  );
}

function App() {
  return (
    <SettingsProvider>
      <MultiplayerProvider>
        <GameProvider initialPlayerCount={4}>
          <AppInner />
        </GameProvider>
      </MultiplayerProvider>
    </SettingsProvider>
  );
}

export default App;
