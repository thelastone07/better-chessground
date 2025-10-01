import { Chess, type Square, type Move, type Piece } from "chess.js";

export type San = string;
export type Uci = string; // e.g., "e2e4", "e7e8q"
export type MoveInput =
  | San
  | Uci
  | { from: string; to: string; promotion?: "q" | "r" | "b" | "n" | undefined };

export interface MoveRecord {
  san: string;     
  uci: string;        // UCI form (from+to+promotion if any)
  from: string;
  to: string;
  promotion?: "q" | "r" | "b" | "n" | undefined;
  fen: string;        // FEN AFTER the move
  ply: number;        // 1-based index of the move in the game (half-move)
  timestamp: number;  // ms since epoch
}

export interface GameState {
  fen: string;
  turn: "w" | "b";
  inCheck: boolean;
  inCheckmate: boolean;
  inStalemate: boolean;
  inThreefoldRepetition: boolean;
  inDraw: boolean;
  insufficientMaterial: boolean;
  halfMoves: number;
  moveNumber: number;
  result: "1-0" | "0-1" | "1/2-1/2" | "*";
}

function normalizePromotion(promotion: any) {
  if (promotion === "q" || promotion === "r" || promotion === "b" || promotion === "n") {
    return promotion;
  }
  return undefined;
}

export default class ChessGame {
  private chess: Chess;
  private history: MoveRecord[] = [];
  private future: MoveRecord[] = []; // for redo

  constructor(startFen?: string) {
    this.chess = new Chess();
    if (startFen) {
      this.loadFen(startFen);
    } else {
      this._snapshotHistoryFromEngine(); // ensure history mirrors engine if it had PGN loaded, etc.
    }
  }

  /** Apply a move (SAN like "Nf3" or UCI like "e2e4", or {from,to,promotion}). */
  move(input: MoveInput): { ok: true; move: MoveRecord } | { ok: false; error: string } {
    // Try to accept flexible inputs: SAN, UCI, or object.
    let applied: Move | null = null;

    try {
      if (typeof input === "object" && input !== null) {
        const moveObj: { from: string; to: string; promotion?: string } = {
          from: input.from,
          to: input.to,
        };
        if (input.promotion) {
          moveObj.promotion = input.promotion;
        }
        applied = this.chess.move(moveObj);
      } else {
        applied = this.chess.move(input);
      }

      if (!applied) {
        return { ok: false, error: `Illegal or unparsable move: ${JSON.stringify(input)}` };
      }
      const rec: MoveRecord = {
        san: applied.san,
        uci: `${applied.from}${applied.to}${applied.promotion || ""}`,
        from: applied.from,
        to: applied.to,
        promotion: normalizePromotion(applied.promotion),
        fen: this.chess.fen(),
        ply: this.history.length + 1,
        timestamp: Date.now(),
      };

      this.history.push(rec);
      this.future = []; // clear redo stack after a new move
      return { ok: true, move: rec };
    } catch (error) {
      return { ok: false, error: `Invalid move: ${error instanceof Error ? error.message : String(error)}` };
    }
  }

  get(square: Square): Piece | undefined {
    try {
      return this.chess.get(square) || undefined;
    } catch (error) {
      console.warn("Error getting piece at square:", square, error);
      return undefined;
    }
}
  /** Undo last move. Returns the undone record if any. */
  undo(): MoveRecord | null {
    if (this.history.length === 0) return null;
    
    const undone = this.chess.undo();
    if (!undone) return null;
    
    const last = this.history.pop();
    if (!last) return null;
    
    this.future.push(last);
    return last;
  }

  /** Redo previously undone move if available. */
  redo(): { ok: true; move: MoveRecord } | { ok: false; error?: string } {
    if (this.future.length === 0) return { ok: false };
    
    const next = this.future[this.future.length - 1];
    if (!next) {
        return {ok : false, error : "undefined next"};
    }

    try {
      // Re-apply via object form to guarantee exact move (including promotion)
      const moveObj: { from: string; to: string; promotion?: string } = {
        from: next.from,
        to: next.to,
      };
      // Only add promotion if it's defined
      if (next.promotion) {
        moveObj.promotion = next.promotion;
      }
      
      const applied = this.chess.move(moveObj);

      if (!applied) {
        return { ok: false, error: "Failed to redo move" };
      }

      // Rebuild record (FEN/time might differ)
      const rec: MoveRecord = {
        san: applied.san,
        uci: `${applied.from}${applied.to}${applied.promotion || ""}`,
        from: applied.from,
        to: applied.to,
        promotion: normalizePromotion(applied.promotion),
        fen: this.chess.fen(),
        ply: this.history.length + 1,
        timestamp: Date.now(),
      };

      this.history.push(rec);
      this.future.pop();
      return { ok: true, move: rec };
    } catch (error) {
      return { ok: false, error: `Failed to redo: ${error instanceof Error ? error.message : String(error)}` };
    }
  }

  /** Returns legal moves (optionally from a given square). */
  getLegalMoves(square?: Square): string[] {
    try {
      if (square) {
        return this.chess.moves({ square });
      }
      return this.chess.moves();
    } catch (error) {
      console.warn("Error getting legal moves:", error);
      return [];
    }
  }

  /** Returns detailed legal moves using chess.js Move type. */
  getLegalMovesVerbose(square?: Square): Move[] {
    try {
      if (square) {
        return this.chess.moves({ verbose: true, square });
      }
      return this.chess.moves({ verbose: true });
    } catch (error) {
      console.warn("Error getting verbose legal moves:", error);
      return [];
    }
  }

  /** Current game state snapshot. */
  getState(): GameState {
    const result = this._resultSymbol();
    const fen = this.chess.fen();
    const fenParts = fen.split(' ');
    
    return {
      fen,
      turn: this.chess.turn(),
      inCheck: this.chess.inCheck(),
      inCheckmate: this.chess.isCheckmate(),
      inStalemate: this.chess.isStalemate(),
      inThreefoldRepetition: this.chess.isThreefoldRepetition(),
      inDraw: this.chess.isDraw(),
      insufficientMaterial: this.chess.isInsufficientMaterial(),
      halfMoves: parseInt(fenParts[4] || '0', 10), // Extract from FEN
      moveNumber: parseInt(fenParts[5] || '1', 10), // Extract from FEN
      result,
    };
  }

  /** List of moves applied, each with FEN after the move. */
  getHistory(): MoveRecord[] {
    return [...this.history];
  }

  /** Timeline of positions (start position + FEN after each move). */
  getFenTimeline(): string[] {
    const fens: string[] = [];
    const tmp = new Chess();
    fens.push(tmp.fen()); // start position
    
    for (const rec of this.history) {
      try {
        const moveObj: { from: string; to: string; promotion?: string } = {
          from: rec.from,
          to: rec.to,
        };
        // Only add promotion if it's defined
        if (rec.promotion) {
          moveObj.promotion = rec.promotion;
        }
        
        const applied = tmp.move(moveObj);
        if (applied) {
          fens.push(tmp.fen());
        } else {
          console.warn("Failed to apply move in FEN timeline:", rec);
          break;
        }
      } catch (error) {
        console.warn("Error in FEN timeline generation:", error, rec);
        break;
      }
    }
    return fens;
  }

  /** Reset to initial chess position (clears history & redo). */
  reset(): void {
    this.chess.reset();
    this.history = [];
    this.future = [];
  }

  /** Load a FEN (replaces current position & clears history/redo). */
  loadFen(fen: string): void {
    try {
      this.chess.load(fen);
      this.history = [];
      this.future = [];
    } catch (error) {
      throw new Error(`Failed to load FEN: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /** Load a PGN (replaces current game & rebuilds history with FENs). */
  loadPgn(pgn: string): void {
    try {
      this.chess.loadPgn(pgn);
      this._snapshotHistoryFromEngine();
      this.future = [];
    } catch (error) {
      throw new Error(`Failed to load PGN: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /** Export PGN from current game. */
  getPgn(): string {
    try {
      return this.chess.pgn();
    } catch (error) {
      console.warn("Error getting PGN:", error);
      return "";
    }
  }

  /** Current FEN. */
  getFen(): string {
    return this.chess.fen();
  }

  /** Side to move: "w" or "b". */
  turn(): "w" | "b" {
    return this.chess.turn();
  }

  /** Private: fill our history from the engine's move list (with FEN snapshots). */
  private _snapshotHistoryFromEngine(): void {
    this.history = [];
    const tmp = new Chess();
    
    try {
      const verbose: Move[] = this.chess.history({ verbose: true });
      
      for (let i = 0; i < verbose.length; i++) {
        const m = verbose[i];
        if (!m) continue; // Skip if move is undefined
        
        const moveObj: { from: string; to: string; promotion?: string } = {
          from: m.from,
          to: m.to,
        };
        // Only add promotion if it's defined
        if (m.promotion) {
          moveObj.promotion = m.promotion;
        }
        
        const applied = tmp.move(moveObj);
        
        if (!applied) {
          console.warn("Failed to apply move during snapshot:", m);
          break;
        }
        
        this.history.push({
          san: applied.san,
          uci: `${applied.from}${applied.to}${applied.promotion || ""}`,
          from: applied.from,
          to: applied.to,
          promotion: normalizePromotion(applied.promotion),
          fen: tmp.fen(),
          ply: i + 1,
          timestamp: Date.now(),
        });
      }
    } catch (error) {
      console.warn("Error during history snapshot:", error);
      this.history = [];
    }
  }

  /** Private: simple result computation from chess.js flags. */
  private _resultSymbol(): GameState["result"] {
    try {
      if (this.chess.isCheckmate()) {
        return this.chess.turn() === "w" ? "0-1" : "1-0";
      }
      
      if (this.chess.isDraw() || this.chess.isStalemate() || this.chess.isThreefoldRepetition()) {
        return "1/2-1/2";
      }
      
      return "*";
    } catch (error) {
      console.warn("Error computing game result:", error);
      return "*";
    }
  }
}