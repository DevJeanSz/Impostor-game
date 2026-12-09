import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Timer, Check, X, RotateCcw, Play } from 'lucide-react';
import { GameShell } from '../components/GameShell';
import { cn } from '../lib/utils';
import { CHARADES_CATEGORIES } from '../data/charades';

interface CharadesGameProps {
  onBack: () => void;
}

// Populate mix category
const categoriesWithMix = [...CHARADES_CATEGORIES];
const mixCategory = categoriesWithMix.find(c => c.id === 'mix');
if (mixCategory) {
  mixCategory.words = categoriesWithMix
    .filter(c => c.id !== 'mix')
    .flatMap(c => c.words);
}

export function CharadesGame({ onBack }: CharadesGameProps) {
  const [gameState, setGameState] = useState<'menu' | 'playing' | 'finished'>('menu');
  const [selectedCategory, setSelectedCategory] = useState(categoriesWithMix[0]);
  const [timeLeft, setTimeLeft] = useState(60);
  const [score, setScore] = useState(0);
  const [currentWord, setCurrentWord] = useState('');
  const [usedWords, setUsedWords] = useState<string[]>([]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (gameState === 'playing' && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && gameState === 'playing') {
      setGameState('finished');
    }
    return () => clearInterval(interval);
  }, [gameState, timeLeft]);

  const startGame = (category: typeof CHARADES_CATEGORIES[0]) => {
    setSelectedCategory(category);
    setScore(0);
    setUsedWords([]);
    setTimeLeft(60);
    setGameState('playing');
    nextWord(category.words, []);
  };

  const nextWord = (words: string[], used: string[]) => {
    const available = words.filter(w => !used.includes(w));
    if (available.length === 0) {
      setGameState('finished');
      return;
    }
    const word = available[Math.floor(Math.random() * available.length)];
    setCurrentWord(word);
    setUsedWords([...used, word]);
  };

  const handleCorrect = () => {
    setScore(s => s + 1);
    nextWord(selectedCategory.words, usedWords);
  };

  const handleSkip = () => {
    nextWord(selectedCategory.words, usedWords);
  };

  useEffect(() => {
    if (gameState !== 'playing') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSkip();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleCorrect();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, selectedCategory, usedWords]);

  return (
    <GameShell
      size={gameState === 'menu' ? 'wide' : 'medium'}
      onBack={gameState === 'menu' ? onBack : () => setGameState('menu')}
      allowFullscreen={gameState === 'playing'}
      rightSlot={
        gameState === 'playing' ? (
          <div className="flex items-center gap-2 bg-slate-800 px-4 py-1.5 rounded-full font-mono text-lg font-bold border border-slate-700">
            <Timer size={18} className={timeLeft <= 10 ? 'text-red-500' : 'text-slate-400'} />
            <span className={timeLeft <= 10 ? 'text-red-500' : 'text-white'}>{timeLeft}s</span>
          </div>
        ) : undefined
      }
      bgClassName="bg-slate-900 text-slate-50"
    >
      <AnimatePresence mode="wait">
        {gameState === 'menu' && (
          <motion.div 
            key="menu"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex-1 flex flex-col p-6"
          >
            <div className="text-center space-y-2 mb-8">
              <h1 className="font-display text-4xl md:text-5xl font-black text-white tracking-tight">Mímica</h1>
              <p className="text-slate-400">Escolha uma categoria para começar</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 w-full pb-4">
              {categoriesWithMix.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => startGame(cat)}
                  className="glass-panel hover:bg-white/[0.08] hover:border-white/20 p-4 rounded-2xl text-white font-bold text-base shadow-lg transform transition-all active:scale-95 text-left flex items-center justify-between group relative overflow-hidden"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-3 h-8 rounded-full shrink-0 ${cat.color}`} />
                    <span className="font-display text-lg truncate">{cat.name}</span>
                  </div>
                  <Play size={18} className="text-slate-400 group-hover:text-white opacity-70 group-hover:opacity-100 transition-all shrink-0" fill="currentColor" />
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {gameState === 'playing' && (
          <motion.div 
            key="playing"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.1 }}
            className="flex-1 flex flex-col items-center justify-center p-6"
          >
            <div className="flex-1 flex items-center justify-center w-full text-center px-4">
              <motion.h2 
                key={currentWord}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="font-display text-5xl md:text-7xl font-black break-words leading-tight tracking-tight"
              >
                {currentWord}
              </motion.h2>
            </div>

            <div className="w-full max-w-xl mx-auto grid grid-cols-2 gap-4 pt-6">
              <button
                onClick={handleSkip}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold py-6 rounded-2xl flex flex-col items-center justify-center gap-2 transition-colors relative"
              >
                <X size={32} />
                <div className="flex items-center gap-2">
                  <span>Pular</span>
                  <span className="hidden md:inline-flex text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-400 font-mono">
                    ←
                  </span>
                </div>
              </button>
              <button
                onClick={handleCorrect}
                className="bg-green-600 hover:bg-green-500 text-white font-bold py-6 rounded-2xl flex flex-col items-center justify-center gap-2 transition-colors shadow-lg shadow-green-900/20 relative"
              >
                <Check size={32} />
                <div className="flex items-center gap-2">
                  <span>Acertou!</span>
                  <span className="hidden md:inline-flex text-[10px] px-1.5 py-0.5 rounded bg-black/20 text-white/90 font-mono">
                    →
                  </span>
                </div>
              </button>
            </div>
          </motion.div>
        )}

        {gameState === 'finished' && (
          <motion.div 
            key="finished"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-8"
          >
            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-slate-400 uppercase tracking-widest">Tempo Esgotado!</h2>
              <div className="text-8xl font-bold text-white font-mono">{score}</div>
              <p className="text-slate-400">Pontos</p>
            </div>

            <div className="w-full max-w-sm mx-auto space-y-3">
              <button
                onClick={() => startGame(selectedCategory)}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-4 rounded-2xl flex items-center justify-center gap-2 transition-colors"
              >
                <RotateCcw size={20} />
                Jogar Novamente
              </button>
              <button
                onClick={() => setGameState('menu')}
                className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold py-4 rounded-2xl transition-colors"
              >
                Escolher Categoria
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </GameShell>
  );
}
