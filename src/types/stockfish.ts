export interface StockfishEngineOptions {
  version: 'full' | 'lite';
  depth?: number;
  time?: number;
}

export interface EngineMove {
  bestMove: string;
  evaluation?: number;
  depth: number;
  pv?: string[];
  isMate : boolean;
  mateIn : number;
}

export interface EngineAnalysis {
  move: string;
  evaluation: number;
  depth: number;
  nodes: number;
  nps: number;
  time: number;
  pv: string[];
  isMate : boolean;
  mateIn : number;
}