import React, { useCallback, useEffect, useRef, useState } from "react";
import { Chessground } from "@lichess-org/chessground";
import '../css/chessground.base.css';
import '../css/ChessBoard.css';
import '@lichess-org/chessground/assets/chessground.brown.css';
import { type Api } from "@lichess-org/chessground/api";
import { type Config } from "@lichess-org/chessground/config";
import '@lichess-org/chessground/assets/chessground.cburnett.css';
import ChessGame from "./chessGame";
import {type Dests, type Key, type Key as chessKey } from "@lichess-org/chessground/types";
import {type Square } from "chess.js";
import { ChessEngine } from "./ChessEnginge";
import MovesTable from "./MovesTable";
import {type EngineMove } from "../types/stockfish";

export type rec = MoveNode[];

export type MoveNode = {
    parIdx : number;
    idx : number;
    recIdx : number;
    move : {
        fen : string;
        san : string;
        from? : string;
        to? : string;
    };
    recs : rec[]
};

type PromotionPiece = "q" | "r" | "b" | "n";

interface ChessBoardProps {
    fen?: string;
    orientation?: 'white' | 'black';
    size?: 'small' | 'medium' | 'large' | 'auto';
    showCoordinates?: boolean;
    highlightLastMove?: boolean;
    animation?: boolean;
    interactive?: boolean;
    className?: string;
}

type Color = "white" | "black";
type PieceType = "queen" | "rook" | "bishop" | "knight";
const pieceImages: Record<Color, Record<PieceType, string>> = {
    white: {
        queen: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0NSIgaGVpZ2h0PSI0NSI+PGcgZmlsbD0iI2ZmZiIgZmlsbC1ydWxlPSJldmVub2RkIiBzdHJva2U9IiMwMDAiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxwYXRoIGQ9Ik04IDEyYTIgMiAwIDEgMS00IDAgMiAyIDAgMSAxIDQgMHptMTYuNS00LjVhMiAyIDAgMSAxLTQgMCAyIDIgMCAxIDEgNCAwek00MSAxMmEyIDIgMCAxIDEtNCAwIDIgMiAwIDEgMSA0IDB6TTE2IDguNWEyIDIgMCAxIDEtNCAwIDIgMiAwIDEgMSA0IDB6TTMzIDlhMiAyIDAgMSAxLTQgMCAyIDIgMCAxIDEgNCAweiIvPjxwYXRoIGQ9Ik05IDI2YzguNS0xLjUgMjEtMS41IDI3IDBsMi0xMi03IDExVjExbC01LjUgMTMuNS0zLTE1LTMgMTUtNS41LTE0VjI1TDcgMTRsMiAxMnoiIHN0cm9rZS1saW5lY2FwPSJidXR0Ii8+PHBhdGggZD0iTTkgMjZjMCAyIDEuNSAyIDIuNSA0IDEgMS41IDEgMSAuNSAzLjUtMS41IDEtMS41IDIuNS0xLjUgMi41LTEuNSAxLjUuNSAyLjUuNSAyLjUgNi41IDEgMTYuNSAxIDIzIDAgMCAwIDEuNS0xIDAtMi41IDAgMCAuNS0xLjUtMS0yLjUtLjUtMi41LS41LTIgLjUtMy41IDEtMiAyLjUtMiAyLjUtNC04LjUtMS41LTE4LjUtMS41LTI3IDB6IiBzdHJva2UtbGluZWNhcD0iYnV0dCIvPjxwYXRoIGQ9Ik0xMS41IDMwYzMuNS0xIDE4LjUtMSAyMiAwTTEyIDMzLjVjNi0xIDE1LTEgMjEgMCIgZmlsbD0ibm9uZSIvPjwvZz48L3N2Zz4=',
        rook: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0NSIgaGVpZ2h0PSI0NSI+PGcgZmlsbD0iI2ZmZiIgZmlsbC1ydWxlPSJldmVub2RkIiBzdHJva2U9IiMwMDAiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxwYXRoIGQ9Ik05IDM5aDI3di0zSDl2M3ptMy0zdi00aDIxdjRIMTJ6bS0xLTIyVjloNHYyaDVWOWg1djJoNVY5aDR2NSIgc3Ryb2tlLWxpbmVjYXA9ImJ1dHQiLz48cGF0aCBkPSJNMzQgMTRsLTMgM0gxNGwtMy0zIi8+PHBhdGggZD0iTTMxIDE3djEyLjVIMTRWMTciIHN0cm9rZS1saW5lY2FwPSJidXR0IiBzdHJva2UtbGluZWpvaW49Im1pdGVyIi8+PHBhdGggZD0iTTMxIDI5LjVsMS41IDIuNWgtMjBsMS41LTIuNSIvPjxwYXRoIGQ9Ik0xMSAxNGgyMyIgZmlsbD0ibm9uZSIgc3Ryb2tlLWxpbmVqb2luPSJtaXRlciIvPjwvZz48L3N2Zz4=',
        bishop: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0NSIgaGVpZ2h0PSI0NSI+PGcgZmlsbD0ibm9uZSIgZmlsbC1ydWxlPSJldmVub2RkIiBzdHJva2U9IiMwMDAiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxnIGZpbGw9IiNmZmYiIHN0cm9rZS1saW5lY2FwPSJidXR0Ij48cGF0aCBkPSJNOSAzNmMzLjM5LS45NyAxMC4xMS40MyAxMy41LTIgMy4zOSAyLjQzIDEwLjExIDEuMDMgMTMuNSAyIDAgMCAxLjY1LjU0IDMgMi0uNjguOTctMS42NS45OS0zIC41LTMuMzktLjk3LTEwLjExLjQ2LTEzLjUtMS0zLjM5IDEuNDYtMTAuMTEuMDMtMTMuNSAxLTEuMzU0LjQ5LTIuMzIzLjQ3LTMtLjUgMS4zNTQtMS45NCAzLTIgMy0yeiIvPjxwYXRoIGQ9Ik0xNSAzMmMyLjUgMi41IDEyLjUgMi41IDE1IDAgLjUtMS41IDAtMiAwLTIgMC0yLjUtMi41LTQtMi41LTQgNS41LTEuNSA2LTExLjUtNS0xNS41LTExIDQtMTAuNSAxNC01IDE1LjUgMCAwLTIuNSAxLjUtMi41IDQgMCAwLS41LjUgMCAyeiIvPjxwYXRoIGQ9Ik0yNSA4YTIuNSAyLjUgMCAxIDEtNSAwIDIuNSAyLjUgMCAxIDEgNSAweiIvPjwvZz48cGF0aCBkPSJNMTcuNSAyNmgxME0xNSAzMGgxNW0tNy41LTE0LjV2NU0yMCAxOGg1IiBzdHJva2UtbGluZWpvaW49Im1pdGVyIi8+PC9nPjwvc3ZnPg==',
        knight: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0NSIgaGVpZ2h0PSI0NSI+PGcgZmlsbD0ibm9uZSIgZmlsbC1ydWxlPSJldmVub2RkIiBzdHJva2U9IiMwMDAiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxwYXRoIGQ9Ik0yMiAxMGMxMC41IDEgMTYuNSA4IDE2IDI5SDE1YzAtOSAxMC02LjUgOC0yMSIgZmlsbD0iI2ZmZiIvPjxwYXRoIGQ9Ik0yNCAxOGMuMzggMi45MS01LjU1IDcuMzctOCA5LTMgMi0yLjgyIDQuMzQtNSA0LTEuMDQyLS45NCAxLjQxLTMuMDQgMC0zLTEgMCAuMTkgMS4yMy0xIDItMSAwLTQuMDAzIDEtNC00IDAtMiA2LTEyIDYtMTJzMS44OS0xLjkgMi0zLjVjLS43My0uOTk0LS41LTItLjUtMyAxLTEgMyAyLjUgMyAyLjVoMnMuNzgtMS45OTIgMi41LTNjMSAwIDEgMyAxIDMiIGZpbGw9IiNmZmYiLz48cGF0aCBkPSJNOS41IDI1LjVhLjUuNSAwIDEgMS0xIDAgLjUuNSAwIDEgMSAxIDB6bTUuNDMzLTkuNzVhLjUgMS41IDMwIDEgMS0uODY2LS41LjUgMS41IDMwIDEgMSAuODY2LjV6IiBmaWxsPSIjMDAwIi8+PC9nPjwvc3ZnPg=='
    },
    black: {
        queen: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0NSIgaGVpZ2h0PSI0NSI+PGcgZmlsbC1ydWxlPSJldmVub2RkIiBzdHJva2U9IiMwMDAiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxnIHN0cm9rZT0ibm9uZSI+PGNpcmNsZSBjeD0iNiIgY3k9IjEyIiByPSIyLjc1Ii8+PGNpcmNsZSBjeD0iMTQiIGN5PSI5IiByPSIyLjc1Ii8+PGNpcmNsZSBjeD0iMjIuNSIgY3k9IjgiIHI9IjIuNzUiLz48Y2lyY2xlIGN4PSIzMSIgY3k9IjkiIHI9IjIuNzUiLz48Y2lyY2xlIGN4PSIzOSIgY3k9IjEyIiByPSIyLjc1Ii8+PC9nPjxwYXRoIGQ9Ik05IDI2YzguNS0xLjUgMjEtMS41IDI3IDBsMi41LTEyLjVMMzEgMjVsLS4zLTE0LjEtNS4yIDEzLjYtMy0xNC41LTMgMTQuNS01LjItMTMuNkwxNCAyNSA2LjUgMTMuNSA5IDI2eiIgc3Ryb2tlLWxpbmVjYXA9ImJ1dHQiLz48cGF0aCBkPSJNOSAyNmMwIDIgMS41IDIgMi41IDQgMSAxLjUgMSAxIC41IDMuNS0xLjUgMS0xLjUgMi41LTEuNSAyLjUtMS41IDEuNS41IDIuNS41IDIuNSA2LjUgMSAxNi41IDEgMjMgMCAwIDAgMS41LTEgMC0yLjUgMCAwIC41LTEuNS0xLTIuNS0uNS0yLjUtLjUtMiAuNS0zLjUgMS0yIDIuNS0yIDIuNS00LTguNS0xLjUtMTguNS0xLjUtMjcgMHoiIHN0cm9rZS1saW5lY2FwPSJidXR0Ii8+PHBhdGggZD0iTTExIDM4LjVhMzUgMzUgMSAwIDAgMjMgMCIgZmlsbD0ibm9uZSIgc3Ryb2tlLWxpbmVjYXA9ImJ1dHQiLz48cGF0aCBkPSJNMTEgMjlhMzUgMzUgMSAwIDEgMjMgMG0tMjEuNSAyLjVoMjBtLTIxIDNhMzUgMzUgMSAwIDAgMjIgMG0tMjMgM2EzNSAzNSAxIDAgMCAyNCAwIiBmaWxsPSJub25lIiBzdHJva2U9IiNlY2VjZWMiLz48L2c+PC9zdmc+',
        rook: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0NSIgaGVpZ2h0PSI0NSI+PGcgZmlsbC1ydWxlPSJldmVub2RkIiBzdHJva2U9IiMwMDAiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxwYXRoIGQ9Ik05IDM5aDI3di0zSDl2M3ptMy41LTdsMS41LTIuNWgxN2wxLjUgMi41aC0yMHptLS41IDR2LTRoMjF2NEgxMnoiIHN0cm9rZS1saW5lY2FwPSJidXR0Ii8+PHBhdGggZD0iTTE0IDI5LjV2LTEzaDE3djEzSDE0eiIgc3Ryb2tlLWxpbmVjYXA9ImJ1dHQiIHN0cm9rZS1saW5lam9pbj0ibWl0ZXIiLz48cGF0aCBkPSJNMTQgMTYuNUwxMSAxNGgyM2wtMyAyLjVIMTR6TTExIDE0VjloNHYyaDVWOWg1djJoNVY5aDR2NUgxMXoiIHN0cm9rZS1saW5lY2FwPSJidXR0Ii8+PHBhdGggZD0iTTEyIDM1LjVoMjFtLTIwLTRoMTltLTE4LTJoMTdtLTE3LTEzaDE3TTExIDE0aDIzIiBmaWxsPSJub25lIiBzdHJva2U9IiNlY2VjZWMiIHN0cm9rZS13aWR0aD0iMSIgc3Ryb2tlLWxpbmVqb2luPSJtaXRlciIvPjwvZz48L3N2Zz4=',
        bishop: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0NSIgaGVpZ2h0PSI0NSI+PGcgZmlsbD0ibm9uZSIgZmlsbC1ydWxlPSJldmVub2RkIiBzdHJva2U9IiMwMDAiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxnIGZpbGw9IiMwMDAiIHN0cm9rZS1saW5lY2FwPSJidXR0Ij48cGF0aCBkPSJNOSAzNmMzLjM5LS45NyAxMC4xMS40MyAxMy41LTIgMy4zOSAyLjQzIDEwLjExIDEuMDMgMTMuNSAyIDAgMCAxLjY1LjU0IDMgMi0uNjguOTctMS42NS45OS0zIC41LTMuMzktLjk3LTEwLjExLjQ2LTEzLjUtMS0zLjM5IDEuNDYtMTAuMTEuMDMtMTMuNSAxLTEuMzU0LjQ5LTIuMzIzLjQ3LTMtLjUgMS4zNTQtMS45NCAzLTIgMy0yeiIvPjxwYXRoIGQ9Ik0xNSAzMmMyLjUgMi41IDEyLjUgMi41IDE1IDAgLjUtMS41IDAtMiAwLTIgMC0yLjUtMi41LTQtMi41LTQgNS41LTEuNSA2LTExLjUtNS0xNS41LTExIDQtMTAuNSAxNC01IDE1LjUgMCAwLTIuNSAxLjUtMi41IDQgMCAwLS41LjUgMCAyeiIvPjxwYXRoIGQ9Ik0yNSA4YTIuNSAyLjUgMCAxIDEtNSAwIDIuNSAyLjUgMCAxIDEgNSAweiIvPjwvZz48cGF0aCBkPSJNMTcuNSAyNmgxME0xNSAzMGgxNW0tNy41LTE0LjV2NU0yMCAxOGg1IiBzdHJva2U9IiNlY2VjZWMiIHN0cm9rZS1saW5lam9pbj0ibWl0ZXIiLz48L2c+PC9zdmc+',
        knight: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0NSIgaGVpZ2h0PSI0NSI+PGcgZmlsbD0ibm9uZSIgZmlsbC1ydWxlPSJldmVub2RkIiBzdHJva2U9IiMwMDAiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxwYXRoIGQ9Ik0yMiAxMGMxMC41IDEgMTYuNSA4IDE2IDI5SDE1YzAtOSAxMC02LjUgOC0yMSIgZmlsbD0iIzAwMCIvPjxwYXRoIGQ9Ik0yNCAxOGMuMzggMi45MS01LjU1IDcuMzctOCA5LTMgMi0yLjgyIDQuMzQtNSA0LTEuMDQyLS45NCAxLjQxLTMuMDQgMC0zLTEgMCAuMTkgMS4yMy0xIDItMSAwLTQuMDAzIDEtNC00IDAtMiA2LTEyIDYtMTJzMS44OS0xLjkgMi0zLjVjLS43My0uOTk0LS41LTItLjUtMyAxLTEgMyAyLjUgMyAyLjVoMnMuNzgtMS45OTIgMi41LTNjMSAwIDEgMyAxIDMiIGZpbGw9IiMwMDAiLz48cGF0aCBkPSJNOS41IDI1LjVhLjUuNSAwIDEgMS0xIDAgLjUuNSAwIDEgMSAxIDB6bTUuNDMzLTkuNzVhLjUgMS41IDMwIDEgMS0uODY2LS41LjUgMS41IDMwIDEgMSAuODY2LjV6IiBmaWxsPSIjZWNlY2VjIiBzdHJva2U9IiNlY2VjZWMiLz48cGF0aCBkPSJNMjQuNTUgMTAuNGwtLjQ1IDEuNDUuNS4xNWMzLjE1IDEgNS42NSAyLjQ5IDcuOSA2Ljc1UzM1Ljc1IDI5LjA2IDM1LjI1IDM5bC0uMDUuNWgyLjI1bC4wNS0uNWMuNS0xMC4wNi0uODgtMTYuODUtMy4yNS0yMS4zNC0yLjM3LTQuNDktNS43OS02LjY0LTkuMTktNy4xNmwtLjUxLS4xeiIgZmlsbD0iI2VjZWNlYyIgc3Ryb2tlPSJub25lIi8+PC9nPjwvc3ZnPg=='
    }
};

const ChessBoard1: React.FC<ChessBoardProps> = ({
    fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    orientation = 'white',
    showCoordinates = true,
    animation = true,
    interactive = true,
}) => {
    const boardRef = useRef<HTMLDivElement>(null);
    const chessgroundRef = useRef<Api | null>(null);
    const [isLoaded, setIsLoaded] = useState(false);
    const [cfen, setcFen] = useState(fen);
    const movesListRef = useRef<MoveNode[]>([]);
    const game = new ChessGame();
    const [idx, setIdx] = useState("0-r0-0");
    const [san, setSan] = useState("");
    const [buttonPressed, setButtonPressed] = useState(false)
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [bestMove, setBestMove] = useState<EngineMove|null>(null);

    const addMove = () => {
    let movesList = movesListRef.current;
    
    game.loadFen(cfen);

    if (movesList.length === 0) {
        const curmove: MoveNode = {
        move: {
            fen: cfen,
            san: san,
            from : from,
            to : to,
        },
        recs: [],
        idx: 0,       
        parIdx: 0,
        recIdx : 0,
        };

        movesList.push(curmove);
        setIdx(curmove.parIdx + "-r" + curmove.recIdx + "-" + curmove.idx);
        return;
    }
    const indices = idx.split("-");

    let currentList = movesList;
    let currentNode : MoveNode | undefined;

    for (let i = 2; i < indices.length; i++) {
        const token = indices[i];
        if (token.startsWith("r")) {
            const r = Number(token.slice(1));
            if(currentNode) {
                currentList = currentNode.recs[r];
            }
        } else {
            const j = Number(token);
            currentNode = currentList.find((n)=> n.idx == j);
        }

    }
    // console.log(currentNode);
    // console.log([...currentList]);
    if (currentNode) {
        if (currentNode.move.fen === cfen) return;
        let newNode : MoveNode = {
            move : {
                fen : cfen,
                san : san,
                from : from,
                to : to,
            },
            recs : [],
            idx : 0,
            parIdx : 0,
            recIdx : 0,
        }
        // check if this a case of recursion or just adding 
        if (currentList.length === currentList.indexOf(currentNode)+1) {
            // last node 
            console.log('triggering end of list');
            newNode.idx = currentNode.idx + 1;
            newNode.parIdx = currentNode.parIdx;
            newNode.recIdx = currentNode.recIdx;
            indices[indices.length-1] = newNode.idx.toString();
            currentList.push(newNode);
            setIdx(indices.join("-"));
        } else {
            let nextNode = currentList[currentList.indexOf(currentNode)+1];
            // console.log('nextnode : ', nextNode);
            if (nextNode.move.fen === cfen) {
                indices[indices.length-1] = nextNode.idx.toString();
                setIdx(indices.join("-"));
                return;
            }
            for (let i = 0; i < currentNode.recs.length; i++) {
                nextNode = currentNode.recs[i][0];
                if (nextNode.move.fen == cfen) {
                    const newIdx = `-r${i}-${nextNode.idx}`;
                    setIdx(indices.join("-") + newIdx);
                    return;
                }
            }
            newNode.idx = currentNode.idx + 1;
            newNode.parIdx = currentNode.idx;
            let recLength = currentNode.recs.length;
            newNode.recIdx = recLength;
            currentNode.recs.push([]);
            currentNode.recs[recLength].push(newNode);
            const newIdx = `-r${recLength}-${newNode.idx}`;
            setIdx(indices.join("-") + newIdx);
            console.log('triggering recurssion');
        }
        console.log(movesListRef.current);
    }
};

const handleMove = async (orig: string, dest: string) => {
    const currentBoardFen = (chessgroundRef.current?.state as any).fen;
    if (!currentBoardFen) {
        console.error('Could not get current board FEN');
        return;
    }
    console.log('Using board FEN:', currentBoardFen);
    const currentGame = new ChessGame();
    currentGame.loadFen(currentBoardFen);
    const piece = currentGame.get(orig as Square);
    const promotionRank = currentGame.turn() === "w" ? "8" : "1";
    let moveRecord;
    if ((piece && piece['type'] === "p") && (dest[1] === promotionRank) && orig[1] === (currentGame.turn() === "w" ? "7" : "2")) {
        const chessboard = document.querySelector('.chess-board');
        const cgContainer = chessboard!.querySelector('cg-container');
        const squareSizePct = 12.5;  // 100% / 
        const file = dest[0];
        const fileIndex = 'abcdefgh'.indexOf(file);
        const xPct = fileIndex * squareSizePct;
        const rank = dest[1];
        const color = (rank === '8') ? 'white' : 'black'; 
        const isWhite = color === 'white';
        const rankNum = parseInt(rank);
        const startYPct = (8 - rankNum) * squareSizePct;
        const topPct = isWhite ? 0 : startYPct - (3 * squareSizePct);
       
        const overlay = document.createElement('div');
        overlay.style.position = 'absolute';
        overlay.style.top = '0';
        overlay.style.left = '0';
        overlay.style.width = '100%';
        overlay.style.height = '100%';
        overlay.style.backdropFilter = 'blur(1px)';
        overlay.style.background = 'rgba(0,0,0,0.2)';
        overlay.style.zIndex = '999';
        cgContainer!.appendChild(overlay);
       
        // Create a container div for the promotion pieces
        const promotionContainer = document.createElement('div');
        promotionContainer.style.position = 'absolute';
        promotionContainer.style.left = `${xPct}%`;
        promotionContainer.style.top = `${topPct}%`;
        promotionContainer.style.width = `${squareSizePct}%`;
        promotionContainer.style.height = `${squareSizePct * 4}%`;  // Height for 4 pieces
        promotionContainer.style.zIndex = '1000';
        promotionContainer.style.display = 'flex';
        promotionContainer.style.flexDirection = isWhite ? 'column' : 'column-reverse';
        // Create 4 divs inside the container
        const pieceTypes = ['queen', 'rook', 'bishop', 'knight'];
        const promotionValues = ['q', 'r', 'b', 'n'];
        // To make it asynchronous, use a Promise to wait for selection
        const getPromotion = new Promise((resolve) => {
            const pieces : any = [];
            pieceTypes.forEach((type, i) => {
                const pieceElem = document.createElement('div');
                pieceElem.style.width = '100%';
                pieceElem.style.height = `25%`;
                pieceElem.style.background = `url(${pieceImages[color as Color][type as PieceType]}) no-repeat center / 80% 80%, linear-gradient(to bottom, #ffffff, #cccccc)`;
                pieceElem.style.backgroundSize = '80% 80%, cover';
                pieceElem.style.borderRadius = '50%';
                pieceElem.style.boxShadow = '0 4px 8px 0 rgba(0, 0, 0, 0.2)';
                pieceElem.style.cursor = 'pointer';
                pieceElem.style.transition = 'transform 0.2s ease-in-out';
                // Attach hover events
                pieceElem.addEventListener('mouseenter', () => {
                    pieceElem.style.transform = 'scale(1.1)';
                });
                pieceElem.addEventListener('mouseleave', () => {
                    pieceElem.style.transform = 'scale(1)';
                });
                // Attach clickable event
                pieceElem.addEventListener('click', () => {
                    const selected = promotionValues[i];
                    // Clean up
                    promotionContainer.remove();     
                    overlay.remove();
                    resolve(selected);
                });
                promotionContainer.appendChild(pieceElem);
                pieces.push(pieceElem);
            });
        });
        // Append the container to cg-container
        cgContainer!.appendChild(promotionContainer);
        const promotionPiece = await getPromotion;
        moveRecord = currentGame.move({ from: orig, to: dest, promotion: promotionPiece as PromotionPiece });
    } else {
        moveRecord = currentGame.move({ from: orig, to: dest });
    }
    console.log('Move handler');
    console.log(moveRecord);
    if (moveRecord.ok) {
        setSan(moveRecord.move.san);
        setFrom(moveRecord.move.from);
        setTo(moveRecord.move.to);
        setcFen(currentGame.getFen());
    }
};
    const getMoves = (game : ChessGame) : Dests => {
        const moves : Dests = new Map();
        for (let i = 0; i < 8; i++) {
        for (let j = 1; j <= 8; j++) {
            
            const square = String.fromCharCode(97 + i) + j as Square;
            const legalMoves = game.getLegalMoves(square).map(m => {
                if (m === "O-O") {
                    return (game.turn() === "w" ? "g1" : "g8") as chessKey;
                }
                if (m === "O-O-O") {
                    return (game.turn() === "w" ? "c1" : "c8") as chessKey;
                }
                const cleaned = m.replace(/[+#]/g, "").replace(/=[QRNB]/, "");
                return cleaned.slice(-2) as chessKey;
            });
            if (legalMoves.length > 0) {
                moves.set(square as chessKey, legalMoves);
            }
            
        }
        }
        return moves;
    };
    useEffect(() => {
        if (boardRef.current && !chessgroundRef.current) {
            game.loadFen(cfen);
            const turnColor = game.turn() === 'w' ? 'white' : 'black';
            const config: Config = {
                fen: cfen,
                orientation: orientation,
                turnColor: turnColor,
                coordinates: showCoordinates,
                coordinatesOnSquares : false,
                autoCastle : true,
                check : game.getState().inCheck,
                drawable: {
                    enabled: interactive,
                    visible: interactive,
                    defaultSnapToValidMove: true,
                },
                movable: {
                    free: false,
                    color: interactive ? turnColor : undefined,
                    dests : getMoves(game),
                    rookCastle: true,
                },
                
                animation: {
                    enabled: animation,
                    duration: 200,
                },
                highlight: {
                    lastMove: false,
                    check: true
                },
                events: {
                    change: () => {
                        
                    },
                    move: handleMove
                }
            };

            try {
                chessgroundRef.current = Chessground(boardRef.current, config);
                setIsLoaded(true);
            } catch (error) {
                console.error('Error initializing Chessground:', error);
            }
        }

        // Cleanup function
        return () => {
            if (chessgroundRef.current) {
                try {
                    chessgroundRef.current.destroy();
                } catch (error) {
                    console.error('Error destroying chessground:', error);
                }
                chessgroundRef.current = null;
                setIsLoaded(false);
            }
        };
    }, []); // Empty dependency array - only run once

    useEffect(() => {
        if (isLoaded && movesListRef.current.length === 0) {
            addMove();
        }
    }, [isLoaded]);

    // Update FEN when prop changes
    useEffect(() => {
        if (chessgroundRef.current && isLoaded) {
            game.loadFen(cfen);
            const state = game.getState();
            const turnColor = game.turn() === 'w' ? 'white' : 'black';
            if(!buttonPressed)  addMove();
            if (state.inCheckmate) console.log('Checkmate');
            if (state.inThreefoldRepetition) console.log('Draw by repition');
            if (state.insufficientMaterial) console.log('Draw by insufficient material');
            if (state.inDraw) console.log('Draw');
            try {
                chessgroundRef.current.set({
                    fen: cfen,
                    turnColor: turnColor,
                    check : state.inCheck,
                    movable : {
                        color: turnColor,
                        dests : getMoves(game)
                    },
                    highlight: {
                        lastMove : cfen == movesListRef.current[0].move.fen ? false : true,
                    },
                    lastMove : [from as Key, to as Key],
                });
            } catch (error) {
                console.error('Error setting FEN:', error);
            }
            setButtonPressed(false);
        }
    }, [cfen, isLoaded]);

    // Update orientation when prop changes
    useEffect(() => {
        if (chessgroundRef.current && isLoaded) {
            try {
                chessgroundRef.current.set({
                    orientation: orientation
                });
            } catch (error) {
                console.error('Error setting orientation:', error);
            }
        }
    }, [orientation, isLoaded]);

    // Handle window resize for responsiveness
    useEffect(() => {
        const handleResize = () => {
            if (chessgroundRef.current) {
                // Force redraw on resize
                setTimeout(() => {
                    chessgroundRef.current?.redrawAll();
                }, 100);
            }
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [isLoaded]);


    const getFen = () : string => {
        let currentList = movesListRef.current;
        let currentNode : MoveNode | undefined;
        const indices = idx.split("-");
        
        for (let i = 2; i < indices.length; i++) {
            const token = indices[i];
            
            if (token.startsWith("r")) {
                const r = Number(token.slice(1));
                if(currentNode) {
                    currentList = currentNode.recs[r];
                }
            } else {
                const j = Number(token);
                currentNode = currentList.find((n)=> n.idx == j);
            }
        }
        
        if (currentNode) {
            setFrom(currentNode.move.from!);
            setTo(currentNode.move.to!);
            return currentNode.move.fen;
        }
        
        return cfen;
    };

    useEffect(() => {
        if (buttonPressed)
        setcFen(getFen());
        // console.log("idx changed:", idx);
    }, [idx]);

    const getCurrentInfo = () => {
        const indices = idx.split("-");
        let currentList: MoveNode[] = movesListRef.current;
        let currentNode: MoveNode | undefined = undefined;
        for (let i = 2; i < indices.length; i++) {
            const token = indices[i];
            if (token.startsWith("r")) {
                const r = Number(token.slice(1));
                if (currentNode) {
                    currentList = currentNode.recs[r];
                }
            } else {
                const j = Number(token);
                currentNode = currentList.find((n) => n.idx === j);
            }
        }
        const currentIndex = currentList.indexOf(currentNode!);
        return { currentList, currentNode, currentIndex };
    };

    const goFirst = useCallback(() => {
    setButtonPressed(true);
    setIdx("0-r0-0");
    }, []);

    const goLast = useCallback(() => {
    setButtonPressed(true);
    const { currentIndex, currentList } = getCurrentInfo();
    if (currentIndex === currentList.length - 1) return;
    const indices = idx.split("-");
    indices[indices.length - 1] = currentList[currentList.length - 1].idx.toString();
    setIdx(indices.join("-"));
    }, [idx]);

    const goPrev = useCallback(() => {
    if (idx === "0-r0-0") return;

    let currentList = movesListRef.current;
    let currentNode : MoveNode | undefined;
    const indices = idx.split("-");

    for (let i = 2; i < indices.length; i++) {
        const token = indices[i];
        if (token.startsWith("r")) {
        const r = Number(token.slice(1));
        if(currentNode) {
            currentList = currentNode.recs[r];
        }
        } else {
        const j = Number(token);
        currentNode = currentList.find((n)=> n.idx == j);
        }
    }
    setButtonPressed(true);

    if (currentNode) {
        const currentIndex = currentList.indexOf(currentNode);
        if (currentIndex === 0 && currentNode.parIdx != 0) {
        // go to its parent
        setIdx(indices.slice(0,-2).join("-"));
        }
        else if (currentIndex > 0){
        const prevNode = currentList[currentIndex-1];
        indices[indices.length-1] = prevNode.idx.toString();
        setIdx(indices.join("-"));
        }
    }
    }, [idx]);

    const goNext = useCallback(() => {
        let { currentIndex, currentList } = getCurrentInfo();
        if (currentIndex === currentList.length - 1) return;

        let currentNode : MoveNode | undefined;
        const indices = idx.split("-");

        for (let i = 2; i < indices.length; i++) {
            const token = indices[i];
            if (token.startsWith("r")) {
                const r = Number(token.slice(1));
                if(currentNode) {
                    currentList = currentNode.recs[r];
                }
            } else {
                const j = Number(token);
                currentNode = currentList.find((n)=> n.idx == j);
            }
        }
        setButtonPressed(true);

        if (currentNode) {
            const currentIndex = currentList.indexOf(currentNode);
            if (currentIndex < currentList.length - 1) {
            const nextNode = currentList[currentIndex+1];
            indices[indices.length-1] = nextNode.idx.toString();
            setIdx(indices.join("-"));
            }
        }
    }, [idx]);

    const handleMoveClick = (moveIdx: string) => {
        if (moveIdx == idx) return;
        console.log(moveIdx);
        setButtonPressed(true);
        setIdx(moveIdx);
    };

    const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === "ArrowRight") {
        goNext();
    } else if (e.key === "ArrowLeft") {
        goPrev();
    }
    }, [goNext, goPrev]);

    useEffect(() => {
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [handleKeyDown]);

    const handleWheel = useCallback((e: WheelEvent) => {
        if (e.deltaY > 0) {
            goNext();
        } else if (e.deltaY < 0) {
            goPrev();
        }
        e.preventDefault();
    }, [goNext, goPrev]);

    useEffect(() => {
        const board = boardRef.current;
        if (board) {
            board.addEventListener('wheel', handleWheel, { passive: false });
        }
        return () => {
            if (board) {
                board.removeEventListener('wheel', handleWheel);
            }
        };
    }, [handleWheel]);

    const atFirst = idx === "0-r0-0";
    const atLast = (() => {
        const { currentIndex, currentList } = getCurrentInfo();
        return currentIndex === currentList.length - 1;
    })();

    //adding code to draw the best move on the board
    const onPvUpdate  = (move : EngineMove | null) => {
        setBestMove(move);
    }

    useEffect(() => {
    if (chessgroundRef.current && isLoaded) {
        try {
            if (bestMove) {
                const from = bestMove.bestMove.slice(0, 2);
                const to = bestMove.bestMove.slice(2, 4);

                chessgroundRef.current.set({
                    drawable: {
                        enabled: true,
                        autoShapes: [
                            {
                                orig: from as Key,
                                dest: to as Key,
                                brush: "green",
                            },
                        ],
                    },
                });
            } else {
                chessgroundRef.current.set({
                    drawable: {
                        enabled: true,
                        autoShapes: [],
                    },
                });
            }
        } catch (err) {
            console.error("Error while drawing/clearing best move:", err);
        }
    }
    }, [bestMove, isLoaded]);


    return (
    <div className="cboard">
        <div className="cboard-container-right">
        <div className="cboard-container-right-top">
    <div className="chess-engine"><ChessEngine currentFen={cfen} onPvUpdate={onPvUpdate} width="40vw"></ChessEngine></div>   
    </div>
   
    <div className="cboard-container-right-bottom">
        <div className="moves-container">
         <MovesTable moves={movesListRef.current} currentIdx={idx} onMoveClick={handleMoveClick} width="40vw"></MovesTable>
        </div>
    <div className="buttons-container">
    <button disabled={atFirst} onClick={goFirst}>
        <div className="icon">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M6 4C6.55228 4 7 4.44772 7 5V19C7 19.5523 6.55228 20 6 20C5.44772 20 5 19.5523 5 19V5C5 4.44772 5.44772 4 6 4Z" fill="rgb(228,187,104)"/>
                <path d="M8.29289 11.2929C7.90237 11.6834 7.90237 12.3166 8.29289 12.7071L17.2929 20.7071C17.9229 21.3371 19 20.8909 19 19.9999V4C19 3.10914 17.9229 2.66294 17.2929 3.29289L8.29289 11.2929Z" fill="rgb(228,187,104)"/>
            </svg>
        </div>
    </button>
    <button disabled={atFirst} onClick={goPrev}>
         <div className="icon">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M11.7071 6.29289C12.0976 6.68342 12.0976 7.31658 11.7071 7.70711L7.41421 12L11.7071 16.2929C12.0976 16.6834 12.0976 17.3166 11.7071 17.7071C11.3166 18.0976 10.6834 18.0976 10.2929 17.7071L5.29289 12.7071C4.90237 12.3166 4.90237 11.6834 5.29289 11.2929L10.2929 6.29289C10.6834 5.90237 11.3166 5.90237 11.7071 6.29289Z" fill="rgb(228,187,104)"/>
                <path d="M18.7071 6.29289C19.0976 6.68342 19.0976 7.31658 18.7071 7.70711L14.4142 12L18.7071 16.2929C19.0976 16.6834 19.0976 17.3166 18.7071 17.7071C18.3166 18.0976 17.6834 18.0976 17.2929 17.7071L12.2929 12.7071C11.9024 12.3166 11.9024 11.6834 12.2929 11.2929L17.2929 6.29289C17.6834 5.90237 18.3166 5.90237 18.7071 6.29289Z" fill="rgb(228,187,104)"/>
            </svg>
        </div>
    </button>
    <button disabled={atLast} onClick={goNext}>
        <div className="icon">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12.2929 6.29289C11.9024 6.68342 11.9024 7.31658 12.2929 7.70711L16.5858 12L12.2929 16.2929C11.9024 16.6834 11.9024 17.3166 12.2929 17.7071C12.6834 18.0976 13.3166 18.0976 13.7071 17.7071L18.7071 12.7071C19.0976 12.3166 19.0976 11.6834 18.7071 11.2929L13.7071 6.29289C13.3166 5.90237 12.6834 5.90237 12.2929 6.29289Z" fill="rgb(228,187,104)"/>
                <path d="M5.29289 6.29289C4.90237 6.68342 4.90237 7.31658 5.29289 7.70711L9.58579 12L5.29289 16.2929C4.90237 16.6834 4.90237 17.3166 5.29289 17.7071C5.68342 18.0976 6.31658 18.0976 6.70711 17.7071L11.7071 12.7071C12.0976 12.3166 12.0976 11.6834 11.7071 11.2929L6.70711 6.29289C6.31658 5.90237 5.68342 5.90237 5.29289 6.29289Z" fill="rgb(228,187,104)"/>
            </svg>
        </div>
    </button>
    <button disabled={atLast} onClick={goLast}>
        <div className="icon">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M18 4C18.5523 4 19 4.44772 19 5V19C19 19.5523 18.5523 20 18 20C17.4477 20 17 19.5523 17 19V5C17 4.44772 17.4477 4 18 4Z" fill="rgb(228,187,104)"/>
                <path d="M15.7071 11.2929C16.0976 11.6834 16.0976 12.3166 15.7071 12.7071L6.70711 20.7071C6.07714 21.3371 5 20.8909 5 19.9999V4C5 3.10914 6.07714 2.66294 6.70711 3.29289L15.7071 11.2929Z" fill="rgb(228,187,104)"/>
            </svg>
        </div>
    </button>
    </div>
    </div>
</div>

         <div className="main-board cboard-container-left">    
        <div
            ref={boardRef}
            className="chess-board"
        />
            
        
        </div>

    </div>
    );
};

export default ChessBoard1;