import React, { useState } from 'react';
import { HomeScreen } from './components/HomeScreen';
import { ImpostorGame } from './games/ImpostorGame';
import { WhoIsMostLikelyGame } from './games/WhoIsMostLikelyGame';
import { CharadesGame } from './games/CharadesGame';
import { TermoGame } from './games/TermoGame';
import { WhoAmIGame } from './games/WhoAmIGame';
import { sanitizeRoomCode } from './services/roomService';

import { AnimatePresence, motion } from 'motion/react';

const VALID_GAMES = ['impostor', 'most-likely', 'charades', 'termo', 'who-am-i'] as const;
type GameId = (typeof VALID_GAMES)[number];

function getGameFromUrl(): GameId | null {
  const params = new URLSearchParams(window.location.search);
  const gameParam = params.get('game');
  if (gameParam && (VALID_GAMES as readonly string[]).includes(gameParam)) {
    return gameParam as GameId;
  }
  return null;
}

function getRoomFromUrl(): string {
  const params = new URLSearchParams(window.location.search);
  return sanitizeRoomCode(params.get('room') || '');
}

function App() {
  const [currentGame, setCurrentGame] = useState<GameId | null>(() => getGameFromUrl());
  const [initialRoomCode, setInitialRoomCode] = useState<string>(() => getRoomFromUrl());

  const selectGame = React.useCallback((gameId: string | null) => {
    const nextGame =
      gameId && (VALID_GAMES as readonly string[]).includes(gameId)
        ? (gameId as GameId)
        : null;

    setCurrentGame(nextGame);
    if (!nextGame) {
      setInitialRoomCode('');
    }

    const url = nextGame
      ? `${window.location.pathname}?game=${nextGame}`
      : window.location.pathname;
    window.history.pushState({ game: nextGame }, '', url);
  }, []);

  React.useEffect(() => {
    const handlePopState = () => {
      setCurrentGame(getGameFromUrl());
      setInitialRoomCode(getRoomFromUrl());
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-50 overflow-x-hidden selection:bg-indigo-500/30">
      <AnimatePresence mode="wait">
        {!currentGame ? (
          <motion.div
            key="home"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="h-dvh"
          >
            <HomeScreen onSelectGame={selectGame} />
          </motion.div>
        ) : currentGame === 'impostor' ? (
          <motion.div
            key="impostor"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="h-dvh"
          >
            <ImpostorGame
              onBack={() => selectGame(null)}
              initialRoomCode={initialRoomCode}
            />
          </motion.div>
        ) : currentGame === 'most-likely' ? (
          <motion.div
            key="most-likely"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="h-dvh"
          >
            <WhoIsMostLikelyGame onBack={() => selectGame(null)} />
          </motion.div>
        ) : currentGame === 'charades' ? (
          <motion.div
            key="charades"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="h-dvh"
          >
            <CharadesGame onBack={() => selectGame(null)} />
          </motion.div>
        ) : currentGame === 'termo' ? (
          <motion.div
            key="termo"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="h-dvh"
          >
            <TermoGame onBack={() => selectGame(null)} />
          </motion.div>
        ) : currentGame === 'who-am-i' ? (
          <motion.div
            key="who-am-i"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="h-dvh"
          >
            <WhoAmIGame
              onBack={() => selectGame(null)}
              initialRoomCode={initialRoomCode}
            />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export default App;
