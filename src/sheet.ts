import { address, canLand, cardName, cardText, columns, score, totalRuns } from './game.ts'
import type { Game, Position } from './game.ts'

export type Cell = {
  kind: 'stock' | 'run' | 'score' | 'card' | 'hidden' | 'empty' | 'spark'
  text?: string
  detail?: string
  label?: string
  selected?: boolean
  target?: boolean
  complete?: boolean
}
export type SheetRow = { id: string; number: number; cells: Cell[] }

const minimumRows = 10

/** Projects the tableau into grid rows: row index is card depth, column index is pile. */
export function tableauRows(game: Game, pick: Position | null, visibleRows: number): SheetRow[] {
  const rowCount = Math.max(minimumRows, visibleRows, ...game.tableau.map(pile => pile.length))
  const destinations = columns.map((_, column) => Boolean(pick && canLand(game, pick, column)))
  return Array.from({ length: rowCount }, (_, depth) => ({
    id: `row-${depth}`,
    number: depth + 2,
    cells: game.tableau.map((pile, column): Cell => {
      const card = pile[depth]
      const target = destinations[column] && depth === Math.max(0, pile.length - 1)
      const selected = pick?.column === column && pick.depth <= depth && Boolean(card)
      if (!card) return { kind: 'empty', target, label: `${address({ column, depth })}, empty${target ? ', valid destination' : ''}` }
      return {
        kind: card.faceUp ? 'card' : 'hidden',
        text: card.faceUp ? cardText(card) : '▒▒',
        label: `${address({ column, depth })}, ${card.faceUp ? cardName(card) : 'face-down card'}${selected ? ', selected' : ''}${target ? ', valid destination' : ''}`,
        selected, target,
      }
    }),
  }))
}

/** Overlays victory-cascade glyphs, keyed by `row * columns + column`, onto the tableau rows. */
export function withSparks(rows: SheetRow[], sparks: ReadonlyMap<number, string>): SheetRow[] {
  if (!sparks.size) return rows
  const updated = [...rows]
  for (const [index, text] of sparks) {
    const depth = Math.floor(index / columns.length)
    const column = index % columns.length
    if (!updated[depth]) continue
    if (updated[depth] === rows[depth]) updated[depth] = { ...rows[depth], cells: [...rows[depth].cells] }
    updated[depth].cells[column] = { kind: 'spark', text, label: 'Victory animation' }
  }
  return updated
}

/** The pinned first row: stock in A, the eight run slots in B–I, and score in J. */
export function ledgerRow(game: Game): SheetRow {
  const deals = game.stock.length / columns.length
  return {
    id: 'ledger',
    number: 1,
    cells: [
      { kind: 'stock', text: 'STOCK', detail: `${deals} deals`, label: `Stock, ${deals} deals remaining` },
      ...Array.from({ length: totalRuns }, (_, index): Cell => ({
        kind: 'run', text: game.runs[index] ? 'K–A' : '—', detail: `0${index + 1}`,
        complete: Boolean(game.runs[index]),
        label: `Run ${index + 1}, ${game.runs[index] ? 'filed' : 'not filed'}`,
      })),
      { kind: 'score', text: String(score(game)), detail: `${game.moves} moves`, label: `Score ${score(game)}, ${game.moves} moves` },
    ],
  }
}
