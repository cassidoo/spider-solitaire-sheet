import { address, canLand, canPick, cardText, hasWon, nearWin, newGame, play } from './game.ts'
import type { Action, Game, Position } from './game.ts'

export type SheetSession = {
  id: number
  game: Game
  history: Game[]
  preview: boolean
  pick: Position | null
  formula: string
  name: string
  status: string
  error?: boolean
}

let opened = 0

export function openSheet(preview = false): SheetSession {
  return {
    id: ++opened,
    game: preview ? nearWin() : newGame(),
    history: [],
    preview,
    pick: null,
    name: 'A1',
    formula: preview ? '=PREVIEW("ONE MOVE TO WIN")' : '=OPEN("Q4 FINAL REVIEW")',
    status: preview ? 'Preview: move the ace in C2 to column H.' : 'Select a face-up card to pick up a stack.',
  }
}

function formulaFor(game: Game, action: Action) {
  if (action.type === 'deal') return '=DEAL(A1, A:J)'
  const pile = game.tableau[action.from.column]
  const first = address(action.from)
  const last = address({ column: action.from.column, depth: pile.length - 1 })
  const range = first === last ? first : `${first}:${last}`
  const cards = first === last ? cardText(pile[action.from.depth]) : `${cardText(pile[action.from.depth])}..${cardText(pile[pile.length - 1])}`
  const destination = address({ column: action.to, depth: game.tableau[action.to].length })
  return `=MOVE(${range}, "${cards}", ${destination})`
}

function commit(state: SheetSession, action: Action): SheetSession {
  const result = play(state.game, action)
  if ('error' in result) return { ...state, error: true, status: result.error }
  const won = hasWon(result.game)
  const formula = formulaFor(state.game, action)
  const runText = result.collected === 1 ? 'One run filed.' : `${result.collected} runs filed.`
  return {
    ...state,
    game: result.game,
    history: [...state.history, state.game],
    pick: null,
    error: false,
    name: action.type === 'deal' ? 'A1' : address({ column: action.to, depth: state.game.tableau[action.to].length }),
    formula: result.collected ? `=FILE_RUNS(${formula.slice(1)}, ${result.collected})` : formula,
    status: won ? 'Quarter closed. All eight runs filed!' : result.collected ? runText :
      action.type === 'deal' ? 'Dealt one card to every column.' : 'Stack moved.',
  }
}

export function undo(state: SheetSession): SheetSession {
  const game = state.history.at(-1)
  if (!game) return state
  return {
    ...state, game, history: state.history.slice(0, -1), pick: null, error: false,
    name: 'A1', formula: '=UNDO()', status: 'Last action undone.',
  }
}

export function clearSelection(state: SheetSession): SheetSession {
  return state.pick
    ? { ...state, pick: null, formula: '=CLEAR_SELECTION()', status: 'Selection cleared.', error: false }
    : state
}

/** Applies a click or Enter/Space on a cell: deal from stock, pick up a stack, or place the selected stack. */
export function activate(state: SheetSession, column: number, depth: number, pinned: boolean): SheetSession {
  if (hasWon(state.game)) return state
  if (pinned) return column === 0 ? commit(state, { type: 'deal' }) : state
  const { pick, game } = state
  const position = { column, depth }
  const name = address(position)
  const switching = Boolean(pick && pick.column !== column)
  if (pick && switching) {
    if (canLand(game, pick, column)) return commit(state, { type: 'move', from: pick, to: column })
    if (!canPick(game, position)) {
      return {
        ...state, pick: null, name, formula: '=CLEAR_SELECTION()', error: true,
        status: 'That column needs a card one rank higher, or no cards. Selection cleared.',
      }
    }
  } else if (pick?.depth === depth) {
    return { ...state, pick: null, name, formula: '=CLEAR_SELECTION()', error: false, status: 'Selection cleared.' }
  }
  if (!canPick(game, position)) {
    return { ...state, pick: null, name, error: true, status: 'Choose a face-up card with a descending stack below it.' }
  }
  const last = address({ column, depth: game.tableau[column].length - 1 })
  return {
    ...state, pick: position, name,
    formula: `=SELECT(${name === last ? name : `${name}:${last}`})`,
    status: switching
      ? 'Selected this stack instead. Legal targets have a dashed outline.'
      : 'Choose a destination column. Legal targets have a dashed outline.',
    error: false,
  }
}
