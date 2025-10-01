import { useState, useEffect, useRef } from "react";
import { useStockfish } from "../hooks/useStockfish";
import { type EngineMove } from "../types/stockfish";
import "../css/ChessEngine.css";

interface ChessEngineProps {
  currentFen: string;
  height?: string;
  width?: string;
  onPvUpdate?: (bestMove: EngineMove | null) => void;
}

export const ChessEngine: React.FC<ChessEngineProps> = ({ 
  currentFen, 
  height, 
  width, 
  onPvUpdate 
}) => {
  const [engineType, setEngineType] = useState<'full' | 'lite'>('lite');
  const [bestMove, setBestMove] = useState<EngineMove | null>(null);
  const [depth, setDepth] = useState(20);
  const [start, setStart] = useState(false);
  const [cores, setCores] = useState(2);
  const timeOptions = [4, 6, 8, 10, 12, 15, 20];
  const [timeIndex, setTimeIndex] = useState(0);
  const hashOptions = [16, 32, 64, 128, 256, 512];
  const [hashIndex, setHashIndex] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [showPv, setShowPv] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);

  const engine = useStockfish(engineType);

  useEffect(() => {
    if (!showSettings) return;

    const handleClick = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setShowSettings(false);
      }
    };

    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, [showSettings]);

  // Call onPvUpdate when conditions are met
  useEffect(() => {
    if (onPvUpdate && bestMove && start && showPv) {
      onPvUpdate(bestMove);
      
    } else if (onPvUpdate && (!bestMove || !start || !showPv)) {
      onPvUpdate(null);
    }
  }, [bestMove, start, showPv, onPvUpdate]);

  const time = timeOptions[timeIndex] * 1000;
  const hash = hashOptions[hashIndex];

  const handleGetBestMove = async () => {
    if (!engine.isReady || !currentFen) return;

    try {
      const move = await engine.getBestMove(currentFen, {
        depth,
        time,
        cores,
        hash,
        // multipv: multiLines + 1,
      });
      setBestMove(move);
    } catch (error) {
      console.error("Error getting best move:", error);
    }
  };

  useEffect(() => {
    if (start && currentFen) {
      engine.stop(); // Stop any ongoing calculation
      handleGetBestMove();
    }
  }, [start, currentFen, depth, timeIndex, cores, hashIndex]);

  const whomoves = (): string => {
    return currentFen.split(" ")[1];
  };

  const handleStop = () => {
    engine.stop();
    setStart(false);
  };

  let displayEval = '0.0';
  let evalForBar = 0;
  let rawEval = 0;
  let mateIn = 0;
  let color = '#ddd'; // Default color when off

  if (bestMove && start) {
    const isWhiteToMove = whomoves() === 'w';
    rawEval = bestMove.evaluation ?? 0;
    mateIn = bestMove.mateIn ?? 0;
    
    // Adjust evaluation based on whose turn it is
    // If it's black's turn, we need to flip the evaluation for display
    const adjustedEval = isWhiteToMove ? rawEval : -rawEval;
    const adjustedMateIn = isWhiteToMove ? mateIn : -mateIn;
    
    if (bestMove.isMate) {
      if (adjustedMateIn > 0) {
        displayEval = `#${Math.abs(adjustedMateIn)}`;
        evalForBar = 999; // Max positive for mate
      } else {
        displayEval = `-#${Math.abs(adjustedMateIn)}`;
        evalForBar = -999; // Max negative for mate
      }
    } else if (bestMove.evaluation !== undefined) {
      displayEval = `${adjustedEval > 0 ? "+" : ""}${(adjustedEval).toFixed(2)}`;
      evalForBar = adjustedEval; // Convert centipawns to pawns
    }
    
    // Color stays the same regardless of evaluation sign
    color = '#90ee90'; // Keep green for active analysis
  }

  // Improved logarithmic scaling for better reactivity
  const maxEval = 1000; // Max evaluation in centipawns for scaling
  let whiteFillPercent = 50; // Default to center
  
  if (start && bestMove) {
    let normalizedEval;
    
    if (Math.abs(evalForBar) >= 999) {
      // Handle mate scores
      normalizedEval = evalForBar > 0 ? 1 : -1;
    } else {
      // Logarithmic scaling: more sensitive to small changes
      const absEval = Math.abs(evalForBar);
      const sign = evalForBar >= 0 ? 1 : -1;
      
      // Use log(1 + x) for smooth curve starting from 0
      // Scale factor makes small changes more visible
      const scaleFactor = 1; // Adjusted for centipawn scale
      const logValue = Math.log(1 + absEval * scaleFactor) / Math.log(1 + maxEval * scaleFactor);
      normalizedEval = sign * Math.min(logValue, 1);
    }
    
    // Convert to percentage (50% = center, 0% = black winning, 100% = white winning)
    whiteFillPercent = 50 + (normalizedEval * 50);
    whiteFillPercent = Math.max(0, Math.min(100, whiteFillPercent));
  }

  return (
    <div className="chess-engine-container" style={{ height: height, width: width || '100%' }}>
      <div className="chess-engine-header">
        <div className="chess-engine-left-section">
          <label className="chess-engine-toggle">
            <input
              type="checkbox"
              checked={start}
              onChange={(e) => {
                if (e.target.checked) {
                  setStart(true);
                } else {
                  handleStop();
                }
              }}
              className="chess-engine-toggle-input"
            />
            <span className={`chess-engine-toggle-slider ${start ? 'active' : 'inactive'}`} />
            <span className={`chess-engine-toggle-knob ${start ? 'active' : 'inactive'}`} />
          </label>
          <div className="chess-engine-eval-display" style={{ color }}>
            {displayEval}
          </div>
          
        </div>
              
        <div className="chess-engine-right-section">
          {/* Best Move Button */}
          <button
            onClick={() => setShowPv(!showPv)}
            className={`chess-engine-best-move-btn ${showPv ? 'active' : 'inactive'}`}
          >
            Best Move
          </button>
        </div>
        <div className="chess-engine-controls">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowSettings(!showSettings);
            }}
            className={`chess-engine-settings-btn ${showSettings ? 'active' : 'inactive'}`}
          >
            <img src="/settings.svg" alt="Settings" width="16" height="16"></img>
          </button>
        </div>
      </div>
      
      {/* Horizontal Evaluation Bar */}
      <div className="chess-engine-eval-bar">
        {/* Grid lines - 7 equidistant vertical lines */}
        {Array.from({ length: 7 }, (_, i) => (
          <div
            key={i}
            className="chess-engine-eval-grid-line"
            style={{ left: `${(i * 100) / 6}%` }}
          />
        ))}
        <div
          className="chess-engine-eval-fill"
          style={{ width: `${whiteFillPercent}%` }}
        />
      </div>

      {showSettings && (
        <div
          ref={settingsRef}
          className="chess-engine-settings-panel"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="chess-engine-settings-row">
            <label className="chess-engine-settings-label">Engine:</label>
            <select
              value={engineType}
              onChange={(e) => setEngineType(e.target.value as 'full' | 'lite')}
              className="chess-engine-settings-select"
            >
              <option value="lite">Stockfish 16 NNUE -7MB</option>
              <option value="full">Stockfish 16 NNUE -74MB</option>
            </select>
          </div>
          <div className="chess-engine-settings-row chess-engine-settings-flex-row">
            <label className="chess-engine-settings-flex-label">Depth</label>
            <input
              type="range"
              min={1}
              max={100}
              value={depth}
              onChange={(e) => setDepth(parseInt(e.target.value))}
              className="chess-engine-settings-slider"
            />
            <span className="chess-engine-settings-value">{depth}</span>
          </div>
          <div className="chess-engine-settings-row chess-engine-settings-flex-row">
            <label className="chess-engine-settings-flex-label">Search time</label>
            <input
              type="range"
              min={0}
              max={timeOptions.length - 1}
              value={timeIndex}
              onChange={(e) => setTimeIndex(parseInt(e.target.value))}
              className="chess-engine-settings-slider"
            />
            <span className="chess-engine-settings-value">{timeOptions[timeIndex]}s</span>
          </div>
          <div className="chess-engine-settings-row chess-engine-settings-flex-row">
            <label className="chess-engine-settings-flex-label">Threads</label>
            <input
              type="range"
              min={2}
              max={32}
              value={cores}
              onChange={(e) => setCores(parseInt(e.target.value))}
              className="chess-engine-settings-slider"
            />
            <span className="chess-engine-settings-value">{cores}/32</span>
          </div>
          <div className="chess-engine-settings-row chess-engine-settings-flex-row">
            <label className="chess-engine-settings-flex-label">Memory</label>
            <input
              type="range"
              min={0}
              max={hashOptions.length - 1}
              value={hashIndex}
              onChange={(e) => setHashIndex(parseInt(e.target.value))}
              className="chess-engine-settings-slider"
            />
            <span className="chess-engine-settings-value">{hash}MB</span>
          </div>
        </div>
      )}
    </div>
  );
};