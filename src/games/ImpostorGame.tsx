import React, { useEffect, useMemo, useState } from 'react';
import { SetupScreen } from '../components/SetupScreen';
import { PassDeviceScreen } from '../components/PassDeviceScreen';
import { TimerScreen } from '../components/TimerScreen';
import { RevealScreen } from '../components/RevealScreen';
import { GameShell } from '../components/GameShell';
import { OnlineLobby } from '../components/OnlineLobby';
import { CATEGORIES, cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import {
  Clock,
  Database,
  Eye,
  EyeOff,
  Globe,
  Lightbulb,
  Minus,
  Plus,
  RotateCcw,
  Smartphone,
  User,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { getWords, IMPOSTOR_WIKI_MAP, WordSource } from '../services/wikipediaService';
import {
  getOrCreatePlayerId,
  leaveRoom,
  OnlineRoom,
  subscribeRoom,
  updateRoom,
} from '../services/roomService';

type GameState = 'setup' | 'loading' | 'passing' | 'timer' | 'reveal';
type PlayMode = 'local' | 'online';
type Difficulty = 'easy' | 'medium' | 'hard';

interface ImpostorGameProps {
  onBack: () => void;
  initialRoomCode?: string;
}

const ONLINE_DURATION_SECONDS = 120;

export function ImpostorGame({ onBack, initialRoomCode = '' }: ImpostorGameProps) {
  const [mode, setMode] = useState<PlayMode>(() => (initialRoomCode ? 'online' : 'local'));

  // ─── Estado do modo Local ─────────────────────────────────
  const [gameState, setGameState] = useState<GameState>('setup');
  const [players, setPlayers] = useState<string[]>([]);
  const [impostorIndices, setImpostorIndices] = useState<number[]>([]);
  const [usedWords, setUsedWords] = useState<string[]>([]);
  const [startingPlayer, setStartingPlayer] = useState<string>('');
  const [pastImpostors, setPastImpostors] = useState<string[]>([]);
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [secretWord, setSecretWord] = useState<string>('');
  const [wordSource, setWordSource] = useState<WordSource>('offline');
  const [categoryName, setCategoryName] = useState<string>('');

  // ─── Estado do modo Online ────────────────────────────────
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<OnlineRoom | null>(null);
  const [onlineDifficulty, setOnlineDifficulty] = useState<Difficulty>('medium');
  const [onlineImpostorCount, setOnlineImpostorCount] = useState(1);
  const [isWordVisible, setIsWordVisible] = useState(false);
  const [confirmReveal, setConfirmReveal] = useState(false);
  const [onlineTimeLeft, setOnlineTimeLeft] = useState(ONLINE_DURATION_SECONDS);

  useEffect(() => {
    if (!roomCode) {
      setRoom(null);
      return;
    }

    const url = `${window.location.pathname}?game=impostor&room=${roomCode}`;
    window.history.replaceState({ game: 'impostor', room: roomCode }, '', url);

    const unsubscribe = subscribeRoom(roomCode, playerId, (nextRoom) => {
      setRoom(nextRoom);
      if (!nextRoom) {
        setRoomCode(null);
      }
    });

    return () => unsubscribe();
  }, [roomCode, playerId]);

  useEffect(() => {
    if (mode !== 'online' || room?.status !== 'playing' || !room.impostorRound) {
      return;
    }

    const computeRemaining = () => {
      const elapsed = Math.floor((Date.now() - room.impostorRound!.startedAt) / 1000);
      return Math.max(0, room.impostorRound!.durationSeconds - elapsed);
    };

    setOnlineTimeLeft(computeRemaining());
    const timer = setInterval(() => {
      setOnlineTimeLeft(computeRemaining());
    }, 1000);

    return () => clearInterval(timer);
  }, [mode, room?.status, room?.impostorRound?.startedAt, room?.impostorRound?.durationSeconds]);

  // Limpa estados transitórios ao mudar fase da sala
  useEffect(() => {
    setConfirmReveal(false);
    setIsWordVisible(false);
  }, [room?.status, room?.impostorRound?.startedAt]);

  const onlinePlayers = useMemo(
    () => Object.values(room?.players || {}).sort((a, b) => a.joinedAt - b.joinedAt),
    [room?.players]
  );

  const maxOnlineImpostors = Math.max(1, Math.floor((onlinePlayers.length - 1) / 2));

  useEffect(() => {
    if (onlineImpostorCount > maxOnlineImpostors) {
      setOnlineImpostorCount(maxOnlineImpostors);
    }
  }, [onlineImpostorCount, maxOnlineImpostors]);

  // Atalho Espaço para alternar visualização do cartão secreto no desktop
  useEffect(() => {
    if (mode !== 'online' || room?.status !== 'playing') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setIsWordVisible((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, room?.status]);

  const drawSecretWord = async (difficulty: Difficulty) => {
    const randomCategory = CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];
    const wikiConfig = IMPOSTOR_WIKI_MAP[randomCategory.id];
    let allWords: string[] = randomCategory.words;
    let source: WordSource = 'offline';

    if (wikiConfig) {
      const result = await getWords(wikiConfig, `impostor_${randomCategory.id}`, randomCategory.words);
      allWords = result.words;
      source = result.source;
    }

    let difficultyWords = allWords;
    if (difficulty === 'easy') {
      difficultyWords = allWords.filter((w) => w.length <= 6);
    } else if (difficulty === 'medium') {
      difficultyWords = allWords.filter((w) => w.length >= 7 && w.length <= 12);
    } else if (difficulty === 'hard') {
      difficultyWords = allWords.filter((w) => w.length >= 13);
    }

    if (difficultyWords.length === 0) difficultyWords = allWords;

    const availableWords = difficultyWords.filter((w) => !usedWords.includes(w));
    const wordPool = availableWords.length > 0 ? availableWords : difficultyWords;
    const word = wordPool[Math.floor(Math.random() * wordPool.length)];
    setUsedWords((prev) => [...prev, word]);

    return { category: randomCategory.name, word, source };
  };

  // ─── Modo Local ───────────────────────────────────────────
  const startGame = async (
    playerNames: string[],
    impostorCount: number,
    difficulty: Difficulty = 'medium'
  ) => {
    setGameState('loading');
    try {
      const drawn = await drawSecretWord(difficulty);
      setCategoryName(drawn.category);
      setWordSource(drawn.source);

      const currentPastImpostors = pastImpostors || [];
      let candidates = playerNames.filter((p) => !currentPastImpostors.includes(p));
      let resetHistory = false;

      if (candidates.length < impostorCount) {
        candidates = [...playerNames];
        resetHistory = true;
      }

      const newImpostorIndices: number[] = [];
      const newImpostorNames: string[] = [];
      const availableCandidates = [...candidates];

      for (let i = 0; i < impostorCount; i++) {
        if (availableCandidates.length === 0) break;
        const randomIndex = Math.floor(Math.random() * availableCandidates.length);
        const impostorName = availableCandidates[randomIndex];
        availableCandidates.splice(randomIndex, 1);
        newImpostorNames.push(impostorName);
        const idx = playerNames.indexOf(impostorName);
        if (idx !== -1) newImpostorIndices.push(idx);
      }

      if (resetHistory) {
        setPastImpostors(newImpostorNames);
      } else {
        setPastImpostors((prev) => [...(prev || []), ...newImpostorNames]);
      }

      const starter = playerNames[Math.floor(Math.random() * playerNames.length)];

      setPlayers(playerNames);
      setSecretWord(drawn.word);
      setImpostorIndices(newImpostorIndices);
      setStartingPlayer(starter);
      setCurrentPlayerIndex(0);
      setGameState('passing');
    } catch (error) {
      console.error('Erro ao iniciar jogo:', error);
      setGameState('setup');
      alert('Ocorreu um erro ao iniciar o jogo. Tente novamente.');
    }
  };

  const handleNextPlayer = () => {
    if (currentPlayerIndex < players.length - 1) {
      setCurrentPlayerIndex((prev) => prev + 1);
    } else {
      setGameState('timer');
    }
  };

  const handlePlayAgain = () => {
    setGameState('setup');
    setSecretWord('');
    setImpostorIndices([]);
    setCurrentPlayerIndex(0);
  };

  // ─── Modo Online ──────────────────────────────────────────
  const startOnlineRound = async () => {
    if (!room || room.hostId !== playerId) return;
    if (onlinePlayers.length < 3) return;

    await updateRoom(room.code, { status: 'loading' });
    try {
      const drawn = await drawSecretWord(onlineDifficulty);

      const pool = [...onlinePlayers].sort(() => Math.random() - 0.5);
      const count = Math.min(onlineImpostorCount, Math.max(1, pool.length - 1));
      const impostorIds = pool.slice(0, count).map((p) => p.id);
      const starter = onlinePlayers[Math.floor(Math.random() * onlinePlayers.length)];

      await updateRoom(room.code, {
        status: 'playing',
        impostorRound: {
          categoryName: drawn.category,
          wordSource: drawn.source,
          secretWord: drawn.word,
          impostorIds,
          startingPlayerId: starter.id,
          startedAt: Date.now(),
          durationSeconds: ONLINE_DURATION_SECONDS,
        },
      });
    } catch (error) {
      console.error('Erro ao iniciar rodada online:', error);
      await updateRoom(room.code, { status: 'lobby' });
    }
  };

  const handleLeaveOnlineRoom = async () => {
    if (roomCode) {
      await leaveRoom(roomCode, playerId);
      setRoomCode(null);
      setRoom(null);
      window.history.replaceState(
        { game: 'impostor' },
        '',
        `${window.location.pathname}?game=impostor`
      );
    }
  };

  const handleShellBack = async () => {
    if (mode === 'online' && roomCode) {
      await handleLeaveOnlineRoom();
      return;
    }
    onBack();
  };

  const SourceBadge = ({ source = wordSource }: { source?: WordSource }) => {
    const config = {
      wikipedia: {
        icon: Globe,
        label: 'Wikipedia',
        color: 'text-blue-400 bg-blue-400/10 border-blue-400/20',
      },
      cache: {
        icon: Database,
        label: 'Cache',
        color: 'text-violet-400 bg-violet-400/10 border-violet-400/20',
      },
      offline: {
        icon: WifiOff,
        label: 'Offline',
        color: 'text-slate-400 bg-slate-400/10 border-slate-400/20',
      },
    }[source];

    const Icon = config.icon;
    return (
      <div
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-bold uppercase tracking-wider ${config.color}`}
      >
        <Icon size={10} />
        {config.label}
      </div>
    );
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const showModeSwitcher =
    (mode === 'local' && gameState === 'setup') || (mode === 'online' && !roomCode);

  const canGoBackFromHeader =
    (mode === 'local' && gameState === 'setup') || mode === 'online';

  const shellSize =
    mode === 'online'
      ? 'wide'
      : gameState === 'setup'
        ? 'wide'
        : 'medium';

  const allowFullscreen =
    (mode === 'local' && (gameState === 'timer' || gameState === 'reveal')) ||
    (mode === 'online' && (room?.status === 'playing' || room?.status === 'reveal'));

  const hostSettingsSlot = (
    <div className="glass-panel rounded-2xl p-4 space-y-4">
      {onlinePlayers.length >= 4 && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Impostores
          </span>
          <div className="flex items-center gap-3 bg-slate-950/70 px-2 py-1 rounded-xl border border-white/10">
            <button
              type="button"
              onClick={() => setOnlineImpostorCount((c) => Math.max(1, c - 1))}
              disabled={onlineImpostorCount <= 1}
              className="p-1.5 text-slate-400 hover:text-white disabled:opacity-30"
            >
              <Minus size={16} />
            </button>
            <span className="font-mono font-bold text-base text-white w-6 text-center">
              {onlineImpostorCount}
            </span>
            <button
              type="button"
              onClick={() => setOnlineImpostorCount((c) => Math.min(maxOnlineImpostors, c + 1))}
              disabled={onlineImpostorCount >= maxOnlineImpostors}
              className="p-1.5 text-slate-400 hover:text-white disabled:opacity-30"
            >
              <Plus size={16} />
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        <span className="block text-xs font-bold uppercase tracking-wider text-slate-300">
          Dificuldade das Palavras
        </span>
        <div className="flex bg-slate-950/70 rounded-xl p-1 border border-white/10">
          {[
            { label: 'Fácil', value: 'easy' as const },
            { label: 'Médio', value: 'medium' as const },
            { label: 'Difícil', value: 'hard' as const },
          ].map((level) => (
            <button
              key={level.value}
              type="button"
              onClick={() => setOnlineDifficulty(level.value)}
              className={cn(
                'flex-1 py-2 rounded-lg text-xs font-bold transition-all',
                onlineDifficulty === level.value
                  ? 'bg-indigo-500 text-white shadow-lg'
                  : 'text-slate-400 hover:text-slate-200'
              )}
            >
              {level.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const isImpostorOnline = Boolean(
    room?.impostorRound?.impostorIds?.includes(playerId)
  );

  return (
    <GameShell
      size={shellSize}
      onBack={canGoBackFromHeader ? handleShellBack : undefined}
      rightSlot={
        mode === 'local' && gameState === 'passing' ? <SourceBadge /> : undefined
      }
      allowFullscreen={allowFullscreen}
      bgClassName="bg-slate-900/90 text-slate-50"
    >
      {/* Seletor de Modo Local vs Online */}
      {showModeSwitcher && (
        <div className="px-4 pt-3 pb-1 flex justify-center shrink-0">
          <div className="inline-flex bg-slate-950/70 p-1 rounded-2xl border border-white/10">
            <button
              type="button"
              onClick={() => setMode('local')}
              className={cn(
                'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all',
                mode === 'local'
                  ? 'bg-indigo-600 text-white shadow-lg'
                  : 'text-slate-400 hover:text-white'
              )}
            >
              <Smartphone size={14} />
              Local (1 celular)
            </button>
            <button
              type="button"
              onClick={() => setMode('online')}
              className={cn(
                'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all',
                mode === 'online'
                  ? 'bg-indigo-600 text-white shadow-lg'
                  : 'text-slate-400 hover:text-white'
              )}
            >
              <Wifi size={14} />
              Online (Código de sala)
            </button>
          </div>
        </div>
      )}

      {/* ════════════════════ MODO ONLINE ════════════════════ */}
      {mode === 'online' && (
        <AnimatePresence mode="wait">
          {(!room || room.status === 'lobby') && (
            <motion.div
              key="online-lobby"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="flex-1 flex flex-col min-h-0"
            >
              <OnlineLobby
                gameType="impostor"
                gameTitle="Quem é o Impostor? Online"
                accentColor="indigo"
                initialRoomCode={initialRoomCode}
                room={room}
                playerId={playerId}
                minPlayers={3}
                hostSettingsSlot={hostSettingsSlot}
                onRoomJoined={(code) => setRoomCode(code)}
                onLeaveRoom={handleLeaveOnlineRoom}
                onStartGame={startOnlineRound}
              />
            </motion.div>
          )}

          {room?.status === 'loading' && (
            <motion.div
              key="online-loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex flex-col items-center justify-center gap-6 p-8 text-center"
            >
              <div className="relative">
                <div className="w-20 h-20 rounded-full border-4 border-indigo-500/20 border-t-indigo-500 animate-spin" />
                <Globe className="absolute inset-0 m-auto text-indigo-400" size={28} />
              </div>
              <div>
                <h3 className="font-display text-xl font-black text-white mb-1">
                  Sorteando palavra secreta
                </h3>
                <p className="text-slate-400 text-sm">Preparando a sala {room.code}...</p>
              </div>
            </motion.div>
          )}

          {room?.status === 'playing' && room.impostorRound && (
            <motion.div
              key="online-playing"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex flex-col justify-between p-4 sm:p-6 w-full max-w-2xl mx-auto min-h-0 space-y-5"
            >
              {/* Barra superior */}
              <div className="glass-panel rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div>
                  <div className="text-[11px] text-slate-400 uppercase tracking-wider font-bold">
                    Sala {room.code} • Começa as dicas
                  </div>
                  <div className="text-indigo-300 font-bold text-sm">
                    {room.players[room.impostorRound.startingPlayerId]?.name || '—'}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <SourceBadge source={room.impostorRound.wordSource} />
                  <div
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono font-bold text-sm border',
                      onlineTimeLeft <= 10
                        ? 'bg-red-500/15 border-red-500/30 text-red-400'
                        : 'bg-slate-950/70 border-white/10 text-white'
                    )}
                  >
                    <Clock size={14} />
                    {formatTime(onlineTimeLeft)}
                  </div>
                </div>
              </div>

              {/* Cartão secreto individual */}
              <div className="flex-1 flex flex-col items-center justify-center">
                <button
                  type="button"
                  onClick={() => setIsWordVisible((prev) => !prev)}
                  className={cn(
                    'w-full max-w-sm rounded-3xl border-2 p-7 text-center transition-all duration-200 shadow-2xl flex flex-col items-center justify-center gap-5 min-h-[300px]',
                    !isWordVisible
                      ? 'bg-slate-800/80 border-white/15 hover:border-indigo-400/50'
                      : isImpostorOnline
                        ? 'bg-gradient-to-br from-red-950/90 to-slate-900 border-red-500/70'
                        : 'bg-gradient-to-br from-indigo-950/90 to-slate-900 border-indigo-500/70'
                  )}
                >
                  {!isWordVisible ? (
                    <>
                      <div className="w-20 h-20 rounded-full bg-slate-900/90 border border-white/10 flex items-center justify-center shadow-inner">
                        <Eye size={34} className="text-indigo-300" />
                      </div>
                      <div className="space-y-1.5">
                        <h3 className="font-display text-2xl font-bold text-white">
                          Toque para ver sua função
                        </h3>
                        <p className="text-xs text-slate-400 max-w-[230px] mx-auto">
                          Toque novamente para ocultar se alguém estiver olhando sua tela.
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      <div
                        className={cn(
                          'w-16 h-16 rounded-full flex items-center justify-center',
                          isImpostorOnline ? 'bg-red-500/20' : 'bg-indigo-500/20'
                        )}
                      >
                        {isImpostorOnline ? (
                          <EyeOff size={30} className="text-red-400" />
                        ) : (
                          <Eye size={30} className="text-indigo-300" />
                        )}
                      </div>

                      {isImpostorOnline ? (
                        <div className="space-y-2">
                          <span className="inline-block px-3 py-1 rounded-full bg-red-500/20 text-red-300 text-xs font-black uppercase tracking-widest animate-pulse">
                            VOCÊ É O IMPOSTOR
                          </span>
                          <div className="font-display text-4xl font-black text-red-400">???</div>
                          <div className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
                            <Lightbulb size={16} className="text-amber-400 shrink-0" />
                            <p className="text-xs text-amber-200 font-medium">
                              Dica: a palavra secreta é da categoria{' '}
                              <span className="font-black text-amber-300">
                                {room.impostorRound.categoryName}
                              </span>
                            </p>
                          </div>
                          <p className="text-xs text-red-200/80">
                            Ouça as dicas, finja que sabe e descubra a palavra!
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2 w-full">
                          <span className="text-xs uppercase tracking-widest text-indigo-300 font-bold">
                            Sua Palavra Secreta
                          </span>
                          <div className="py-4 px-3 rounded-2xl bg-black/30 border border-white/10">
                            <p className="font-display text-3xl sm:text-4xl font-black text-white break-words">
                              {room.impostorRound.secretWord}
                            </p>
                          </div>
                          <p className="text-xs text-slate-400">
                            Dê dicas sutis sem entregar a palavra ao impostor.
                          </p>
                        </div>
                      )}

                      <span className="text-[11px] text-slate-500">Toque para ocultar</span>
                    </>
                  )}
                </button>
              </div>

              {/* Ações do Host */}
              <div className="max-w-md mx-auto w-full shrink-0">
                {room.hostId === playerId ? (
                  confirmReveal ? (
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setConfirmReveal(false)}
                        className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold py-3.5 rounded-2xl transition-colors"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => updateRoom(room.code, { status: 'reveal' })}
                        className="flex-1 bg-red-600 hover:bg-red-500 text-white font-black py-3.5 rounded-2xl transition-all shadow-lg active:scale-95"
                      >
                        Confirmar Revelação
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmReveal(true)}
                      className="w-full bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white font-display font-black py-4 rounded-2xl transition-all shadow-lg shadow-red-900/25 active:scale-95"
                    >
                      REVELAR IMPOSTOR
                    </button>
                  )
                ) : (
                  <div className="glass-panel w-full py-3.5 px-4 rounded-2xl text-center text-xs text-slate-400">
                    Debata com o grupo. Aguardando o host revelar o resultado!
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {room?.status === 'reveal' && room.impostorRound && (
            <motion.div
              key="online-reveal"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex-1 flex flex-col justify-center p-6 w-full max-w-lg mx-auto text-center space-y-6"
            >
              <div className="space-y-3">
                <span className="text-xs font-bold uppercase tracking-widest text-slate-400">
                  {room.impostorRound.impostorIds.length > 1
                    ? 'Os Impostores eram'
                    : 'O Impostor era'}
                </span>
                <div className="w-24 h-24 mx-auto bg-gradient-to-br from-red-500 to-orange-600 rounded-full flex items-center justify-center shadow-2xl shadow-red-900/40">
                  <User size={48} className="text-white" />
                </div>
                <div className="space-y-1">
                  {room.impostorRound.impostorIds.map((id) => (
                    <h2 key={id} className="font-display text-4xl font-black text-white">
                      {room.players[id]?.name || 'Jogador'}
                    </h2>
                  ))}
                </div>
              </div>

              <div className="glass-panel p-5 rounded-3xl">
                <p className="text-xs text-slate-400 uppercase tracking-wider font-bold mb-1">
                  A Palavra Secreta
                </p>
                <p className="font-display text-3xl font-black text-indigo-400 break-words">
                  {room.impostorRound.secretWord}
                </p>
              </div>

              <div className="space-y-2.5">
                {room.hostId === playerId ? (
                  <>
                    <button
                      type="button"
                      onClick={startOnlineRound}
                      className="w-full bg-white text-slate-950 hover:bg-slate-200 font-display font-black py-4 rounded-2xl shadow-xl active:scale-95 transition-all flex items-center justify-center gap-2"
                    >
                      <RotateCcw size={18} />
                      NOVA RODADA
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateRoom(room.code, { status: 'lobby', impostorRound: null })
                      }
                      className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold py-3 rounded-2xl text-sm transition-colors"
                    >
                      Voltar para a Sala
                    </button>
                  </>
                ) : (
                  <div className="glass-panel w-full py-3.5 px-4 rounded-2xl text-center text-sm text-slate-300">
                    Aguardando o host iniciar uma nova rodada...
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {/* ════════════════════ MODO LOCAL (original) ════════════════════ */}
      {mode === 'local' && (
        <AnimatePresence mode="wait">
          {gameState === 'setup' && (
            <motion.div
              key="setup"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="h-full"
            >
              <SetupScreen onStartGame={startGame} />
            </motion.div>
          )}

          {gameState === 'loading' && (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-full flex flex-col items-center justify-center gap-6 p-8 text-center"
            >
              <div className="relative">
                <div className="w-20 h-20 rounded-full border-4 border-indigo-500/20 border-t-indigo-500 animate-spin" />
                <Globe className="absolute inset-0 m-auto text-indigo-400" size={28} />
              </div>
              <div>
                <h3 className="font-display text-xl font-black text-white mb-1">
                  Buscando palavras
                </h3>
                <p className="text-slate-500 text-sm">Consultando a Wikipedia em português...</p>
              </div>
              <p className="text-xs text-slate-600 bg-slate-800/50 px-4 py-2 rounded-xl border border-slate-700">
                Se não houver internet, usaremos a lista offline 📦
              </p>
            </motion.div>
          )}

          {gameState === 'passing' && (
            <motion.div
              key={`passing-${currentPlayerIndex}`}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="h-full"
            >
              <PassDeviceScreen
                currentPlayer={players[currentPlayerIndex]}
                isImpostor={impostorIndices.includes(currentPlayerIndex)}
                secretWord={secretWord}
                hint={categoryName}
                onNext={handleNextPlayer}
                playerIndex={currentPlayerIndex}
                totalPlayers={players.length}
              />
            </motion.div>
          )}

          {gameState === 'timer' && (
            <motion.div
              key="timer"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              className="h-full"
            >
              <TimerScreen
                onFinish={() => setGameState('reveal')}
                startingPlayer={startingPlayer}
              />
            </motion.div>
          )}

          {gameState === 'reveal' && (
            <motion.div
              key="reveal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-full"
            >
              <RevealScreen
                impostorNames={impostorIndices.map((i) => players[i])}
                secretWord={secretWord}
                onPlayAgain={handlePlayAgain}
              />
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </GameShell>
  );
}
