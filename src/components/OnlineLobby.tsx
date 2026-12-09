import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Link2,
  LogIn,
  LogOut,
  Play,
  Plus,
  Sparkles,
  Users,
  WifiOff,
} from 'lucide-react';
import { isFirebaseConfigured } from '../lib/firebase';
import { cn } from '../lib/utils';
import {
  createRoom,
  getSavedPlayerName,
  joinRoom,
  OnlineGameType,
  OnlineRoom,
  sanitizeRoomCode,
} from '../services/roomService';

interface OnlineLobbyProps {
  gameType: OnlineGameType;
  gameTitle: string;
  accentColor?: 'rose' | 'indigo';
  initialRoomCode?: string;
  room: OnlineRoom | null;
  playerId: string;
  minPlayers?: number;
  hostSettingsSlot?: React.ReactNode;
  onRoomJoined: (code: string) => void;
  onLeaveRoom: () => void;
  onStartGame: () => void;
}

const ACCENT_STYLES = {
  rose: {
    button: 'bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 shadow-rose-900/30',
    ring: 'focus:ring-rose-500',
    badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
    avatar: 'bg-gradient-to-br from-rose-500 to-pink-600 text-white',
    code: 'text-rose-400',
    glow: 'from-rose-500/15 via-pink-500/5 to-transparent border-rose-500/25',
  },
  indigo: {
    button: 'bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 shadow-indigo-900/30',
    ring: 'focus:ring-indigo-500',
    badge: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
    avatar: 'bg-gradient-to-br from-indigo-500 to-cyan-600 text-white',
    code: 'text-cyan-400',
    glow: 'from-indigo-500/15 via-cyan-500/5 to-transparent border-indigo-500/25',
  },
};

export function OnlineLobby({
  gameType,
  gameTitle,
  accentColor = 'rose',
  initialRoomCode = '',
  room,
  playerId,
  minPlayers = 2,
  hostSettingsSlot,
  onRoomJoined,
  onLeaveRoom,
  onStartGame,
}: OnlineLobbyProps) {
  const [playerName, setPlayerName] = useState(() => getSavedPlayerName());
  const [joinCode, setJoinCode] = useState(() => sanitizeRoomCode(initialRoomCode));
  const [error, setError] = useState<string | null>(null);
  const [loadingAction, setLoadingAction] = useState<'create' | 'join' | null>(null);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const styles = ACCENT_STYLES[accentColor];

  useEffect(() => {
    if (initialRoomCode) {
      setJoinCode(sanitizeRoomCode(initialRoomCode));
    }
  }, [initialRoomCode]);

  if (!isFirebaseConfigured) {
    return (
      <div className="w-full max-w-lg mx-auto p-6 flex flex-col items-center justify-center text-center space-y-4 my-auto">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
          <WifiOff size={28} className="text-amber-400" />
        </div>
        <div className="space-y-2">
          <h3 className="font-display text-xl font-bold text-white">Modo Online não configurado</h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            As salas online utilizam o Firebase Realtime Database. Preencha as variáveis{' '}
            <code className="text-amber-300 bg-slate-800 px-1.5 py-0.5 rounded">VITE_FIREBASE_*</code>{' '}
            no arquivo <code className="text-slate-200 bg-slate-800 px-1.5 py-0.5 rounded">.env</code>{' '}
            conforme o <code className="text-slate-200 bg-slate-800 px-1.5 py-0.5 rounded">.env.example</code>.
          </p>
        </div>
      </div>
    );
  }

  const handleCreate = async () => {
    setError(null);
    setLoadingAction('create');
    try {
      const { code } = await createRoom(gameType, playerName);
      onRoomJoined(code);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar sala.');
    } finally {
      setLoadingAction(null);
    }
  };

  const handleJoin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setLoadingAction('join');
    try {
      const { code } = await joinRoom(joinCode, playerName, gameType);
      onRoomJoined(code);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao entrar na sala.');
    } finally {
      setLoadingAction(null);
    }
  };

  const handleCopy = async (type: 'code' | 'link') => {
    if (!room) return;
    const text =
      type === 'code'
        ? room.code
        : `${window.location.origin}${window.location.pathname}?game=${gameType}&room=${room.code}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Ignora se o navegador negar acesso à área de transferência
    }
  };

  // Tela 1: Criar ou Entrar em uma sala
  if (!room) {
    return (
      <div className="w-full max-w-2xl mx-auto p-4 sm:p-6 flex flex-col justify-center space-y-6 my-auto">
        <div className="text-center space-y-2">
          <span className={cn('inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest border', styles.badge)}>
            <Sparkles size={12} />
            Sala em Tempo Real
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-black text-white tracking-tight">
            {gameTitle}
          </h2>
          <p className="text-sm text-slate-400">
            Cada jogador acompanha sua própria visualização usando o código da sala.
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 space-y-2">
          <label className="block text-[11px] font-bold uppercase tracking-widest text-slate-400">
            Seu Apelido
          </label>
          <input
            type="text"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            maxLength={24}
            placeholder="Como quer aparecer na sala?"
            className={cn(
              'w-full bg-slate-950/70 border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 transition-all',
              styles.ring
            )}
          />
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm text-center">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Card Criar Sala */}
          <div className="glass-panel p-5 rounded-3xl flex flex-col justify-between space-y-5">
            <div className="space-y-1.5">
              <h3 className="font-display text-lg font-bold text-white">Criar Nova Sala</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Gere um código exclusivo de 4 letras para convidar seus amigos pelo WhatsApp ou Discord.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCreate}
              disabled={!playerName.trim() || loadingAction !== null}
              className={cn(
                'w-full py-3.5 rounded-xl font-bold text-white flex items-center justify-center gap-2 transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed active:scale-95',
                styles.button
              )}
            >
              <Plus size={18} />
              {loadingAction === 'create' ? 'Criando...' : 'Criar Sala'}
            </button>
          </div>

          {/* Card Entrar com Código */}
          <form
            onSubmit={handleJoin}
            className="glass-panel p-5 rounded-3xl flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2">
              <h3 className="font-display text-lg font-bold text-white">Entrar com Código</h3>
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(sanitizeRoomCode(e.target.value))}
                maxLength={4}
                placeholder="ABCD"
                className={cn(
                  'w-full bg-slate-950/80 border border-white/10 rounded-xl px-4 py-2.5 text-center font-mono text-xl font-black tracking-[0.3em] uppercase text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 transition-all',
                  styles.ring
                )}
              />
            </div>
            <button
              type="submit"
              disabled={!playerName.trim() || joinCode.length !== 4 || loadingAction !== null}
              className="w-full py-3.5 rounded-xl font-bold bg-white text-slate-950 hover:bg-slate-200 flex items-center justify-center gap-2 transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
            >
              <LogIn size={18} />
              {loadingAction === 'join' ? 'Entrando...' : 'Entrar na Sala'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Tela 2: Sala de espera (Lobby)
  const playersList = Object.values(room.players || {}).sort(
    (a, b) => a.joinedAt - b.joinedAt
  );
  const isHost = room.hostId === playerId;

  return (
    <div className="w-full max-w-2xl mx-auto p-4 sm:p-6 flex flex-col h-full justify-between space-y-5">
      {/* Passe VIP com código da sala */}
      <div className={cn('bg-gradient-to-br rounded-3xl p-5 text-center space-y-4 border backdrop-blur-xl', styles.glow)}>
        <div className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
            Código da Sala
          </span>
          <div className={cn('font-mono text-4xl sm:text-5xl font-black tracking-[0.25em] pl-[0.25em]', styles.code)}>
            {room.code}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => handleCopy('code')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold text-slate-200 transition-colors"
          >
            {copiedType === 'code' ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
            {copiedType === 'code' ? 'Código copiado!' : 'Copiar Código'}
          </button>
          <button
            type="button"
            onClick={() => handleCopy('link')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold text-slate-200 transition-colors"
          >
            {copiedType === 'link' ? <Check size={14} className="text-emerald-400" /> : <Link2 size={14} />}
            {copiedType === 'link' ? 'Link copiado!' : 'Copiar Link'}
          </button>
        </div>
      </div>

      {/* Lista de jogadores */}
      <div className="flex-1 min-h-0 flex flex-col space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
            <Users size={14} />
            <span>Jogadores na sala ({playersList.length})</span>
          </div>
          {playersList.length < minPlayers && (
            <span className="text-xs text-amber-400 font-medium">Mínimo {minPlayers} jogadores</span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pb-2">
            {playersList.map((player) => {
              const isMe = player.id === playerId;
              const isOffline = player.online === false;
              return (
                <div
                  key={player.id}
                  className={cn(
                    'p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-all',
                    isMe
                      ? 'bg-white/[0.09] border-white/20'
                      : 'bg-white/[0.035] border-white/[0.08]',
                    isOffline && 'opacity-50'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={cn(
                        'w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm shrink-0 shadow-md',
                        styles.avatar
                      )}
                    >
                      {player.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm text-white truncate">
                          {player.name}
                        </span>
                        {isMe && (
                          <span className={cn('text-[10px] px-1.5 py-0.5 rounded border font-bold', styles.badge)}>
                            Você
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
                        <span
                          className={cn(
                            'w-1.5 h-1.5 rounded-full',
                            isOffline ? 'bg-slate-500' : 'bg-emerald-400 animate-pulse'
                          )}
                        />
                        {isOffline ? 'Offline' : 'Conectado'}
                      </span>
                    </div>
                  </div>

                  {player.isHost && (
                    <span className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/25 font-bold shrink-0">
                      <Crown size={11} />
                      Host
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Configurações opcionais do Host + Ações */}
      <div className="space-y-3 pt-1 shrink-0">
        {isHost && hostSettingsSlot}

        {isHost ? (
          <button
            type="button"
            onClick={onStartGame}
            disabled={playersList.length < minPlayers}
            className={cn(
              'w-full py-4 rounded-2xl font-display font-black text-white flex items-center justify-center gap-2 transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed active:scale-95',
              styles.button
            )}
          >
            <Play size={20} fill="currentColor" />
            INICIAR JOGO
          </button>
        ) : (
          <div className="glass-panel w-full py-3.5 px-4 rounded-2xl text-center text-sm text-slate-300">
            Aguardando o host iniciar a partida...
          </div>
        )}

        <button
          type="button"
          onClick={onLeaveRoom}
          className="w-full py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:text-red-300 hover:bg-red-500/10 flex items-center justify-center gap-1.5 transition-colors"
        >
          <LogOut size={14} />
          Sair da Sala
        </button>
      </div>
    </div>
  );
}
