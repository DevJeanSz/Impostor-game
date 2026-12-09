import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, X, User, Play, Trash2, Minus } from 'lucide-react';
import { cn, CATEGORIES } from '../lib/utils';

interface SetupScreenProps {
  onStartGame: (players: string[], impostorCount: number, difficulty: 'easy' | 'medium' | 'hard') => void;
  title?: string;
  subtitle?: string;
  hideImpostorCount?: boolean;
}

export function SetupScreen({ onStartGame, title, subtitle, hideImpostorCount }: SetupScreenProps) {
  const [players, setPlayers] = useState<string[]>([]);
  const [newName, setNewName] = useState('');
  const [impostorCount, setImpostorCount] = useState(1);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');

  const [showConfirmClear, setShowConfirmClear] = useState(false);
  
  // Load players from localStorage on mount
  useEffect(() => {
    const savedPlayers = localStorage.getItem('impostor_players');
    if (savedPlayers) {
      try {
        const parsed = JSON.parse(savedPlayers);
        if (Array.isArray(parsed)) {
          setPlayers(parsed);
        }
      } catch (e) {
        console.error('Failed to load players from localStorage', e);
      }
    }
  }, []);

  // Save players to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem('impostor_players', JSON.stringify(players));
  }, [players]);

  const addPlayer = () => {
    if (newName.trim()) {
      if (players.includes(newName.trim())) {
        alert('Este jogador já foi adicionado!');
        return;
      }
      setPlayers([...players, newName.trim()]);
      setNewName('');
    }
  };

  const removePlayer = (index: number) => {
    setPlayers(players.filter((_, i) => i !== index));
  };

  const clearAllPlayers = () => {
    setPlayers([]);
    setShowConfirmClear(false);
    localStorage.removeItem('impostor_players');
  };

  const handleStart = () => {
    console.log("handleStart called", { playersLength: players.length, impostorCount, difficulty });
    if (players.length >= 3) {
      onStartGame(players, impostorCount, difficulty);
    } else {
      console.warn("Not enough players to start");
    }
  };

  const maxImpostors = Math.max(1, Math.floor((players.length - 1) / 2));

  // Ensure impostor count is valid when players change
  useEffect(() => {
    if (impostorCount > maxImpostors) {
      setImpostorCount(maxImpostors);
    }
  }, [players.length, maxImpostors, impostorCount]);

  return (
    <div className="flex flex-col min-h-full w-full max-w-md md:max-w-3xl mx-auto p-4 sm:p-6 justify-center">
      <div className="w-full flex flex-col items-center space-y-6 md:space-y-8 py-2">
        <div className="text-center space-y-2 shrink-0">
          <h1 className="font-display text-4xl md:text-5xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 via-white to-cyan-300">
            {title || 'Quem é o impostor?'}
          </h1>
          {subtitle && <p className="text-slate-400 text-sm sm:text-base">{subtitle}</p>}
          <p className="text-xs text-slate-500 max-w-xs md:max-w-md mx-auto pt-1">
            Adicione os jogadores e passem o dispositivo. A categoria será secreta!
          </p>
        </div>

        <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6 items-start">
          {/* Coluna esquerda: Participantes */}
          <div className="w-full glass-panel rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between h-6">
              <label className="text-sm font-medium text-slate-300 uppercase tracking-wider">
                Participantes ({players.length})
              </label>
              {players.length > 0 && (
                <div className="flex items-center gap-2">
                  {showConfirmClear ? (
                    <>
                      <button
                        onClick={clearAllPlayers}
                        className="text-xs text-red-400 font-bold hover:text-red-300 transition-colors"
                      >
                        Confirmar
                      </button>
                      <button
                        onClick={() => setShowConfirmClear(false)}
                        className="text-xs text-slate-500 hover:text-slate-400 transition-colors"
                      >
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => setShowConfirmClear(true)}
                      className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1 transition-colors"
                    >
                      <Trash2 size={12} />
                      Limpar todos
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addPlayer()}
                placeholder="Nome"
                className="flex-1 bg-slate-800 border-slate-700 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all placeholder:text-slate-600"
              />
              <button
                onClick={addPlayer}
                disabled={!newName.trim()}
                className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white p-3 rounded-xl transition-colors"
              >
                <Plus size={24} />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <AnimatePresence>
                {players.map((player, index) => (
                  <motion.div
                    key={`${player}-${index}`}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    className="flex items-center gap-2 bg-slate-900/80 px-2.5 py-1.5 rounded-xl border border-white/10"
                  >
                    <span className="w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] font-bold flex items-center justify-center">
                      {player.charAt(0).toUpperCase()}
                    </span>
                    <span className="text-sm font-medium">{player}</span>
                    <button
                      onClick={() => removePlayer(index)}
                      className="text-slate-500 hover:text-red-400 transition-colors"
                    >
                      <X size={14} />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
              {players.length === 0 && (
                <div className="w-full text-center py-6 text-slate-600 italic border-2 border-dashed border-slate-800 rounded-xl text-sm">
                  Mínimo 3 jogadores
                </div>
              )}
            </div>
          </div>

          {/* Coluna direita: Configurações e Ação */}
          <div className="w-full glass-panel rounded-3xl p-4 sm:p-5 space-y-5">
            {players.length >= 4 && !hideImpostorCount && (
              <div className="w-full space-y-2">
                <label className="text-sm font-medium text-slate-300 uppercase tracking-wider">
                  Quantidade de Impostores
                </label>
                <div className="flex items-center gap-4 bg-slate-800 p-2 rounded-xl border border-slate-700">
                  <button
                    onClick={() => setImpostorCount(Math.max(1, impostorCount - 1))}
                    disabled={impostorCount <= 1}
                    className="p-2 text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  >
                    <Minus size={20} />
                  </button>
                  <span className="flex-1 text-center font-bold text-xl text-white">
                    {impostorCount}
                  </span>
                  <button
                    onClick={() => setImpostorCount(Math.min(maxImpostors, impostorCount + 1))}
                    disabled={impostorCount >= maxImpostors}
                    className="p-2 text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  >
                    <Plus size={20} />
                  </button>
                </div>
                <p className="text-xs text-slate-500 text-center">
                  Recomendado: {Math.floor(players.length / 4) || 1}
                </p>
              </div>
            )}

            <div className="w-full space-y-2">
              <label className="text-sm font-medium text-slate-300 uppercase tracking-wider">
                Dificuldade das Palavras
              </label>
              <div className="flex bg-slate-800 rounded-xl p-1 border border-slate-700">
                {[
                  { label: 'Fácil', value: 'easy' },
                  { label: 'Médio', value: 'medium' },
                  { label: 'Difícil', value: 'hard' }
                ].map(level => (
                  <button
                    key={level.value}
                    onClick={() => setDifficulty(level.value as any)}
                    className={cn(
                      "flex-1 py-2.5 rounded-lg text-xs font-bold transition-all",
                      difficulty === level.value 
                        ? "bg-indigo-500 text-white shadow-lg" 
                        : "text-slate-400 hover:text-slate-200"
                    )}
                  >
                    {level.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="w-full pt-2">
              <button
                onClick={handleStart}
                disabled={players.length < 3}
                className="w-full bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-4 rounded-2xl shadow-lg shadow-indigo-900/20 flex items-center justify-center gap-2 transition-all transform active:scale-95"
              >
                <Play size={20} fill="currentColor" />
                Iniciar Jogo
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

