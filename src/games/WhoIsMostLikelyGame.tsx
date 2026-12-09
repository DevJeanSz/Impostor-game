import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronRight } from 'lucide-react';
import { QUESTIONS } from '../data/questions';
import { GameShell } from '../components/GameShell';

interface WhoIsMostLikelyGameProps {
  onBack: () => void;
}

export function WhoIsMostLikelyGame({ onBack }: WhoIsMostLikelyGameProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [shuffledQuestions, setShuffledQuestions] = useState(() => 
    [...QUESTIONS].sort(() => Math.random() - 0.5)
  );

  const handleNext = useCallback(() => {
    if (currentIndex < shuffledQuestions.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      // Reshuffle and restart
      setShuffledQuestions([...QUESTIONS].sort(() => Math.random() - 0.5));
      setCurrentIndex(0);
    }
  }, [currentIndex, shuffledQuestions.length]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'Space' || e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNext]);

  return (
    <GameShell
      size="medium"
      onBack={onBack}
      allowFullscreen
      bgClassName="bg-gradient-to-b from-violet-950 via-[#1a0b2e] to-slate-950 text-violet-50"
      backButtonClassName="text-violet-200 hover:text-white"
    >
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-8 text-center space-y-8 w-full max-w-2xl mx-auto">
        <div className="glass-panel rounded-3xl p-8 sm:p-10 w-full space-y-5 shadow-2xl">
          <span className="inline-block px-4 py-1.5 rounded-full bg-violet-500/15 border border-violet-400/25 text-violet-300 text-xs font-bold uppercase tracking-widest">
            Quem é mais provável
          </span>
          
          <AnimatePresence mode="wait">
            <motion.h2
              key={currentIndex}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 1.05 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="font-display text-3xl md:text-5xl font-black leading-tight tracking-tight text-white"
            >
              {shuffledQuestions[currentIndex]}
            </motion.h2>
          </AnimatePresence>
        </div>

        <div className="text-violet-300/70 text-sm font-medium">
          No 3, apontem para a pessoa!
        </div>
      </div>

      <div className="p-6 pb-8 w-full max-w-md mx-auto">
        <button
          onClick={handleNext}
          className="w-full bg-white text-violet-950 hover:bg-violet-100 font-bold py-5 rounded-2xl shadow-xl shadow-violet-900/20 flex items-center justify-center gap-2 transition-all transform active:scale-95"
        >
          <span>Próxima Pergunta</span>
          <ChevronRight size={20} />
          <span className="hidden md:inline-flex text-[10px] px-1.5 py-0.5 rounded bg-violet-950/10 text-violet-900 font-mono">
            Espaço
          </span>
        </button>
      </div>
    </GameShell>
  );
}
