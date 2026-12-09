import React, { useEffect, useMemo, useState } from 'react';
import { SetupScreen } from '../components/SetupScreen';
import { TimerScreen } from '../components/TimerScreen';
import { GameShell } from '../components/GameShell';
import { OnlineLobby } from '../components/OnlineLobby';
import { WHO_AM_I_CATEGORIES } from '../data/whoAmICharacters';
import { getWords, WHO_AM_I_WIKI_MAP, WordSource } from '../services/wikipediaService';
import {
  getOrCreatePlayerId,
  leaveRoom,
  OnlineRoom,
  subscribeRoom,
  updateRoom,
} from '../services/roomService';
import { motion, AnimatePresence } from 'motion/react';
import {
  User,
  Eye,
  EyeOff,
  Globe,
  Database,
  WifiOff,
  Wifi,
  Smartphone,
  Clock,
  HelpCircle,
  RotateCcw,
} from 'lucide-react';
import { cn } from '../lib/utils';

type GameState = 'setup' | 'loading' | 'passing' | 'timer' | 'reveal';
type PlayMode = 'local' | 'online';

interface PlayerCharacter {
  name: string;
  character: string;
}

interface WhoAmIGameProps {
  onBack: () => void;
  initialRoomCode?: string;
}

const ONLINE_DURATION_SECONDS = 120;

export function WhoAmIGame({ onBack, initialRoomCode = '' }: WhoAmIGameProps) {
  const [mode, setMode] = useState<PlayMode>(() => (initialRoomCode ? 'online' : 'local'));

  // ─── Estado do modo Local ─────────────────────────────────
  const [gameState, setGameState] = useState<GameState>('setup');
  const [players, setPlayers] = useState<PlayerCharacter[]>([]);
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [showContent, setShowContent] = useState(false);
  const [category, setCategory] = useState('');
  const [categoryEmoji, setCategoryEmoji] = useState('');
  const [wordSource, setWordSource] = useState<WordSource>('offline');

  // ─── Estado do modo Online ────────────────────────────────
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<OnlineRoom | null>(null);
  const [confirmReveal, setConfirmReveal] = useState(false);
  const [onlineTimeLeft, setOnlineTimeLeft] = useState(ONLINE_DURATION_SECONDS);

  // Sincroniza com Firebase quando entra em uma sala
  useEffect(() => {
    if (!roomCode) {
      setRoom(null);
      return;
    }

    const url = `${window.location.pathname}?game=who-am-i&room=${roomCode}`;
    window.history.replaceState({ game: 'who-am-i', room: roomCode }, '', url);

    const unsubscribe = subscribeRoom(roomCode, playerId, (nextRoom) => {
      setRoom(nextRoom);
      if (!nextRoom) {
        setRoomCode(null);
      }
    });

    return () => unsubscribe();
  }, [roomCode, playerId]);

  // Cronômetro sincronizado da rodada online
  useEffect(() => {
    if (mode !== 'online' || room?.status !== 'playing' || !room.round) {
      return;
    }

    const computeRemaining = () => {
      const elapsed = Math.floor((Date.now() - room.round!.startedAt) / 1000);
      return Math.max(0, room.round!.durationSeconds - elapsed);
    };

    setOnlineTimeLeft(computeRemaining());
    const timer = setInterval(() => {
      setOnlineTimeLeft(computeRemaining());
    }, 1000);

    return () => clearInterval(timer);
  }, [mode, room?.status, room?.round?.startedAt, room?.round?.durationSeconds]);

  // Reseta confirmação de revelação ao mudar status
  useEffect(() => {
    setConfirmReveal(false);
  }, [room?.status]);

  const drawCategoryAndCharacters = async () => {
    const localCategory =
      WHO_AM_I_CATEGORIES[Math.floor(Math.random() * WHO_AM_I_CATEGORIES.length)];
    const wikiConfig = WHO_AM_I_WIKI_MAP[localCategory.id];
    let characters: string[] = localCategory.characters;
    let source: WordSource = 'offline';

    if (wikiConfig) {
      const result = await getWords(
        wikiConfig,
        `whoami_${localCategory.id}`,
        localCategory.characters
      );
      characters = result.words;
      source = result.source;
    }

    const shuffled = [...characters].sort(() => Math.random() - 0.5);
    return {
      categoryName: localCategory.name,
      emoji: localCategory.emoji,
      source,
      shuffled,
    };
  };

  // ─── Ações do modo Local ──────────────────────────────────
  const startGame = async (
    playerNames: string[],
    _impostorCount: number,
    _difficulty: 'easy' | 'medium' | 'hard' = 'medium'
  ) => {
    setGameState('loading');
    try {
      const drawn = await drawCategoryAndCharacters();
      setCategory(drawn.categoryName);
      setCategoryEmoji(drawn.emoji);
      setWordSource(drawn.source);

      const assigned = playerNames.map((name, i) => ({
        name,
        character: drawn.shuffled[i % drawn.shuffled.length],
      }));

      setPlayers(assigned);
      setCurrentPlayerIndex(0);
      setShowContent(false);
      setGameState('passing');
    } catch (error) {
      console.error('Erro ao iniciar jogo:', error);
      setGameState('setup');
      alert('Ocorreu um erro ao iniciar o jogo. Tente novamente.');
    }
  };

  const handleNextPlayer = () => {
    setShowContent(false);
    if (currentPlayerIndex < players.length - 1) {
      setCurrentPlayerIndex((prev) => prev + 1);
    } else {
      setGameState('timer');
    }
  };

  // ─── Ações do modo Online ─────────────────────────────────
  const startOnlineRound = async () => {
    if (!room || room.hostId !== playerId) return;
    const roomPlayers = Object.values(room.players || {}).sort(
      (a, b) => a.joinedAt - b.joinedAt
    );
    if (roomPlayers.length < 2) return;

    await updateRoom(room.code, { status: 'loading' });
    try {
      const drawn = await drawCategoryAndCharacters();
      const assignments: Record<string, string> = {};
      roomPlayers.forEach((p, idx) => {
        assignments[p.id] = drawn.shuffled[idx % drawn.shuffled.length];
      });

      const starter = roomPlayers[Math.floor(Math.random() * roomPlayers.length)];

      await updateRoom(room.code, {
        status: 'playing',
        round: {
          category: drawn.categoryName,
          categoryEmoji: drawn.emoji,
          wordSource: drawn.source,
          startingPlayerId: starter.id,
          startedAt: Date.now(),
          durationSeconds: ONLINE_DURATION_SECONDS,
          assignments,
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
        { game: 'who-am-i' },
        '',
        `${window.location.pathname}?game=who-am-i`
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

  // Badge de fonte de dados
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
        className={`flex items-center gap-1.5 px-2 py-1 rounded-full border text-[10px] font-bold uppercase tracking-wider ${config.color}`}
      >
        <Icon size={10} />
        {config.label}
      </div>
    );
  };

  const onlinePlayers = useMemo(
    () => Object.values(room?.players || {}).sort((a, b) => a.joinedAt - b.joinedAt),
    [room?.players]
  );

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
      : gameState === 'setup' || gameState === 'passing' || gameState === 'reveal'
        ? 'wide'
        : 'medium';

  const allowFullscreen =
    (mode === 'local' && (gameState === 'timer' || gameState === 'reveal')) ||
    (mode === 'online' && (room?.status === 'playing' || room?.status === 'reveal'));

  return (
    <GameShell
      size={shellSize}
      onBack={canGoBackFromHeader ? handleShellBack : undefined}
      allowFullscreen={allowFullscreen}
      bgClassName="bg-slate-900 text-white"
    >
      {/* Seletor de Modo Local vs Online */}
      {showModeSwitcher && (
        <div className="px-4 pt-1 pb-2 flex justify-center shrink-0">
          <div className="inline-flex bg-slate-800/90 p-1 rounded-2xl border border-white/10">
            <button
              type="button"
              onClick={() => setMode('local')}
              className={cn(
                'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all',
                mode === 'local'
                  ? 'bg-rose-600 text-white shadow-lg'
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
                  ? 'bg-rose-600 text-white shadow-lg'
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
                gameType="who-am-i"
                gameTitle="Quem Sou Eu? Online"
                accentColor="rose"
                initialRoomCode={initialRoomCode}
                room={room}
                playerId={playerId}
                minPlayers={2}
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
                <div className="w-20 h-20 rounded-full border-4 border-rose-500/20 border-t-rose-500 animate-spin" />
                <Globe className="absolute inset-0 m-auto text-rose-400" size={28} />
              </div>
              <div>
                <h3 className="font-display text-xl font-black text-white mb-1">Sorteando personagens</h3>
                <p className="text-slate-500 text-sm">Preparando a sala {room.code}...</p>
              </div>
            </motion.div>
          )}

          {room?.status === 'playing' && room.round && (
            <motion.div
              key="online-playing"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex flex-col p-4 sm:p-6 w-full max-w-3xl mx-auto min-h-0 space-y-4"
            >
              {/* Barra superior da rodada */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-800/60 border border-white/10 rounded-2xl p-3.5 shrink-0">
                <div className="min-w-0">
                  <div className="text-xs text-slate-400 uppercase tracking-wider font-bold">
                    Sala {room.code}
                  </div>
                  <div className="text-rose-400 font-bold text-sm truncate">
                    {room.round.categoryEmoji} {room.round.category}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <SourceBadge source={room.round.wordSource} />
                  <div
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono font-bold text-sm border',
                      onlineTimeLeft <= 10
                        ? 'bg-red-500/15 border-red-500/30 text-red-400'
                        : 'bg-slate-900 border-white/10 text-white'
                    )}
                  >
                    <Clock size={14} />
                    {formatTime(onlineTimeLeft)}
                  </div>
                </div>
              </div>

              {/* Card do próprio jogador */}
              <div className="bg-gradient-to-br from-rose-950/60 to-slate-900 border border-rose-500/30 rounded-2xl p-4 flex items-center justify-between gap-4 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-rose-600 flex items-center justify-center shrink-0 shadow-lg">
                    <HelpCircle size={22} className="text-white" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] uppercase tracking-wider font-bold text-rose-300">
                      Seu Personagem ({room.players[playerId]?.name || 'Você'})
                    </div>
                    <div className="text-2xl font-black text-white tracking-wider">???</div>
                  </div>
                </div>
                <div className="text-right text-xs text-slate-400 hidden sm:block max-w-[220px]">
                  Começa perguntando:{' '}
                  <strong className="text-slate-200">
                    {room.players[room.round.startingPlayerId]?.name || '—'}
                  </strong>
                </div>
              </div>

              {/* Lista dos personagens dos outros jogadores */}
              <div className="flex-1 min-h-0 flex flex-col space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Personagens dos Outros
                  </span>
                  <span className="text-[11px] text-slate-500 sm:hidden">
                    Começa: <strong className="text-slate-300">{room.players[room.round.startingPlayerId]?.name}</strong>
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto no-scrollbar">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-2">
                    {onlinePlayers
                      .filter((p) => p.id !== playerId)
                      .map((p) => (
                        <div
                          key={p.id}
                          className="p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-3"
                        >
                          <div className="w-10 h-10 rounded-full bg-rose-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
                            {p.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs text-slate-400 font-bold uppercase truncate">
                              {p.name}
                            </div>
                            <div className="text-lg font-black text-[#f0d0a0] truncate">
                              {room.round?.assignments?.[p.id] || '—'}
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </div>

              {/* Ações do Host / Aguardando */}
              <div className="pt-1 shrink-0 max-w-md mx-auto w-full">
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
                        className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-black py-3.5 rounded-2xl transition-all shadow-lg active:scale-95"
                      >
                        Confirmar Revelação
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmReveal(true)}
                      className="w-full bg-rose-600 hover:bg-rose-500 text-white font-black py-4 rounded-2xl transition-all shadow-lg active:scale-95"
                    >
                      REVELAR PERSONAGENS
                    </button>
                  )
                ) : (
                  <div className="w-full py-3.5 px-4 rounded-2xl bg-slate-800/70 border border-white/10 text-center text-xs text-slate-400">
                    Faça perguntas de "Sim" ou "Não". Aguardando o host revelar todos!
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {room?.status === 'reveal' && room.round && (
            <motion.div
              key="online-reveal"
              initial={{ opacity: 0, scale: 1.03 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex-1 flex flex-col p-4 sm:p-6 w-full max-w-3xl mx-auto min-h-0"
            >
              <div className="mb-5 text-center shrink-0">
                <h2 className="font-display text-3xl sm:text-4xl font-black text-white uppercase tracking-tighter mb-1">
                  Revelação
                </h2>
                <p className="text-slate-400 text-sm">
                  {room.round.categoryEmoji} {room.round.category}
                </p>
              </div>

              <div className="flex-1 overflow-y-auto no-scrollbar">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-2">
                  {onlinePlayers.map((p, idx) => {
                    const isMe = p.id === playerId;
                    return (
                      <motion.div
                        key={p.id}
                        initial={{ opacity: 0, x: -16 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.06 }}
                        className={cn(
                          'p-5 rounded-3xl flex items-center gap-4 border',
                          isMe
                            ? 'bg-rose-950/50 border-rose-500/40'
                            : 'bg-white/5 border-white/10'
                        )}
                      >
                        <div className="w-12 h-12 bg-rose-600 rounded-full flex items-center justify-center text-xl font-black shrink-0">
                          {p.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-400 font-black uppercase tracking-widest truncate">
                              {p.name}
                            </span>
                            {isMe && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold">
                                Você
                              </span>
                            )}
                          </div>
                          <div className="text-xl font-black text-[#f0d0a0] truncate">
                            {room.round?.assignments?.[p.id] || '—'}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>

              <div className="max-w-md mx-auto w-full mt-5 space-y-2.5 shrink-0">
                {room.hostId === playerId ? (
                  <>
                    <button
                      type="button"
                      onClick={startOnlineRound}
                      className="w-full bg-white text-black font-black py-4 rounded-2xl shadow-xl active:scale-95 transition-transform flex items-center justify-center gap-2"
                    >
                      <RotateCcw size={18} />
                      NOVA RODADA
                    </button>
                    <button
                      type="button"
                      onClick={() => updateRoom(room.code, { status: 'lobby', round: null })}
                      className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold py-3 rounded-2xl text-sm transition-colors"
                    >
                      Voltar para a Sala
                    </button>
                  </>
                ) : (
                  <div className="w-full py-3.5 px-4 rounded-2xl bg-slate-800/70 border border-white/10 text-center text-sm text-slate-300">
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
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="h-full"
            >
              <SetupScreen
                onStartGame={startGame}
                title="Quem Sou Eu?"
                subtitle="Cada jogador recebe um personagem secreto!"
                hideImpostorCount
              />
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
                <div className="w-20 h-20 rounded-full border-4 border-rose-500/20 border-t-rose-500 animate-spin" />
                <Globe className="absolute inset-0 m-auto text-rose-400" size={28} />
              </div>
              <div>
                <h3 className="text-xl font-black text-white mb-1">Buscando personagens</h3>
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
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              className="h-full flex flex-col items-center justify-center p-6 text-center"
            >
              {!showContent ? (
                <div className="space-y-8 w-full max-w-sm">
                  <div className="w-24 h-24 bg-rose-600 rounded-full flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(225,29,72,0.4)]">
                    <User size={48} className="text-white" />
                  </div>
                  <div>
                    <h3 className="text-slate-400 uppercase tracking-widest text-sm font-bold mb-2">
                      Vez de:
                    </h3>
                    <h2 className="text-5xl font-black text-white">
                      {players[currentPlayerIndex].name}
                    </h2>
                  </div>
                  <p className="text-slate-400 text-sm px-8">
                    Pegue o dispositivo. Você verá os personagens de todos os outros jogadores, exceto o seu!
                  </p>
                  <button
                    onClick={() => setShowContent(true)}
                    className="w-full bg-white text-black font-black py-4 rounded-2xl flex items-center justify-center gap-3 active:scale-95 transition-transform shadow-xl"
                  >
                    <Eye size={24} />
                    VER PERSONAGENS
                  </button>
                </div>
              ) : (
                <div className="w-full max-w-3xl mx-auto h-full flex flex-col pt-4 sm:pt-6">
                  <div className="mb-4 flex items-start justify-between px-2">
                    <div className="text-left">
                      <h2 className="text-xl font-black text-white uppercase tracking-tighter">
                        Personagens dos Outros
                      </h2>
                      <p className="text-rose-400 font-bold text-sm mt-0.5">
                        {categoryEmoji} {category}
                      </p>
                    </div>
                    <SourceBadge />
                  </div>

                  <div className="flex-1 overflow-y-auto no-scrollbar px-2">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-2">
                      {players.map((p, idx) => (
                        <div
                          key={idx}
                          className={cn(
                            'p-4 rounded-2xl flex items-center justify-between border transition-all',
                            idx === currentPlayerIndex
                              ? 'bg-slate-800/50 border-slate-700 opacity-40'
                              : 'bg-white/5 border-white/10'
                          )}
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={cn(
                                'w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0',
                                idx === currentPlayerIndex
                                  ? 'bg-slate-700 text-slate-500'
                                  : 'bg-rose-600 text-white'
                              )}
                            >
                              {p.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="text-left min-w-0">
                              <div className="text-xs text-slate-500 font-bold uppercase truncate">
                                {p.name}
                              </div>
                              <div className="text-lg font-bold truncate">
                                {idx === currentPlayerIndex ? '???' : p.character}
                              </div>
                            </div>
                          </div>
                          {idx === currentPlayerIndex && (
                            <EyeOff size={20} className="text-slate-600 shrink-0" />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 pt-4 max-w-md mx-auto w-full">
                    <button
                      onClick={handleNextPlayer}
                      className="w-full bg-rose-600 hover:bg-rose-500 text-white font-black py-4 rounded-2xl transition-all shadow-lg active:scale-95"
                    >
                      {currentPlayerIndex === players.length - 1
                        ? 'INICIAR JOGO'
                        : 'PRÓXIMO JOGADOR'}
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {gameState === 'timer' && (
            <motion.div
              key="timer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="h-full flex flex-col"
            >
              <div className="text-center px-6 pt-4 pb-2 shrink-0">
                <p className="text-xs text-slate-500 bg-slate-800/80 rounded-xl px-4 py-2 inline-block border border-slate-700">
                  💡 Faça perguntas respondidas com{' '}
                  <strong className="text-slate-300">"Sim"</strong> ou{' '}
                  <strong className="text-slate-300">"Não"</strong>!
                </p>
              </div>
              <div className="flex-1">
                <TimerScreen
                  onFinish={() => setGameState('reveal')}
                  startingPlayer={players[Math.floor(Math.random() * players.length)].name}
                />
              </div>
            </motion.div>
          )}

          {gameState === 'reveal' && (
            <motion.div
              key="reveal"
              initial={{ opacity: 0, scale: 1.1 }}
              animate={{ opacity: 1, scale: 1 }}
              className="h-full flex flex-col p-6 w-full max-w-3xl mx-auto"
            >
              <div className="mt-4 mb-6 text-center">
                <h2 className="font-display text-4xl font-black text-white uppercase tracking-tighter mb-1">
                  Revelação
                </h2>
                <p className="text-slate-400 text-sm">Aqui estão os personagens de todos!</p>
              </div>

              <div className="flex-1 overflow-y-auto no-scrollbar">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-2">
                  {players.map((p, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.08 }}
                      className="bg-white/5 border border-white/10 p-5 rounded-3xl flex items-center gap-4"
                    >
                      <div className="w-12 h-12 bg-rose-600 rounded-full flex items-center justify-center text-xl font-black shrink-0">
                        {p.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs text-slate-500 font-black uppercase tracking-widest">
                          {p.name}
                        </div>
                        <div className="text-xl font-black text-[#f0d0a0] truncate">
                          {p.character}
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>

              <div className="max-w-md mx-auto w-full mt-6">
                <button
                  onClick={() => setGameState('setup')}
                  className="w-full bg-white text-black font-black py-4 rounded-2xl shadow-xl active:scale-95 transition-transform"
                >
                  JOGAR NOVAMENTE
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </GameShell>
  );
}
