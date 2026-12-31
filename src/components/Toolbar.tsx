import type { ReactNode } from 'react'

type ToolbarProps = {
  hidden?: boolean
  canUndo: boolean
  preview: boolean
  onNewGame: () => void
  onUndo: () => void
  onPreview: () => void
  /** Extra controls placed after the game actions. */
  children?: ReactNode
}

export function Toolbar({ hidden, canUndo, preview, onNewGame, onUndo, onPreview, children }: ToolbarProps) {
  return (
    <div className="toolbar" hidden={hidden}>
      <button type="button" onClick={onNewGame}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12" /></svg>
        New game
      </button>
      <button type="button" disabled={!canUndo} onClick={onUndo}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 2 2 5.5 5.5 9M2 5.5h8a4 4 0 0 1 0 8H7" /></svg>
        Undo
      </button>
      <button className="preview-button" type="button" aria-pressed={preview} onClick={onPreview}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5 13 8l-9 5.5Z" /></svg>
        Pretend I won!
      </button>
      {children}
    </div>
  )
}
