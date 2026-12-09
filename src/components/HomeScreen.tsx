import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Ghost,
  Sparkles,
  Type,
  User,
  Users,
  Wifi,
  Zap,
} from 'lucide-react';
import { GameShell } from './GameShell';

interface HomeScreenProps {
  onSelectGame: (gameId: string) => void;
}

export function HomeScreen({ onSelectGame }: HomeScreenProps) {
  const games = [
    {
      id: 'impostor',
      title: 'Quem é o impostor?',
      description: 'Descubra quem está mentindo entre vocês.',
      players: '3+ jog.',
      supportsOnline: true,
      icon: Ghost,
      iconBg: 'bg-indigo-500/20 border-indigo-400/30',
      iconColor: 'text-indigo-300',
      cardBg: 'from-indigo-500/[0.12] via-slate-900/80 to-slate-900/90',
      border: 'border-indigo-500/25 hover:border-indigo-400/60',
      glow: 'group-hover:shadow-[0_12px_40px_rgba(99,102,241,0.22)]',
    },
    {
      id: 'who-am-i',
      title: 'Quem Sou Eu?',
      description: 'Adivinhe quem você é com ajuda dos amigos.',
      players: '2+ jog.',
      supportsOnline: true,
      icon: User,
      iconBg: 'bg-rose-500/20 border-rose-400/30',
      iconColor: 'text-rose-300',
      cardBg: 'from-rose-500/[0.12] via-slate-900/80 to-slate-900/90',
      border: 'border-rose-500/25 hover:border-rose-400/60',
      glow: 'group-hover:shadow-[0_12px_40px_rgba(244,63,94,0.22)]',
    },
    {
      id: 'most-likely',
      title: 'Quem é mais provável',
      description: 'Julgue seus amigos sem dó nem piedade.',
      players: '2+ jog.',
      supportsOnline: false,
      icon: Users,
      iconBg: 'bg-violet-500/20 border-violet-400/30',
      iconColor: 'text-violet-300',
      cardBg: 'from-violet-500/[0.12] via-slate-900/80 to-slate-900/90',
      border: 'border-violet-500/25 hover:border-violet-400/60',
      glow: 'group-hover:shadow-[0_12px_40px_rgba(139,92,246,0.22)]',
    },
    {
      id: 'charades',
      title: 'Mímica',
      description: 'Atue, gesticule e faça seu time adivinhar!',
      players: '2+ jog.',
      supportsOnline: false,
      icon: Zap,
      iconBg: 'bg-amber-500/20 border-amber-400/30',
      iconColor: 'text-amber-300',
      cardBg: 'from-amber-500/[0.12] via-slate-900/80 to-slate-900/90',
      border: 'border-amber-500/25 hover:border-amber-400/60',
      glow: 'group-hover:shadow-[0_12px_40px_rgba(245,158,11,0.20)]',
    },
    {
      id: 'termo',
      title: 'Cata Letras',
      description: 'Descubra a palavra secreta em 6 tentativas.',
      players: 'Solo / Grupo',
      supportsOnline: false,
      icon: Type,
      iconBg: 'bg-emerald-500/20 border-emerald-400/30',
      iconColor: 'text-emerald-300',
      cardBg: 'from-emerald-500/[0.12] via-slate-900/80 to-slate-900/90',
      border: 'border-emerald-500/25 hover:border-emerald-400/60',
      glow: 'group-hover:shadow-[0_12px_40px_rgba(16,185,129,0.20)]',
    },
  ];

  return (
    <GameShell size="wide" bgClassName="bg-slate-950/60 md:bg-slate-900/75">
      <div className="flex flex-col min-h-full w-full p-5 sm:p-8 md:p-10 justify-between space-y-8">
        {/* Cabeçalho */}
        <div className="text-center space-y-3 pt-2">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/[0.05] border border-white/10 text-[11px] font-bold uppercase tracking-[0.2em] text-indigo-300">
            <Sparkles size={12} />
            Party Hub • Local & Online
          </span>
          <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-slate-400">
            Jogos em Grupo
          </h1>
          <p className="text-sm sm:text-base text-slate-400 max-w-md mx-auto">
            Escolha um jogo para jogar no mesmo aparelho ou cada um no seu celular por código de sala.
          </p>
        </div>

        {/* Grid de Jogos */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 w-full">
          {games.map((game) => (
            <motion.button
              key={game.id}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.985 }}
              onClick={() => onSelectGame(game.id)}
              className={`bg-gradient-to-br ${game.cardBg} ${game.border} ${game.glow} border p-5 rounded-3xl text-left transition-all duration-200 group relative overflow-hidden flex flex-col justify-between gap-5 backdrop-blur-xl`}
            >
              {/* Marca d'água sutil */}
              <div className="absolute -bottom-3 -right-3 opacity-[0.04] group-hover:opacity-[0.09] group-hover:scale-110 transition-all duration-300 pointer-events-none">
                <game.icon size={110} />
              </div>

              <div className="flex items-start justify-between gap-3 relative z-10">
                <div
                  className={`w-12 h-12 ${game.iconBg} border rounded-2xl flex items-center justify-center shrink-0 shadow-inner`}
                >
                  <game.icon size={24} className={game.iconColor} />
                </div>

                <div className="flex items-center gap-1.5">
                  {game.supportsOnline ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      <Wifi size={10} />
                      Online
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/[0.05] text-slate-400 border border-white/10">
                      Local
                    </span>
                  )}
                </div>
              </div>

              <div className="relative z-10 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-xl font-bold text-white truncate">
                    {game.title}
                  </h3>
                  <ArrowUpRight
                    size={18}
                    className="text-slate-500 group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0"
                  />
                </div>
                <p className="text-sm text-slate-400 leading-snug">{game.description}</p>
              </div>

              <div className="relative z-10 pt-2 border-t border-white/[0.06] flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>{game.players}</span>
                <span className="text-slate-400 group-hover:text-white transition-colors">
                  Jogar agora
                </span>
              </div>
            </motion.button>
          ))}
        </div>

        {/* Rodapé discreto */}
        <p className="text-center text-xs text-slate-500 pb-1">
          Otimizado para celular e computador • Sem cadastro
        </p>
      </div>
    </GameShell>
  );
}
