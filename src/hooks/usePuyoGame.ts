import { useState, useCallback, useEffect, useRef } from 'react';

export type PuyoColor = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | null;

export interface Cell {
  color: PuyoColor;
  isPopping: boolean;
  isDropping: boolean;
}

export interface FallingPuyo {
  positions: [{ row: number; col: number }, { row: number; col: number }];
  colors: [PuyoColor, PuyoColor];
  rotation: number; // 0: vertical (second below first), 1: horizontal right, 2: vertical up, 3: horizontal left
}

export interface GameState {
  board: Cell[][];
  currentPuyo: FallingPuyo | null;
  nextPuyo: [PuyoColor, PuyoColor];
  score: number;
  chain: number;
  gameOver: boolean;
  isPaused: boolean;
  level: number;
  linesCleared: number;
}

const BOARD_WIDTH = 6;
const BOARD_HEIGHT = 12;
const COLORS: PuyoColor[] = ['red', 'blue', 'green', 'yellow', 'purple'];

const createEmptyBoard = (): Cell[][] => {
  return Array(BOARD_HEIGHT).fill(null).map(() =>
    Array(BOARD_WIDTH).fill(null).map(() => ({
      color: null,
      isPopping: false,
      isDropping: false,
    }))
  );
};

const getRandomColor = (): PuyoColor => {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
};

const generateNextPuyo = (): [PuyoColor, PuyoColor] => {
  return [getRandomColor(), getRandomColor()];
};

export const usePuyoGame = () => {
  const [gameState, setGameState] = useState<GameState>({
    board: createEmptyBoard(),
    currentPuyo: null,
    nextPuyo: generateNextPuyo(),
    score: 0,
    chain: 0,
    gameOver: false,
    isPaused: false,
    level: 1,
    linesCleared: 0,
  });

  const [displayChain, setDisplayChain] = useState<number>(0);
  const dropIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isProcessingRef = useRef(false);

  const spawnNewPuyo = useCallback(() => {
    setGameState(prev => {
      // Check if spawn position is blocked
      if (prev.board[0][2].color !== null || prev.board[1][2].color !== null) {
        return { ...prev, gameOver: true, currentPuyo: null };
      }

      const newPuyo: FallingPuyo = {
        positions: [{ row: 0, col: 2 }, { row: 1, col: 2 }],
        colors: prev.nextPuyo,
        rotation: 0,
      };

      return {
        ...prev,
        currentPuyo: newPuyo,
        nextPuyo: generateNextPuyo(),
      };
    });
  }, []);

  const canMove = useCallback((board: Cell[][], positions: [{ row: number; col: number }, { row: number; col: number }]): boolean => {
    return positions.every(pos => {
      if (pos.col < 0 || pos.col >= BOARD_WIDTH) return false;
      if (pos.row >= BOARD_HEIGHT) return false;
      if (pos.row < 0) return true; // Allow above the board
      return board[pos.row][pos.col].color === null;
    });
  }, []);

  const getRotatedPositions = useCallback((puyo: FallingPuyo, direction: 1 | -1): [{ row: number; col: number }, { row: number; col: number }] => {
    const newRotation = (puyo.rotation + direction + 4) % 4;
    const pivot = puyo.positions[0];
    
    let secondPos: { row: number; col: number };
    switch (newRotation) {
      case 0: // Below
        secondPos = { row: pivot.row + 1, col: pivot.col };
        break;
      case 1: // Right
        secondPos = { row: pivot.row, col: pivot.col + 1 };
        break;
      case 2: // Above
        secondPos = { row: pivot.row - 1, col: pivot.col };
        break;
      case 3: // Left
        secondPos = { row: pivot.row, col: pivot.col - 1 };
        break;
      default:
        secondPos = puyo.positions[1];
    }
    
    return [pivot, secondPos];
  }, []);

  const movePuyo = useCallback((direction: 'left' | 'right' | 'down') => {
    if (gameState.gameOver || gameState.isPaused || !gameState.currentPuyo || isProcessingRef.current) return;

    setGameState(prev => {
      if (!prev.currentPuyo) return prev;

      const delta = direction === 'left' ? -1 : direction === 'right' ? 1 : 0;
      const rowDelta = direction === 'down' ? 1 : 0;

      const newPositions: [{ row: number; col: number }, { row: number; col: number }] = [
        { row: prev.currentPuyo.positions[0].row + rowDelta, col: prev.currentPuyo.positions[0].col + delta },
        { row: prev.currentPuyo.positions[1].row + rowDelta, col: prev.currentPuyo.positions[1].col + delta },
      ];

      if (canMove(prev.board, newPositions)) {
        return {
          ...prev,
          currentPuyo: {
            ...prev.currentPuyo,
            positions: newPositions,
          },
        };
      }

      return prev;
    });
  }, [gameState.gameOver, gameState.isPaused, gameState.currentPuyo, canMove]);

  const rotatePuyo = useCallback((direction: 1 | -1) => {
    if (gameState.gameOver || gameState.isPaused || !gameState.currentPuyo || isProcessingRef.current) return;

    setGameState(prev => {
      if (!prev.currentPuyo) return prev;

      let newPositions = getRotatedPositions(prev.currentPuyo, direction);
      let newRotation = (prev.currentPuyo.rotation + direction + 4) % 4;

      // Wall kick logic
      if (!canMove(prev.board, newPositions)) {
        // Try shifting left
        const shiftedLeft: [{ row: number; col: number }, { row: number; col: number }] = [
          { ...newPositions[0], col: newPositions[0].col - 1 },
          { ...newPositions[1], col: newPositions[1].col - 1 },
        ];
        if (canMove(prev.board, shiftedLeft)) {
          newPositions = shiftedLeft;
        } else {
          // Try shifting right
          const shiftedRight: [{ row: number; col: number }, { row: number; col: number }] = [
            { ...newPositions[0], col: newPositions[0].col + 1 },
            { ...newPositions[1], col: newPositions[1].col + 1 },
          ];
          if (canMove(prev.board, shiftedRight)) {
            newPositions = shiftedRight;
          } else {
            return prev; // Can't rotate
          }
        }
      }

      return {
        ...prev,
        currentPuyo: {
          ...prev.currentPuyo,
          positions: newPositions,
          rotation: newRotation,
        },
      };
    });
  }, [gameState.gameOver, gameState.isPaused, gameState.currentPuyo, canMove, getRotatedPositions]);

  const lockPuyo = useCallback(() => {
    setGameState(prev => {
      if (!prev.currentPuyo) return prev;

      const newBoard = prev.board.map(row => row.map(cell => ({ ...cell })));
      
      prev.currentPuyo.positions.forEach((pos, index) => {
        if (pos.row >= 0 && pos.row < BOARD_HEIGHT) {
          newBoard[pos.row][pos.col] = {
            color: prev.currentPuyo!.colors[index],
            isPopping: false,
            isDropping: false,
          };
        }
      });

      return {
        ...prev,
        board: newBoard,
        currentPuyo: null,
      };
    });
  }, []);

  const findConnectedPuyos = useCallback((board: Cell[][], startRow: number, startCol: number, color: PuyoColor, visited: boolean[][]): { row: number; col: number }[] => {
    if (
      startRow < 0 || startRow >= BOARD_HEIGHT ||
      startCol < 0 || startCol >= BOARD_WIDTH ||
      visited[startRow][startCol] ||
      board[startRow][startCol].color !== color ||
      color === null
    ) {
      return [];
    }

    visited[startRow][startCol] = true;
    const connected = [{ row: startRow, col: startCol }];

    // Check all 4 directions
    const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, dc] of directions) {
      connected.push(...findConnectedPuyos(board, startRow + dr, startCol + dc, color, visited));
    }

    return connected;
  }, []);

  const checkAndPopPuyos = useCallback(async (): Promise<boolean> => {
    return new Promise(resolve => {
      setGameState(prev => {
        const visited = Array(BOARD_HEIGHT).fill(null).map(() => Array(BOARD_WIDTH).fill(false));
        const toPop: { row: number; col: number }[] = [];

        for (let row = 0; row < BOARD_HEIGHT; row++) {
          for (let col = 0; col < BOARD_WIDTH; col++) {
            if (!visited[row][col] && prev.board[row][col].color !== null) {
              const connected = findConnectedPuyos(prev.board, row, col, prev.board[row][col].color, visited);
              if (connected.length >= 4) {
                toPop.push(...connected);
              }
            }
          }
        }

        if (toPop.length === 0) {
          resolve(false);
          return prev;
        }

        const newBoard = prev.board.map(row => row.map(cell => ({ ...cell })));
        toPop.forEach(pos => {
          newBoard[pos.row][pos.col].isPopping = true;
        });

        const newChain = prev.chain + 1;
        const chainBonus = Math.pow(2, newChain - 1);
        const scoreAdd = toPop.length * 10 * chainBonus;

        setDisplayChain(newChain);
        setTimeout(() => setDisplayChain(0), 1000);

        setTimeout(() => {
          setGameState(prevInner => {
            const clearedBoard = prevInner.board.map(row => row.map(cell => ({ ...cell })));
            toPop.forEach(pos => {
              clearedBoard[pos.row][pos.col] = { color: null, isPopping: false, isDropping: false };
            });
            return { ...prevInner, board: clearedBoard };
          });
          resolve(true);
        }, 300);

        return {
          ...prev,
          board: newBoard,
          score: prev.score + scoreAdd,
          chain: newChain,
        };
      });
    });
  }, [findConnectedPuyos]);

  const applyGravity = useCallback(async (): Promise<boolean> => {
    return new Promise(resolve => {
      setGameState(prev => {
        const newBoard = prev.board.map(row => row.map(cell => ({ ...cell, isDropping: false })));
        let didDrop = false;

        for (let col = 0; col < BOARD_WIDTH; col++) {
          let writeRow = BOARD_HEIGHT - 1;
          for (let row = BOARD_HEIGHT - 1; row >= 0; row--) {
            if (newBoard[row][col].color !== null) {
              if (row !== writeRow) {
                newBoard[writeRow][col] = { ...newBoard[row][col], isDropping: true };
                newBoard[row][col] = { color: null, isPopping: false, isDropping: false };
                didDrop = true;
              }
              writeRow--;
            }
          }
        }

        setTimeout(() => resolve(didDrop), didDrop ? 200 : 0);
        return { ...prev, board: newBoard };
      });
    });
  }, []);

  const processChains = useCallback(async () => {
    isProcessingRef.current = true;
    
    // Reset chain counter
    setGameState(prev => ({ ...prev, chain: 0 }));

    let continueProcessing = true;
    while (continueProcessing) {
      await applyGravity();
      await new Promise(r => setTimeout(r, 100));
      
      const didPop = await checkAndPopPuyos();
      if (!didPop) {
        continueProcessing = false;
      } else {
        await new Promise(r => setTimeout(r, 400));
      }
    }

    isProcessingRef.current = false;
    spawnNewPuyo();
  }, [applyGravity, checkAndPopPuyos, spawnNewPuyo]);

  const hardDrop = useCallback(() => {
    if (gameState.gameOver || gameState.isPaused || !gameState.currentPuyo || isProcessingRef.current) return;

    setGameState(prev => {
      if (!prev.currentPuyo) return prev;

      let positions = prev.currentPuyo.positions;
      let newPositions = positions;

      while (true) {
        const testPositions: [{ row: number; col: number }, { row: number; col: number }] = [
          { row: newPositions[0].row + 1, col: newPositions[0].col },
          { row: newPositions[1].row + 1, col: newPositions[1].col },
        ];
        
        if (!canMove(prev.board, testPositions)) break;
        newPositions = testPositions;
      }

      return {
        ...prev,
        currentPuyo: {
          ...prev.currentPuyo,
          positions: newPositions,
        },
      };
    });
  }, [gameState.gameOver, gameState.isPaused, gameState.currentPuyo, canMove]);

  // Auto drop
  useEffect(() => {
    if (gameState.gameOver || gameState.isPaused || !gameState.currentPuyo || isProcessingRef.current) {
      if (dropIntervalRef.current) {
        clearInterval(dropIntervalRef.current);
        dropIntervalRef.current = null;
      }
      return;
    }

    const dropSpeed = Math.max(100, 800 - (gameState.level - 1) * 100);

    dropIntervalRef.current = setInterval(() => {
      setGameState(prev => {
        if (!prev.currentPuyo || isProcessingRef.current) return prev;

        const newPositions: [{ row: number; col: number }, { row: number; col: number }] = [
          { row: prev.currentPuyo.positions[0].row + 1, col: prev.currentPuyo.positions[0].col },
          { row: prev.currentPuyo.positions[1].row + 1, col: prev.currentPuyo.positions[1].col },
        ];

        if (canMove(prev.board, newPositions)) {
          return {
            ...prev,
            currentPuyo: {
              ...prev.currentPuyo,
              positions: newPositions,
            },
          };
        }

        // Lock puyo
        const newBoard = prev.board.map(row => row.map(cell => ({ ...cell })));
        prev.currentPuyo.positions.forEach((pos, index) => {
          if (pos.row >= 0 && pos.row < BOARD_HEIGHT) {
            newBoard[pos.row][pos.col] = {
              color: prev.currentPuyo!.colors[index],
              isPopping: false,
              isDropping: false,
            };
          }
        });

        return {
          ...prev,
          board: newBoard,
          currentPuyo: null,
        };
      });
    }, dropSpeed);

    return () => {
      if (dropIntervalRef.current) {
        clearInterval(dropIntervalRef.current);
      }
    };
  }, [gameState.gameOver, gameState.isPaused, gameState.currentPuyo, gameState.level, canMove]);

  // Process chains when puyo locks
  useEffect(() => {
    if (gameState.currentPuyo === null && !gameState.gameOver && !isProcessingRef.current) {
      processChains();
    }
  }, [gameState.currentPuyo, gameState.gameOver, processChains]);

  const startGame = useCallback(() => {
    setGameState({
      board: createEmptyBoard(),
      currentPuyo: null,
      nextPuyo: generateNextPuyo(),
      score: 0,
      chain: 0,
      gameOver: false,
      isPaused: false,
      level: 1,
      linesCleared: 0,
    });
    isProcessingRef.current = false;
    setTimeout(() => spawnNewPuyo(), 100);
  }, [spawnNewPuyo]);

  const togglePause = useCallback(() => {
    setGameState(prev => ({ ...prev, isPaused: !prev.isPaused }));
  }, []);

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState.gameOver) {
        if (e.key === 'Enter' || e.key === ' ') {
          startGame();
        }
        return;
      }

      switch (e.key) {
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault();
          movePuyo('left');
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          e.preventDefault();
          movePuyo('right');
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          e.preventDefault();
          movePuyo('down');
          break;
        case 'ArrowUp':
        case 'w':
        case 'W':
          e.preventDefault();
          rotatePuyo(1);
          break;
        case 'z':
        case 'Z':
          e.preventDefault();
          rotatePuyo(-1);
          break;
        case 'x':
        case 'X':
          e.preventDefault();
          rotatePuyo(1);
          break;
        case ' ':
          e.preventDefault();
          hardDrop();
          break;
        case 'p':
        case 'P':
        case 'Escape':
          e.preventDefault();
          togglePause();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState.gameOver, movePuyo, rotatePuyo, hardDrop, togglePause, startGame]);

  return {
    gameState,
    displayChain,
    startGame,
    togglePause,
    movePuyo,
    rotatePuyo,
    hardDrop,
  };
};

