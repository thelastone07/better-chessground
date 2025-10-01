import React from 'react';
import {type MoveNode } from './ChessBoard1';

interface MovesTableProps {
    moves?: MoveNode[];
    currentIdx?: string;
    onMoveClick?: (moveIdx: string) => void;
    height?: string;
    width?: string;
}

interface TableRow {
    id: string; // i realise now this isn't useful
    moveNumber?: number;
    whiteMove?: string;
    whiteMoveId?: string;
    blackMove?: string;
    blackMoveId?: string;
    variationContent?: VariationPart[];
    isVariation: boolean;
    level: number;
    children?: TableRow[];
}

interface VariationPart {
    type: 'number' | 'dots' | 'space' | 'move';
    text: string;
    moveId?: string;
}

const MovesTable: React.FC<MovesTableProps> = ({ 
    moves = [], 
    currentIdx = "0-r0-0", 
    onMoveClick,
    height = '400px',
    width = '100%'
}) => {
    const generateTableRows = (movesList: MoveNode[] = [], parentPath: string = "0-r0", level: number = 0): TableRow[] => {
        const rows: TableRow[] = [];
        
        if (!movesList || !Array.isArray(movesList) || movesList.length === 0) {
            return rows;
        }

        const initial = movesList.find(move => move.idx === 0);
        const filteredMoves = movesList.filter(move => move.idx > 0);

        if (initial && initial.recs && initial.recs.length > 0) {
            // if people are dumb enough to make different moves in the first move itself
            const zeroRow : TableRow = {
                id : "0-r0-0",
                moveNumber : 0,
                children : [],
                level : 0,
                isVariation : false,
                whiteMove : "...",
                blackMove : "...",
            };
            rows.push(zeroRow);
            for (let recIdx = 0; recIdx < initial.recs.length; recIdx++) {
                const variation = initial.recs[recIdx];
                if (variation && Array.isArray(variation) && variation.length > 0) {
                    //remember levels, helpful for rendering and call this magic functions
                    const variationRows = generateVariationRows(variation, parentPath, recIdx, level + 1);
                    zeroRow.children!.push(...variationRows);
                }
            }   
        }
        
        let i = 0;
        let currentRow: TableRow | null = null;
        while (i < filteredMoves.length) {
            const move = filteredMoves[i];
            const moveId = `${parentPath}-${move.idx}`;
            const isWhite = move.move.fen.split(" ")[1] == 'b';
            const moveNumber = Math.ceil(move.idx / 2);

            if (isWhite) {
                currentRow = {
                    id: moveId,
                    moveNumber,
                    whiteMove: move.move.san,
                    whiteMoveId: moveId,
                    isVariation: false,
                    level: level,
                    children: []
                };
            } else {
                const blackMoveId = moveId;
                // handle cases where the paired white move might have variation already
                if (currentRow) {
                    currentRow.blackMove = move.move.san;
                    currentRow.blackMoveId = blackMoveId;
                } else {
                    currentRow = {
                        id: moveId,
                        moveNumber,
                        whiteMove: "...",
                        blackMove: move.move.san,
                        blackMoveId: blackMoveId,
                        isVariation: false,
                        level: level,
                        children: []
                    };
                }
            }

            const hasRecs = move.recs && move.recs.length > 0;
            if (hasRecs) {
                // 2 cases - white has variaton or white had variation
                if (isWhite && !currentRow!.blackMove) {
                    currentRow!.blackMove = '...';
                } else if (!isWhite && !currentRow!.whiteMove) {
                    currentRow!.whiteMove = '...';
                }
                rows.push(currentRow!);
                const branchingMoveId = isWhite ? currentRow!.whiteMoveId! : currentRow!.blackMoveId!;

                for (let recIdx = 0; recIdx < move.recs.length; recIdx++) {
                    const variation = move.recs[recIdx];
                    if (variation && Array.isArray(variation) && variation.length > 0) {
                        const variationRows = generateVariationRows(variation, branchingMoveId, recIdx, level + 1);
                        rows[rows.length - 1].children!.push(...variationRows);
                    }
                }
                currentRow = null;
            } else {
                if (!isWhite && currentRow) {
                    rows.push(currentRow);
                    currentRow = null;
                }
            }
            i++;
        }
        // safety net
        if (currentRow) {
            rows.push(currentRow);
        }

        return rows;
    };

    const generateVariationRows = (variation: MoveNode[], parentMoveId: string, recIdx: number, level: number): TableRow[] => {
        const rows: TableRow[] = [];
        
        if (!variation || variation.length === 0) return rows;
        // so variation is a moveNode but we shall treat it differntly how?
        // if rec exist we shall treat the main line as a rec as well. 
        // where branching happens?
        let firstBranchIdx = -1;
        for (let j = 0; j < variation.length; j++) {
            if (variation[j].recs && variation[j].recs.length > 0) {
                firstBranchIdx = j;
                break;
            }
        }

        const partsVariation = firstBranchIdx >= 0 ? variation.slice(0, firstBranchIdx + 1) : variation;
        // magic function to create how the variation till branch will look like
        const variationParts = generateVariationParts(partsVariation, parentMoveId, recIdx);
        const firstMove = variation[0];
        //goated index mechanism
        const variationId = `${parentMoveId}-r${recIdx}-${firstMove.idx}`;
        
        if (variationParts.length > 0) {
            const row: TableRow = {
                id: variationId,
                variationContent: variationParts,
                isVariation: true,
                level: level,
                children: []
            };
            rows.push(row);
            // if bbranches exist
            if (firstBranchIdx >= 0) {
                const branchingMove = variation[firstBranchIdx];
                const lastPart = variationParts[variationParts.length - 1];
                const branchingMoveId = lastPart.moveId!;

                // add the main line first 
                const nextI = firstBranchIdx + 1;
                if (nextI < variation.length) {
                    const continuation = variation.slice(nextI);
                    const continuationRows = generateVariationRows(continuation, parentMoveId, recIdx, level + 1);
                    row.children!.push(...continuationRows);
                }

                // Add nested variations
                for (let nestedRecIdx = 0; nestedRecIdx < branchingMove.recs.length; nestedRecIdx++) {
                    const nestedVariation = branchingMove.recs[nestedRecIdx];
                    if (nestedVariation && Array.isArray(nestedVariation) && nestedVariation.length > 0) {
                        const nestedRows = generateVariationRows(nestedVariation, branchingMoveId, nestedRecIdx, level + 1);
                        row.children!.push(...nestedRows);
                    }
                }

                
            }
        }

        return rows;
    };

    const generateVariationParts = (variation: MoveNode[], parentMoveId: string, recIdx: number): VariationPart[] => {
        const parts: VariationPart[] = [];
        
        if (!variation || variation.length === 0) return parts;

        for (let i = 0; i < variation.length; i++) {
            const move = variation[i];
            const moveId = `${parentMoveId}-r${recIdx}-${move.idx}`;
            const isWhite = move.move.fen.split(" ")[1] == 'b';
            const moveNum = Math.ceil(move.idx / 2);
            
            if (i === 0) {
                if (!isWhite) {
                    parts.push({ type: 'number', text: `${moveNum}` });
                    parts.push({ type: 'dots', text: '...' });
                } else {
                    parts.push({ type: 'number', text: `${moveNum}.` });
                }
            } else {
                const prevMove = variation[i - 1];
                const prevIsWhite = prevMove.move.fen.split(" ")[1] == 'b';
                
                if (isWhite && !prevIsWhite) {
                    parts.push({ type: 'space', text: ' ' });
                    parts.push({ type: 'number', text: `${moveNum}.` });
                } else if (!isWhite && prevIsWhite) {
                    parts.push({ type: 'space', text: ' ' });
                } else if (isWhite && prevIsWhite) {
                    parts.push({ type: 'space', text: ' ' });
                    parts.push({ type: 'number', text: `${moveNum}.` });
                } else if (!isWhite && !prevIsWhite) {
                    parts.push({ type: 'space', text: ' ' });
                    parts.push({ type: 'number', text: `${moveNum}` });
                    parts.push({ type: 'dots', text: '...' });
                }
            }

            parts.push({ type: 'move', text: move.move.san, moveId });
        }

        return parts;
    };

    const tableRows = generateTableRows(moves || []);

    const RenderRow: React.FC<{row: TableRow, isEven: boolean, onMoveClick: (moveIdx: string) => void, currentIdx: string}> = ({row, isEven, onMoveClick, currentIdx}) => {
        const background = row.isVariation ? 'transparent' : (isEven ? '#3a3a3a' : '#333333');
        const padding = row.isVariation ? '2px 8px' : '6px 8px';
        const borderBottom = row.isVariation ? 'none' : '1px solid #404040';

        return (
            <>
                <div 
                    key={`${row.id}`}
                    style={{ 
                        display: 'flex',
                        alignItems: 'center',
                        backgroundColor: background,
                        padding: padding,
                        borderBottom: borderBottom,
                        position: 'relative'
                    }}
                >
                    {row.level > 0 && (
                        <div
                            style={{
                                position: 'absolute',
                                left: '-20px',
                                width: '20px',
                                height: '1px',
                                background: '#666',
                                top: '50%',
                                transform: 'translateY(-50%)'
                            }}
                        />
                    )}
                    {row.isVariation ? (
                        <>
                            {/* No move number column for variations */}
                            <span style={{ minWidth: '30px' }}></span>
                            <span 
                                style={{
                                    fontSize: `${Math.max(10, 14 - row.level * 2)}px`,
                                    opacity: Math.max(0.6, 1 - (row.level - 1) * 0.1),
                                    paddingLeft: `${(row.level - 1) * 4}px`,
                                    display: 'flex',
                                    alignItems: 'center',
                                    flexWrap: 'wrap'
                                }}
                            >
                                {row.variationContent?.map((part, pidx) => (
                                    <span
                                        key={pidx}
                                        style={{
                                            color: part.type === 'move' ? (currentIdx === part.moveId ? '#000000' : '#ffffff') : '#bbb',
                                            backgroundColor: part.type === 'move' && currentIdx === part.moveId ? 'rgb(228,187,104)' : 'transparent',
                                            cursor: part.type === 'move' ? 'pointer' : 'default',
                                            padding: part.type === 'move' ? '2px 4px' : '0',
                                            borderRadius: part.type === 'move' ? '3px' : '0',
                                            whiteSpace: 'pre'
                                        }}
                                        onClick={() => part.type === 'move' && part.moveId && onMoveClick(part.moveId)}
                                    >
                                        {part.text}
                                    </span>
                                ))}
                            </span>
                        </>
                    ) : (
                        <>
                            {/* Move number */}
                            <span style={{ 
                                minWidth: '30px', 
                                color: '#bbb',
                                marginRight: '12px',
                                textAlign: 'center'
                            }}>
                                {row.moveNumber}
                            </span>

                            {/* White move */}
                            {(() => {
                                const whiteText = row.whiteMove || '';
                                const isDotDotDot = whiteText === '...';
                                const isCurrent = !isDotDotDot && currentIdx === row.whiteMoveId;
                                return (
                                    <span 
                                        style={{ 
                                            flex: 1,
                                            marginRight: '12px',
                                            cursor: isDotDotDot ? 'default' : (row.whiteMove ? 'pointer' : 'default'),
                                            color: isDotDotDot ? '#bbb' : (isCurrent ? '#000000' : '#ffffff'),
                                            backgroundColor: isCurrent ? 'rgb(228,187,104)' : 'transparent',
                                            padding: '2px 4px',
                                            borderRadius: '3px',
                                            textAlign: 'center'
                                        }}
                                        onClick={() => !isDotDotDot && row.whiteMoveId && onMoveClick(row.whiteMoveId)}
                                    >
                                        {whiteText}
                                    </span>
                                );
                            })()}

                            {/* Black move */}
                            {(() => {
                                const blackText = row.blackMove || '';
                                const isDotDotDot = blackText === '...';
                                const isCurrent = !isDotDotDot && currentIdx === row.blackMoveId;
                                return (
                                    <span 
                                        style={{ 
                                            flex: 1,
                                            cursor: isDotDotDot ? 'default' : (row.blackMove ? 'pointer' : 'default'),
                                            color: isDotDotDot ? '#bbb' : (isCurrent ? '#000000' : '#ffffff'),
                                            backgroundColor: isCurrent ? 'rgb(228,187,104)' : 'transparent',
                                            padding: '2px 4px',
                                            borderRadius: '3px',
                                            textAlign: 'center'
                                        }}
                                        onClick={() => !isDotDotDot && row.blackMoveId && onMoveClick(row.blackMoveId)}
                                    >
                                        {blackText}
                                    </span>
                                );
                            })()}
                        </>
                    )}
                </div>
                {row.children && row.children.length > 0 && (
                    <div
                        style={{
                            position: 'relative',
                            paddingLeft: '20px',
                            lineHeight:'10px',
                        }}
                    >
                        <div
                            style={{
                                position: 'absolute',
                                left: '0',
                                top: '0',
                                bottom: '9px',
                                width: '1px',
                                background: '#666'
                            }}
                        />
                        {row.children.map((child, childIndex) => (
                            <RenderRow
                                key={`${child.id}-${childIndex}`}
                                row={child}
                                isEven={isEven}
                                onMoveClick={onMoveClick}
                                currentIdx={currentIdx}
                            />
                        ))}
                    </div>
                )}
            </>
        );
    };

    const renderEmptyTable = () => (
        <div style={{
            height: height,
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#666',
            fontStyle: 'italic',
            border: '1px solid #404040',
            borderRadius: '6px'
        }}>
            No moves to display
        </div>
    );

    if (tableRows.length === 0) {
        return (
            <div 
                className="moves-table" 
                style={{ 
                    fontFamily: 'monospace', 
                    fontSize: '14px',
                    backgroundColor: '#2d2d2d',
                    color: '#ffffff',
                    padding: '15px',
                    borderRadius: '6px',
                    width: width
                }}
            >
                {renderEmptyTable()}
            </div>
        );
    }

    return (
        <div 
            className="moves-table" 
            style={{ 
                fontFamily: 'monospace', 
                fontSize: '14px',
                backgroundColor: '#2d2d2d',
                color: '#ffffff',
                padding: '0',
                borderRadius: '6px',
                minHeight: '200px',
                height: height,
                width: width,
                overflowY: 'auto',
                overflowX: 'hidden',
                border: '1px solid #404040'
            }}
        >
            {tableRows.map((row, index) => (
                <RenderRow 
                    key={`${row.id}-${index}`}
                    row={row}
                    isEven={index % 2 === 0}
                    onMoveClick={onMoveClick || (() => {})}
                    currentIdx={currentIdx}
                />
            ))}
        </div>
    );
};

export default MovesTable;