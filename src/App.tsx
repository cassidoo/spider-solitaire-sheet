import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CellStyleModule, ClientSideRowModelModule, ModuleRegistry, PinnedRowModule, themeQuartz,
} from 'ag-grid-community'
import type { CellClickedEvent, CellKeyDownEvent, ColDef, ICellRendererParams } from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import {
  address, canLand, canPick, cardName, cardText, columns, hasWon, nearWin, newGame, play, score, totalRuns,
} from './game.ts'
import type { Action, Game, Position } from './game.ts'
import { useCascade } from './cascade.ts'
import './App.css'

ModuleRegistry.registerModules([CellStyleModule, ClientSideRowModelModule, PinnedRowModule])

const rowHeight = 34
const headerHeight = 28
const minimumRows = 10
const sheets = [
  { id: 'game', label: 'Sheet1' },
  { id: 'help', label: 'How to play' },
]
const theme = themeQuartz.withParams({
  backgroundColor: '#fdfdfa',
  foregroundColor: '#1b3028',
  headerBackgroundColor: '#eaf0e8',
  headerTextColor: '#4d6559',
  borderColor: '#dce5db',
  columnBorder: true,
  rowBorder: true,
  wrapperBorder: false,
  wrapperBorderRadius: 0,
  cellHorizontalPadding: 0,
  fontFamily: 'var(--mono)',
  fontSize: 13,
  spacing: 4,
})

type Cell = {
  kind: 'stock' | 'run' | 'score' | 'card' | 'hidden' | 'empty' | 'spark'
  text?: string
  detail?: string
  label?: string
  selected?: boolean
  target?: boolean
  complete?: boolean
}
type SheetRow = { id: string; number: number; cells: Cell[] }
type SheetSession = {
  game: Game
  history: Game[]
  preview: boolean
  pick: Position | null
  formula: string
  name: string
  status: string
  error?: boolean
}

function openSheet(preview = false): SheetSession {
  return {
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

function undo(state: SheetSession): SheetSession {
  const game = state.history.at(-1)
  if (!game) return state
  return {
    ...state, game, history: state.history.slice(0, -1), pick: null, error: false,
    name: 'A1', formula: '=UNDO()', status: 'Last action undone.',
  }
}

function renderCell(params: ICellRendererParams<SheetRow, Cell>) {
  const cell = params.value
  const firstColumn = params.column?.getColId() === 'A'
  return (
    <div className={`sheet-cell sheet-cell--${cell?.kind ?? 'empty'}${cell?.complete ? ' is-filed' : ''}`}>
      {firstColumn && <span className="row-number" aria-hidden="true">{params.data?.number}</span>}
      {cell?.label && <span className="sr-only">{cell.label}</span>}
      <span className="cell-text" aria-hidden={Boolean(cell?.label)}>{cell?.text}</span>
      {cell?.detail && <span className="cell-detail" aria-hidden={Boolean(cell.label)}>{cell.detail}</span>}
    </div>
  )
}

const columnDefs: ColDef<SheetRow, Cell>[] = columns.map((letter, column) => ({
  colId: letter,
  headerName: letter,
  headerClass: column === 0 ? 'first-header' : undefined,
  flex: 1,
  minWidth: column === 0 ? 80 : column === 9 ? 62 : 46,
  valueGetter: ({ data }) => data?.cells[column],
  cellClassRules: {
    'stack-selected': ({ value }) => Boolean(value?.selected),
    'valid-target': ({ value }) => Boolean(value?.target),
  },
  cellRenderer: renderCell,
}))

function App() {
  const [state, setState] = useState<SheetSession>(() => openSheet())
  const [activeSheet, setActiveSheet] = useState('game')
  const showHelp = activeSheet === 'help'
  const [focusName, setFocusName] = useState<string | null>(null)
  const [board, setBoard] = useState<HTMLDivElement | null>(null)
  const [boardSize, setBoardSize] = useState({ height: 0, width: 0 })
  const grid = useRef<AgGridReact<SheetRow>>(null)
  const { game, pick, preview } = state
  const won = hasWon(game)
  const bodyHeight = boardSize.height - headerHeight - rowHeight
  const scrollbar = boardSize.width < 510 ? 16 : 0
  const visibleRows = Math.ceil(bodyHeight / rowHeight)
  const sparks = useCascade(won, Math.max(1, Math.floor((bodyHeight - scrollbar) / rowHeight)))

  useEffect(() => {
    if (won) {
      grid.current?.api.ensureIndexVisible(0, 'top')
      grid.current?.api.ensureColumnVisible('A', 'start')
    }
  }, [won])

  useEffect(() => {
    if (!board) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.height > 0) setBoardSize(entry.contentRect)
    })
    observer.observe(board)
    return () => observer.disconnect()
  }, [board])

  const rows = useMemo<SheetRow[]>(() => {
    const rowCount = Math.max(minimumRows, visibleRows, ...game.tableau.map(pile => pile.length))
    const destinations = columns.map((_, column) => Boolean(pick && canLand(game, pick, column)))
    return Array.from({ length: rowCount }, (_, depth) => ({
      id: `row-${depth}`,
      number: depth + 2,
      cells: game.tableau.map((pile, column) => {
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
  }, [game, pick, visibleRows])

  const animatedRows = useMemo(() => {
    if (!sparks.size) return rows
    const updated = [...rows]
    for (const [index, text] of sparks) {
      const depth = Math.floor(index / columns.length)
      const column = index % columns.length
      if (updated[depth] === rows[depth]) updated[depth] = { ...rows[depth], cells: [...rows[depth].cells] }
      updated[depth].cells[column] = { kind: 'spark', text, label: 'Victory animation' }
    }
    return updated
  }, [rows, sparks])

  const topRows = useMemo<SheetRow[]>(() => [{
    id: 'ledger',
    number: 1,
    cells: [
      { kind: 'stock', text: 'STOCK', detail: `${game.stock.length / columns.length} deals`, label: `Stock, ${game.stock.length / columns.length} deals remaining` },
      ...Array.from({ length: totalRuns }, (_, index): Cell => ({
        kind: 'run', text: game.runs[index] ? 'K–A' : '—', detail: `0${index + 1}`,
        complete: Boolean(game.runs[index]),
        label: `Run ${index + 1}, ${game.runs[index] ? 'filed' : 'not filed'}`,
      })),
      { kind: 'score', text: String(score(game)), detail: `${game.moves} moves`, label: `Score ${score(game)}, ${game.moves} moves` },
    ],
  }], [game])

  function activate(column: number, rowIndex: number, pinned: boolean) {
    setFocusName(null)
    setState(current => {
      if (hasWon(current.game)) return current
      if (pinned) return column === 0 ? commit(current, { type: 'deal' }) : current
      const pick = current.pick
      const position = { column, depth: rowIndex }
      const name = address(position)
      const switching = Boolean(pick && pick.column !== column)
      if (pick && switching) {
        if (canLand(current.game, pick, column)) return commit(current, { type: 'move', from: pick, to: column })
        if (!canPick(current.game, position)) {
          return {
            ...current, pick: null, name, formula: '=CLEAR_SELECTION()', error: true,
            status: 'That column needs a card one rank higher, or no cards. Selection cleared.',
          }
        }
      } else if (pick?.depth === rowIndex) {
        return { ...current, pick: null, name, formula: '=CLEAR_SELECTION()', error: false, status: 'Selection cleared.' }
      }
      if (!canPick(current.game, position)) {
        return { ...current, pick: null, name, error: true, status: 'Choose a face-up card with a descending stack below it.' }
      }
      const last = address({ column, depth: current.game.tableau[column].length - 1 })
      return {
        ...current, pick: position, name,
        formula: `=SELECT(${name === last ? name : `${name}:${last}`})`,
        status: switching
          ? 'Selected this stack instead. Legal targets have a dashed outline.'
          : 'Choose a destination column. Legal targets have a dashed outline.',
        error: false,
      }
    })
  }

  function activateCell({ column, rowIndex, node }: CellClickedEvent<SheetRow> | CellKeyDownEvent<SheetRow>) {
    if (rowIndex !== null) activate(columns.indexOf(column.getColId()), rowIndex, node.rowPinned === 'top')
  }

  function reset(preview = false) {
    setFocusName(null)
    setState(openSheet(preview))
    grid.current?.api.ensureIndexVisible(0, 'top')
    grid.current?.api.ensureColumnVisible('A', 'start')
  }

  return (
    <main>
      <section className="workbook" aria-label="Spider Solitaire workbook">
        <header className="titlebar">
          <svg className="file-icon" viewBox="0 0 20 24" aria-hidden="true">
            <path fill="currentColor" d="M2 0h11l7 7v15a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2Z" />
            <path fill="#79ba99" d="M13 0v7h7Z" />
            <path fill="none" stroke="var(--ink)" strokeWidth="1.5" d="M4 10h12v9H4zM4 14.5h12M9 10v9" />
          </svg>
          <h1 className="filename">Q4_Final_Review_v3_FINAL.xlsx</h1>
        </header>
        <div className="toolbar" hidden={showHelp}>
          <button type="button" onClick={() => reset()}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12" /></svg>
            New game
          </button>
          <button type="button" disabled={!state.history.length} onClick={() => { setFocusName(null); setState(undo) }}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 2 2 5.5 5.5 9M2 5.5h8a4 4 0 0 1 0 8H7" /></svg>
            Undo
          </button>
          <button className="preview-button" type="button" aria-pressed={preview} onClick={() => reset(true)}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5 13 8l-9 5.5Z" /></svg>
            Pretend I won!
          </button>
        </div>
        <div className="formula-bar" aria-label="Formula bar" hidden={showHelp}>
          <span className="name-box" aria-label="Cell reference">{focusName ?? state.name}</span>
          <span className="function-mark" aria-hidden="true">ƒx</span>
          <output className="formula" aria-live="off">{state.formula}</output>
        </div>

        <div className="board" ref={setBoard} id="game" role="tabpanel" aria-labelledby="game-tab" hidden={showHelp}>
          <AgGridReact<SheetRow>
            ref={grid}
            theme={theme}
            gridId="spider-workbook"
            rowHeight={rowHeight}
            headerHeight={headerHeight}
            columnDefs={columnDefs}
            defaultColDef={{ sortable: false, resizable: false, suppressMovable: true }}
            suppressHeaderFocus
            rowData={animatedRows}
            pinnedTopRowData={topRows}
            getRowId={({ data }) => data.id}
            animateRows={false}
            suppressColumnVirtualisation
            onCellClicked={activateCell}
            onCellFocused={({ column, rowIndex, rowPinned }) => {
              if (!column || rowIndex === null) return
              setFocusName(`${typeof column === 'string' ? column : column.getColId()}${rowPinned === 'top' ? 1 : rowIndex + 2}`)
            }}
            onCellKeyDown={event => {
              const key = event.event
              if (!(key instanceof KeyboardEvent)) return
              if ((key.key === 'Enter' || key.key === ' ') && 'column' in event) {
                key.preventDefault()
                activateCell(event)
              }
              if (key.key === 'Escape') {
                setState(current => current.pick ? {
                  ...current, pick: null, formula: '=CLEAR_SELECTION()', status: 'Selection cleared.', error: false,
                } : current)
              }
            }}
          />
        </div>
        <section className="instructions" id="help" role="tabpanel" aria-labelledby="help-tab" tabIndex={0} hidden={!showHelp}>
          <h2>How to play</h2>
          <ul>
            <li>Standard rules for spider solitaire apply! Make columns of card sequences in order. King through Ace is a finished column.</li>
            <li>Click a face-up card to pick up a single card or stack, then click where you want that card or stack to go.</li>
            <li>You can also use arrow keys to move between cells, and Enter or Space to select/place cards.</li>
            <li>Click <strong>Stock</strong> to deal one card to each column.</li>
          </ul>
          <h2>About</h2>
          <p>
            This project was lovingly built by <a href="https://cassidoo.co" target="_blank" rel="noopener noreferrer">@cassidoo</a> and
            is open source on <a href="https://github.com/cassidoo/spider-solitaire-sheet" target="_blank" rel="noopener noreferrer">GitHub</a>!
          </p>
        </section>
        <div className="sheet-tabs">
          <span className="sheet-nav" aria-hidden="true">‹ &nbsp; ›</span>
          <div role="tablist" aria-label="Workbook sheets">
            {sheets.map(({ id, label }) => (
              <button
                key={id}
                id={`${id}-tab`}
                type="button"
                role="tab"
                className="sheet-tab"
                aria-controls={id}
                aria-selected={activeSheet === id}
                tabIndex={activeSheet === id ? 0 : -1}
                onClick={() => setActiveSheet(id)}
                onKeyDown={event => {
                  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
                  event.preventDefault()
                  const next = event.key === 'Home' ? 'game' : event.key === 'End' ? 'help' : showHelp ? 'game' : 'help'
                  setActiveSheet(next)
                  document.getElementById(`${next}-tab`)?.focus()
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="sheet-mode">{preview ? 'Preview' : '1 suit'}</span>
          <span className="credit">Built with AG Grid</span>
        </div>
        <div className={`status${!showHelp && state.error ? ' status--error' : ''}${won ? ' status--won' : ''}`}>
          <span className="status-light" aria-hidden="true" />
          <span role="status">{showHelp ? 'Select Sheet1 to return to your game.' : state.status}</span>
          <span className="run-count">{game.runs.length} / {totalRuns} runs filed</span>
        </div>
      </section>
    </main>
  )
}

export default App
