import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Maximize2, Minimize2 } from 'lucide-react';
import { cn } from '../lib/utils';

export type GameShellSize = 'narrow' | 'medium' | 'wide';

interface GameShellProps {
  children: React.ReactNode;
  size?: GameShellSize;
  onBack?: () => void;
  backLabel?: string;
  title?: string;
  rightSlot?: React.ReactNode;
  allowFullscreen?: boolean;
  bgClassName?: string;
  backButtonClassName?: string;
  enableEscBack?: boolean;
  contentClassName?: string;
}

const SIZE_CLASSES: Record<GameShellSize, string> = {
  narrow: 'md:max-w-lg',
  medium: 'md:max-w-2xl',
  wide: 'md:max-w-4xl',
};

/**
 * Container responsivo Mobile-First com palco centralizado para Desktop.
 */
export function GameShell({
  children,
  size = 'medium',
  onBack,
  backLabel = 'Voltar',
  title,
  rightSlot,
  allowFullscreen = false,
  bgClassName = 'bg-slate-900/90 text-slate-50',
  backButtonClassName = 'text-slate-300 hover:text-white',
  enableEscBack = true,
  contentClassName,
}: GameShellProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Sincroniza estado quando o usuário sai do fullscreen pelo navegador (ex.: Esc)
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Atalho Esc para voltar quando habilitado
  useEffect(() => {
    if (!onBack || !enableEscBack) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.key !== 'Escape') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.fullscreenElement) return;
      onBack();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onBack, enableEscBack]);

  const toggleFullscreen = async () => {
    if (!stageRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await stageRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignora caso o navegador bloqueie a API de Fullscreen
    }
  };

  const hasHeader = Boolean(onBack || title || rightSlot || allowFullscreen);

  return (
    <div className="h-dvh w-full flex flex-col md:items-center md:justify-center md:p-6 bg-[#060913] bg-ambient-grid relative overflow-hidden">
      {/* Orbes de iluminação ambiental no desktop */}
      <div className="hidden md:block pointer-events-none absolute -top-28 -left-28 w-96 h-96 rounded-full bg-indigo-600/15 blur-3xl" />
      <div className="hidden md:block pointer-events-none absolute -bottom-28 -right-28 w-96 h-96 rounded-full bg-rose-600/10 blur-3xl" />

      <div
        ref={stageRef}
        className={cn(
          'relative w-full h-full flex flex-col overflow-hidden transition-all',
          'md:h-[min(860px,calc(100dvh-3rem))] md:backdrop-blur-2xl md:rounded-3xl md:border md:border-white/[0.09] md:shadow-[0_28px_90px_rgba(0,0,0,0.7)] md:ring-1 md:ring-inset md:ring-white/[0.06]',
          SIZE_CLASSES[size],
          bgClassName
        )}
      >
        {hasHeader && (
          <header className="flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4 shrink-0 z-20 gap-3 border-b border-white/[0.05]">
            <div className="flex items-center gap-2 min-w-0">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label={backLabel}
                  className={cn(
                    'inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-semibold transition-all',
                    backButtonClassName
                  )}
                >
                  <ArrowLeft size={16} />
                  <span className="hidden sm:inline">{backLabel}</span>
                  <span className="hidden md:inline-flex text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-400 font-mono uppercase">
                    Esc
                  </span>
                </button>
              )}
            </div>

            {title && (
              <h2 className="font-display text-sm font-bold uppercase tracking-widest text-slate-300 truncate">
                {title}
              </h2>
            )}

            <div className="flex items-center gap-2 shrink-0">
              {rightSlot}
              {allowFullscreen && (
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
                  aria-label={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
                  className="hidden md:inline-flex p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-slate-400 hover:text-white transition-colors"
                >
                  {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                </button>
              )}
            </div>
          </header>
        )}

        <div className={cn('flex-1 min-h-0 flex flex-col overflow-y-auto no-scrollbar', contentClassName)}>
          {children}
        </div>
      </div>
    </div>
  );
}
