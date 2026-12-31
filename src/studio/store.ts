import { useSyncExternalStore } from 'react'
import { activate, clearSelection, openSheet, undo } from '../session.ts'
import type { SheetSession } from '../session.ts'

/** One committed action, recorded when it happens so undo can pop it and the activity log stays exact. */
export type LogEntry = {
  id: string
  step: number
  action: string
  formula: string
  cell: string
}

export type GameSnapshot = {
  session: SheetSession
  focusName: string | null
  log: readonly LogEntry[]
}

/**
 * The Studio edition renders the game inside custom widgets that Studio mounts itself, so game state
 * lives in this module-level store instead of React state. Widgets, the toolbar, and the Studio data
 * sync all read the same snapshot.
 */
let snapshot: GameSnapshot = { session: openSheet(), focusName: null, log: [] }
const listeners = new Set<() => void>()

function emit(next: GameSnapshot) {
  snapshot = next
  listeners.forEach(listener => listener())
}

function actionName(formula: string) {
  if (formula.startsWith('=DEAL')) return 'Deal'
  if (formula.startsWith('=FILE_RUNS')) return 'File run'
  return 'Move'
}

function logFor(before: SheetSession, after: SheetSession, log: readonly LogEntry[]): readonly LogEntry[] {
  if (after.id !== before.id) return []
  if (after.history.length < before.history.length) return log.slice(0, after.history.length)
  if (after.history.length === before.history.length) return log
  const step = after.history.length
  return [...log, { id: `${after.id}-${step}`, step, action: actionName(after.formula), formula: after.formula, cell: after.name }]
}

function update(next: (current: SheetSession) => SheetSession, keepFocus = false) {
  const session = next(snapshot.session)
  if (session === snapshot.session) return
  emit({ session, focusName: keepFocus ? snapshot.focusName : null, log: logFor(snapshot.session, session, snapshot.log) })
}

export const game = {
  get: () => snapshot,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
  newGame: () => update(() => openSheet()),
  preview: () => update(() => openSheet(true)),
  undo: () => update(undo),
  activate: (column: number, depth: number, pinned: boolean) => update(current => activate(current, column, depth, pinned)),
  clearSelection: () => update(clearSelection, true),
  focus(name: string) {
    if (name !== snapshot.focusName) emit({ ...snapshot, focusName: name })
  },
}

export function useGame() {
  return useSyncExternalStore(game.subscribe, game.get)
}
