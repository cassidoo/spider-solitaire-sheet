import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CellStyleModule, ClientSideRowModelModule, ModuleRegistry, PinnedRowModule, themeQuartz,
} from 'ag-grid-community'
import type { CellClickedEvent, CellKeyDownEvent, ColDef, ICellRendererParams } from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import { columns } from '../game.ts'
import type { Game, Position } from '../game.ts'
import { useCascade } from '../cascade.ts'
import { ledgerRow, tableauRows, withSparks } from '../sheet.ts'
import type { Cell, SheetRow } from '../sheet.ts'

ModuleRegistry.registerModules([CellStyleModule, ClientSideRowModelModule, PinnedRowModule])

const rowHeight = 34
const headerHeight = 28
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

function SheetCell(params: ICellRendererParams<SheetRow, Cell>) {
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
  cellRenderer: SheetCell,
}))

type GameGridProps = {
  hidden?: boolean
  /** The sheet tab that labels this grid when it is shown as a tab panel. */
  labelledBy?: string
  /** Changes whenever a new game or preview opens, so the grid scrolls back to A1. */
  sessionId: number
  game: Game
  pick: Position | null
  won: boolean
  onActivate: (column: number, depth: number, pinned: boolean) => void
  onFocusCell: (name: string) => void
  onCancel: () => void
}

export function GameGrid({ hidden, labelledBy, sessionId, game, pick, won, onActivate, onFocusCell, onCancel }: GameGridProps) {
  const grid = useRef<AgGridReact<SheetRow>>(null)
  const [board, setBoard] = useState<HTMLDivElement | null>(null)
  const [boardSize, setBoardSize] = useState({ height: 0, width: 0 })
  const bodyHeight = boardSize.height - headerHeight - rowHeight
  const scrollbar = boardSize.width < 510 ? 16 : 0
  const visibleRows = Math.ceil(bodyHeight / rowHeight)
  const sparks = useCascade(won, Math.max(1, Math.floor((bodyHeight - scrollbar) / rowHeight)))

  useEffect(() => {
    if (!board) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.height > 0) setBoardSize(entry.contentRect)
    })
    observer.observe(board)
    return () => observer.disconnect()
  }, [board])

  useEffect(() => {
    grid.current?.api?.ensureIndexVisible(0, 'top')
    grid.current?.api?.ensureColumnVisible('A', 'start')
  }, [sessionId, won])

  const rows = useMemo(() => tableauRows(game, pick, visibleRows), [game, pick, visibleRows])
  const animatedRows = useMemo(() => withSparks(rows, sparks), [rows, sparks])
  const topRows = useMemo(() => [ledgerRow(game)], [game])

  function activateCell({ column, rowIndex, node }: CellClickedEvent<SheetRow> | CellKeyDownEvent<SheetRow>) {
    if (rowIndex !== null) onActivate(columns.indexOf(column.getColId()), rowIndex, node.rowPinned === 'top')
  }

  return (
    <div
      className="board"
      ref={setBoard}
      id={labelledBy && 'game'}
      role={labelledBy && 'tabpanel'}
      aria-labelledby={labelledBy}
      hidden={hidden}
    >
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
          onFocusCell(`${typeof column === 'string' ? column : column.getColId()}${rowPinned === 'top' ? 1 : rowIndex + 2}`)
        }}
        onCellKeyDown={event => {
          const key = event.event
          if (!(key instanceof KeyboardEvent)) return
          if ((key.key === 'Enter' || key.key === ' ') && 'column' in event) {
            key.preventDefault()
            activateCell(event)
          }
          if (key.key === 'Escape') onCancel()
        }}
      />
    </div>
  )
}
