'use client';

import { useEffect, useState } from 'react';
import { usePuyoGame, PuyoColor, Cell } from '@/hooks/usePuyoGame';

const CELL_SIZE = 40;

interface PuyoCellProps {
  cell: Cell;
  size: number;
}

const PuyoCell = ({ cell, size }: PuyoCellProps) => {
  if (!cell.color) {
    return (
      <div
        className="rounded-lg bg-white/5"
        style={{ width: size, height: size }}
      />
    );
  }

  const colorClass = `puyo-${cell.color}`;
  const animClass = cell.isPopping ? 'puyo-pop' : cell.isDropping ? 'puyo-drop' : '';

  return (
    <div
      className={`puyo ${colorClass} ${animClass}`}
      style={{ width: size - 4, height: size - 4, margin: 2 }}
    />
  );
};

interface NextPuyoPreviewProps {
  colors: [PuyoColor, PuyoColor];
}

const NextPuyoPreview = ({ colors }: NextPuyoPreviewProps) => {
  return (
    <div className="next-preview p-4 flex flex-col items-center gap-2">
      <span className="text-xs text-white/50 uppercase tracking-wider mb-2">Next</span>
      {colors.map((color, index) => (
        <div
          key={index}
          className={`puyo puyo-${color}`}
          style={{ width: 32, height: 32 }}
        />
      ))}
    </div>
  );
};

interface ChainDisplayProps {
  chain: number;
}

const ChainDisplay = ({ chain }: ChainDisplayProps) => {
  if (chain === 0) return null;

  const colors = ['text-yellow-400', 'text-orange-400', 'text-red-400', 'text-pink-400', 'text-purple-400'];
  const colorClass = colors[Math.min(chain - 1, colors.length - 1)];

  return (
    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none">
      <div className={`chain-text text-6xl font-black ${colorClass}`}>
        {chain} Chain!
      </div>
    </div>
  );
};

interface GameControlsProps {
  onMove: (direction: 'left' | 'right' | 'down') => void;
  onRotate: (direction: 1 | -1) => void;
  onHardDrop: () => void;
  disabled: boolean;
}

const GameControls = ({ onMove, onRotate, onHardDrop, disabled }: GameControlsProps) => {
  return (
    <div className="flex flex-col gap-4 mt-6">
      {/* D-Pad style controls */}
      <div className="grid grid-cols-3 gap-2 w-36">
        <div />
        <button
          className="game-button w-12 h-12 rounded-xl flex items-center justify-center text-2xl"
          onClick={() => onRotate(1)}
          disabled={disabled}
        >
          ↻
        </button>
        <div />
        <button
          className="game-button w-12 h-12 rounded-xl flex items-center justify-center text-xl"
          onClick={() => onMove('left')}
          disabled={disabled}
        >
          ←
        </button>
        <button
          className="game-button w-12 h-12 rounded-xl flex items-center justify-center text-xl"
          onClick={() => onHardDrop()}
          disabled={disabled}
        >
          ⬇
        </button>
        <button
          className="game-button w-12 h-12 rounded-xl flex items-center justify-center text-xl"
          onClick={() => onMove('right')}
          disabled={disabled}
        >
          →
        </button>
      </div>
      <button
        className="game-button w-36 h-10 rounded-xl flex items-center justify-center text-sm"
        onClick={() => onMove('down')}
        disabled={disabled}
      >
        Soft Drop
      </button>
    </div>
  );
};

export default function PuyoGame() {
  const { gameState, displayChain, startGame, togglePause, movePuyo, rotatePuyo, hardDrop } = usePuyoGame();
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  // Start game automatically on mount
  useEffect(() => {
    if (isClient && !gameState.currentPuyo && !gameState.gameOver && gameState.score === 0) {
      startGame();
    }
  }, [isClient, gameState.currentPuyo, gameState.gameOver, gameState.score, startGame]);

  // Create a display board that includes the falling puyo
  const displayBoard = gameState.board.map(row => row.map(cell => ({ ...cell })));
  if (gameState.currentPuyo) {
    gameState.currentPuyo.positions.forEach((pos, index) => {
      if (pos.row >= 0 && pos.row < 12 && pos.col >= 0 && pos.col < 6) {
        displayBoard[pos.row][pos.col] = {
          color: gameState.currentPuyo!.colors[index],
          isPopping: false,
          isDropping: false,
        };
      }
    });
  }

  if (!isClient) {
    return (
      <div className="min-h-screen game-background flex items-center justify-center">
        <div className="text-2xl text-white/50">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen game-background flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background particles */}
      <div className="absolute inset-0 pointer-events-none">
        {[...Array(20)].map((_, i) => (
          <div
            key={i}
            className="particle absolute w-2 h-2 rounded-full bg-white/10"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 4}s`,
            }}
          />
        ))}
      </div>

      {/* Grid overlay */}
      <div className="absolute inset-0 grid-overlay pointer-events-none" />

      <div className="flex flex-col lg:flex-row items-center lg:items-start gap-8">
        {/* Left panel - Score and controls info */}
        <div className="flex flex-col gap-4 order-2 lg:order-1">
          <div className="score-display rounded-2xl px-6 py-4 text-center">
            <div className="text-xs text-white/50 uppercase tracking-wider mb-1">Score</div>
            <div className="text-4xl font-black bg-gradient-to-r from-yellow-400 to-orange-400 bg-clip-text text-transparent">
              {gameState.score.toLocaleString()}
            </div>
          </div>

          <div className="score-display rounded-2xl px-6 py-4 text-center">
            <div className="text-xs text-white/50 uppercase tracking-wider mb-1">Level</div>
            <div className="text-2xl font-bold text-white">
              {gameState.level}
            </div>
          </div>

          {/* Keyboard hints */}
          <div className="hidden lg:block mt-4 space-y-2 text-sm text-white/40">
            <div className="flex items-center gap-2">
              <span className="key-hint">←→</span>
              <span>Move</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="key-hint">↑</span>
              <span>Rotate</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="key-hint">↓</span>
              <span>Soft Drop</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="key-hint">Space</span>
              <span>Hard Drop</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="key-hint">P</span>
              <span>Pause</span>
            </div>
          </div>
        </div>

        {/* Game board */}
        <div className="relative order-1 lg:order-2">
          <div className="game-board rounded-2xl p-2" style={{ 
            width: CELL_SIZE * 6 + 16, 
            height: CELL_SIZE * 12 + 16 
          }}>
            <div className="grid" style={{ 
              gridTemplateColumns: `repeat(6, ${CELL_SIZE}px)`,
              gridTemplateRows: `repeat(12, ${CELL_SIZE}px)`,
            }}>
              {displayBoard.map((row, rowIndex) =>
                row.map((cell, colIndex) => (
                  <PuyoCell key={`${rowIndex}-${colIndex}`} cell={cell} size={CELL_SIZE} />
                ))
              )}
            </div>
          </div>

          {/* Chain display */}
          <ChainDisplay chain={displayChain} />

          {/* Game over overlay */}
          {gameState.gameOver && (
            <div className="game-over-overlay absolute inset-0 flex flex-col items-center justify-center rounded-2xl z-30">
              <div className="text-4xl font-black text-red-500 mb-4">GAME OVER</div>
              <div className="text-xl text-white/70 mb-6">
                Final Score: {gameState.score.toLocaleString()}
              </div>
              <button
                className="game-button px-8 py-3 rounded-xl text-lg font-semibold hover:scale-105 transition-transform"
                onClick={startGame}
              >
                Play Again
              </button>
              <div className="text-sm text-white/40 mt-4">
                Press Enter or Space to restart
              </div>
            </div>
          )}

          {/* Pause overlay */}
          {gameState.isPaused && !gameState.gameOver && (
            <div className="game-over-overlay absolute inset-0 flex flex-col items-center justify-center rounded-2xl z-30">
              <div className="text-4xl font-black text-blue-400 mb-4">PAUSED</div>
              <button
                className="game-button px-8 py-3 rounded-xl text-lg font-semibold hover:scale-105 transition-transform"
                onClick={togglePause}
              >
                Resume
              </button>
              <div className="text-sm text-white/40 mt-4">
                Press P or Esc to resume
              </div>
            </div>
          )}
        </div>

        {/* Right panel - Next and controls */}
        <div className="flex flex-col items-center gap-6 order-3">
          <NextPuyoPreview colors={gameState.nextPuyo} />
          
          <button
            className="game-button px-6 py-2 rounded-xl text-sm"
            onClick={togglePause}
          >
            {gameState.isPaused ? 'Resume' : 'Pause'}
          </button>

          {/* Mobile controls */}
          <div className="lg:hidden">
            <GameControls
              onMove={movePuyo}
              onRotate={rotatePuyo}
              onHardDrop={hardDrop}
              disabled={gameState.gameOver || gameState.isPaused}
            />
          </div>
        </div>
      </div>

      {/* Title */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2">
        <h1 className="text-3xl font-black bg-gradient-to-r from-pink-500 via-purple-500 to-cyan-500 bg-clip-text text-transparent tracking-tight">
          ぷよぷよ
        </h1>
      </div>
    </div>
  );
}

