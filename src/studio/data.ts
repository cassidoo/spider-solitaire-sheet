import type { AgDataSourcesDefinition, AgStudioApi } from 'ag-studio'
import { columns, score } from '../game.ts'
import type { SheetRegistry } from './registry.ts'
import type { GameSnapshot } from './store.ts'
import { game } from './store.ts'

type Row = Record<string, string | number> & { id: string | number }
type Tables = Record<TableId, Row[]>
type TableId = 'scorecard' | 'activity' | 'cards'

/** Turns a game snapshot into the rows of each Studio table. */
export function tablesFor({ session, log }: GameSnapshot): Tables {
  const { game: state } = session
  return {
    scorecard: [{
      id: 'q4',
      score: score(state),
      moves: state.moves,
      runs: state.runs.length,
      dealsLeft: state.stock.length / columns.length,
    }],
    activity: log.map(entry => ({ ...entry })),
    cards: state.tableau.flatMap((pile, column) => pile.map(card => ({
      id: card.id,
      status: card.faceUp ? 'Face up' : 'Face down',
      column: columns[column],
    }))),
  }
}

export function sourcesFor(tables: Tables): AgDataSourcesDefinition<SheetRegistry> {
  return {
    sources: [
      {
        id: 'scorecard',
        name: 'Scorecard',
        transactions: 'all',
        primaryKeyField: 'id',
        data: tables.scorecard,
        fields: [
          { id: 'id', name: 'Sheet', format: 'textFormat', hide: true },
          { id: 'score', name: 'Score', format: 'integerFormat' },
          { id: 'moves', name: 'Moves', format: 'integerFormat' },
          { id: 'runs', name: 'Runs filed', format: 'integerFormat' },
          { id: 'dealsLeft', name: 'Deals left', format: 'integerFormat' },
        ],
      },
      {
        id: 'activity',
        name: 'Activity log',
        transactions: 'all',
        primaryKeyField: 'id',
        data: tables.activity,
        fields: [
          { id: 'id', name: 'Entry', format: 'textFormat', hide: true },
          { id: 'step', name: 'Step', format: 'integerFormat' },
          { id: 'action', name: 'Action', format: 'textFormat' },
          { id: 'cell', name: 'Cell', format: 'textFormat' },
          { id: 'formula', name: 'Formula', format: 'textFormat' },
        ],
      },
      {
        id: 'cards',
        name: 'Cards in play',
        transactions: 'all',
        primaryKeyField: 'id',
        data: tables.cards,
        fields: [
          { id: 'id', name: 'Card', format: 'integerFormat' },
          { id: 'status', name: 'Status', format: 'textFormat' },
          { id: 'column', name: 'Column', format: 'textFormat' },
        ],
      },
    ],
  }
}

function diff(tableId: TableId, before: Row[], after: Row[]) {
  const previous = new Map(before.map(row => [row.id, row]))
  const next = new Map(after.map(row => [row.id, row]))
  const remove = before.filter(row => !next.has(row.id)).map(row => row.id)
  const add = after.filter(row => !previous.has(row.id))
  const update = after.filter(row => {
    const old = previous.get(row.id)
    return old && Object.keys(row).some(key => row[key] !== old[key])
  })
  if (!remove.length && !add.length && !update.length) return null
  return { tableId, remove, update, add }
}

export type SyncState = { acknowledged: Tables; running: boolean }

export function syncState(tables: Tables): SyncState {
  return { acknowledged: tables, running: false }
}

/**
 * Keeps Studio's tables in step with the game. One loop per Studio instance diffs the latest snapshot
 * against the rows Studio last acknowledged and applies every changed table in one atomic transaction,
 * so quick moves are never diffed against a stale baseline. The acknowledged rows live in `state`, which
 * outlives remounts, and an in-flight loop always finishes on the newest snapshot.
 */
export function syncTables(api: AgStudioApi<SheetRegistry>, state: SyncState) {
  async function flush() {
    if (state.running) return
    state.running = true
    try {
      for (;;) {
        const target = tablesFor(game.get())
        const changes = (Object.keys(target) as TableId[])
          .map(id => diff(id, state.acknowledged[id], target[id]))
          .filter(change => change !== null)
        const engine = api.getDataEngine()
        if (!changes.length || !engine?.applyTransaction) break
        try {
          await engine.applyTransaction(changes)
        } catch (error) {
          console.error('Studio rejected a game update; reloading the tables.', error)
          api.setProperty('data', sourcesFor(target))
        }
        state.acknowledged = target
      }
    } finally {
      state.running = false
    }
  }

  void flush()
  return game.subscribe(() => void flush())
}
