import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CellStyleModule, ClientSideRowModelModule, ModuleRegistry, PinnedRowModule, themeQuartz,
} from 'ag-grid-community'
import type { CellClickedEvent, CellKeyDownEvent, ColDef, ICellRendererParams } from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import { address, canLand, cardName, cardText, columns, hasWon, score, totalRuns } from './game.ts'
import { useCascade } from './cascade.ts'
import { activate, clearSelection, openSheet, undo } from './session.ts'
import type { SheetSession } from './session.ts'
import { TitleBar } from './components/TitleBar.tsx'
import { Toolbar } from './components/Toolbar.tsx'
import { FormulaBar } from './components/FormulaBar.tsx'
import { HowToPlay } from './components/HowToPlay.tsx'
import { SheetTabs } from './components/SheetTabs.tsx'
import type { SheetId } from './components/SheetTabs.tsx'
import { StatusBar } from './components/StatusBar.tsx'
import './App.css'

ModuleRegistry.registerModules([CellStyleModule, ClientSideRowModelModule, PinnedRowModule])

const rowHeight = 34
const headerHeight = 28
const minimumRows = 10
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
  const [activeSheet, setActiveSheet] = useState<SheetId>('game')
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

  function activateAt(column: number, rowIndex: number, pinned: boolean) {
    setFocusName(null)
    setState(current => activate(current, column, rowIndex, pinned))
  }

  function activateCell({ column, rowIndex, node }: CellClickedEvent<SheetRow> | CellKeyDownEvent<SheetRow>) {
    if (rowIndex !== null) activateAt(columns.indexOf(column.getColId()), rowIndex, node.rowPinned === 'top')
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
        <TitleBar />
        <Toolbar
          hidden={showHelp}
          canUndo={state.history.length > 0}
          preview={preview}
          onNewGame={() => reset()}
          onUndo={() => { setFocusName(null); setState(undo) }}
          onPreview={() => reset(true)}
        />
        <FormulaBar hidden={showHelp} name={focusName ?? state.name} formula={state.formula} />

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
                setState(clearSelection)
              }
            }}
          />
        </div>
        <HowToPlay hidden={!showHelp} />
        <SheetTabs active={activeSheet} preview={preview} onSelect={setActiveSheet} />
        <StatusBar
          message={showHelp ? 'Select Sheet1 to return to your game.' : state.status}
          error={!showHelp && Boolean(state.error)}
          won={won}
          runs={game.runs.length}
        />
      </section>
    </main>
  )
}

export default App
