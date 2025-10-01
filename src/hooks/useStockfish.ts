import { useState, useRef, useCallback, useEffect } from 'react';
import { type EngineAnalysis, type EngineMove } from '../types/stockfish';

export interface StockfishEngine {
  isReady: boolean;
  isThinking: boolean;
  getBestMove: (fen: string, options?: { depth?: number; time?: number, cores?: number, hash?:number }) => Promise<EngineMove>;
  analyze: (fen: string, depth?: number) => Promise<EngineAnalysis>;
  stop: () => void;
  quit: () => void;
}

export const useStockfish = (engineType: 'full' | 'lite' = 'lite'): StockfishEngine => {
  const engineRef = useRef<any>(null);
  const [isReady, setIsReady] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const resolveRef = useRef<((value: any) => void) | null>(null);
  const analysisRef = useRef<Partial<EngineAnalysis>>({});

  useEffect(() => {
    const initEngine = async () => {
      try {
      
        if (engineType === 'full') {
          // Full version (~74MB) - more features and stronger play
          engineRef.current = new Worker(
          new URL('stockfish/src/stockfish-17.1-8e4d048.js', import.meta.url),
          { type: 'module' }
        );

        } else {
          // Lite version (~7MB) - smaller but still very strong
          engineRef.current = new Worker(
          new URL('stockfish/src/stockfish-17.1-lite-51f59da.js', import.meta.url),
          { type: 'module' }
        );
    
        }
        // console.log(engineRef.current);
        
        
        engineRef.current.onmessage= ((event: MessageEvent) => {
          const message = event.data;
          // console.log('Stockfish:', message);
          
          if (message === 'uciok') {
            engineRef.current.postMessage('isready');
          } else if (message === 'readyok') {
            setIsReady(true);
          } else if (message.startsWith('bestmove')) {
            const parts = message.split(' ');
            const bestMove = parts[1];
            const result: EngineMove = {
              bestMove,
              evaluation: analysisRef.current.evaluation,
              depth: analysisRef.current.depth || 0,
              pv: analysisRef.current.pv,
              isMate: analysisRef.current.isMate || false,
              mateIn: analysisRef.current.mateIn || 0,  
            };
            
            setIsThinking(false);
            if (resolveRef.current) {
              resolveRef.current(result);
              resolveRef.current = null;
            }
          } else if (message.startsWith('info')) {
            parseInfoMessage(message);
          }
        });

        engineRef.current.postMessage('uci');
        
        // Configure engine options
        engineRef.current.postMessage('setoption name Hash value 16');
        engineRef.current.postMessage('setoption name Threads value 1');
        
      } catch (error) {
        console.error('Failed to initialize Stockfish:', error);
      }
    };

    initEngine();

    return () => {
      if (engineRef.current) {
        engineRef.current.postMessage('quit');
      }
    };
  }, [engineType]);

  const parseInfoMessage = (message: string) => {
    const parts = message.split(' ');
    const analysis: Partial<EngineAnalysis> = { ...analysisRef.current };
    console.log(message);
    for (let i = 0; i < parts.length; i++) {
      switch (parts[i]) {
        case 'depth':
          analysis.depth = parseInt(parts[i + 1]);
          break;
        case 'score':
          if (parts[i + 1] === 'cp') {
            analysis.evaluation = parseInt(parts[i + 2]) / 100; // Convert centipawns to pawns
            analysis.isMate = false;
            analysis.mateIn = 0;
          } else if (parts[i + 1] === 'mate') {
            const mateIn = parseInt(parts[i + 2]);
            analysis.isMate = true;
            analysis.mateIn = mateIn;
            analysis.evaluation = mateIn > 0 ? 999 : -999;
          }
          break;
        case 'nodes':
          analysis.nodes = parseInt(parts[i + 1]);
          break;
        case 'nps':
          analysis.nps = parseInt(parts[i + 1]);
          break;
        case 'time':
          analysis.time = parseInt(parts[i + 1]);
          break;
        case 'pv':
          analysis.pv = parts.slice(i + 1);
          break;
      }
    }
    
    analysisRef.current = analysis;
  };

  const getBestMove = useCallback(async (
    fen: string, 
    options: { depth?: number; time?: number, cores? : number, hash?:number} = {}
  ): Promise<EngineMove> => {
    if (!engineRef.current || !isReady || isThinking) {
      throw new Error('Engine not ready or already thinking');
    }

    return new Promise((resolve) => {
      setIsThinking(true);
      resolveRef.current = resolve;
      analysisRef.current = {};

      engineRef.current.postMessage('ucinewgame');
      engineRef.current.postMessage(`position fen ${fen}`);

       if (options.cores) {
      engineRef.current.postMessage(`setoption name Threads value ${options.cores}`);
    }
    if (options.hash) {
      engineRef.current.postMessage(`setoption name Hash value ${options.hash}`);
    }
      
      let goCommand = 'go';
      if (options.depth) {
        goCommand += ` depth ${options.depth}`;
      } else if (options.time) {
        goCommand += ` movetime ${options.time}`;
      } else {
        goCommand += ' depth 20'
      }
      
      engineRef.current.postMessage(goCommand);
    });
  }, [isReady, isThinking]);

  const analyze = useCallback(async (
    fen: string, 
    depth: number = 30
  ): Promise<EngineAnalysis> => {
    const result = await getBestMove(fen, { depth });
    
    return {
      move: result.bestMove,
      evaluation: result.evaluation || 0,
      depth: result.depth,
      nodes: analysisRef.current.nodes || 0,
      nps: analysisRef.current.nps || 0,
      time: analysisRef.current.time || 0,
      pv: result.pv || [],
      isMate : result.isMate || false,
      mateIn : result.mateIn || 0
    };
  }, [getBestMove]);

  const stop = useCallback(() => {
    if (engineRef.current && isThinking) {
      engineRef.current.postMessage('stop');
      setIsThinking(false);
    }
  }, [isThinking]);

  const quit = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.postMessage('quit');
      setIsReady(false);
    }
  }, []);

  return {
    isReady,
    isThinking,
    getBestMove,
    analyze,
    stop,
    quit
  };
};