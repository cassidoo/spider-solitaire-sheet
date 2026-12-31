import { useState } from 'react'
import { hasWon } from './game.ts'
import { activate, clearSelection, openSheet, undo } from './session.ts'
import type { SheetSession } from './session.ts'
import { TitleBar } from './components/TitleBar.tsx'
import { Toolbar } from './components/Toolbar.tsx'
import { FormulaBar } from './components/FormulaBar.tsx'
import { GameGrid } from './components/GameGrid.tsx'
import { HowToPlay } from './components/HowToPlay.tsx'
import { SheetTabs } from './components/SheetTabs.tsx'
import type { SheetId } from './components/SheetTabs.tsx'
import { StatusBar } from './components/StatusBar.tsx'
import './App.css'

function App() {
  const [state, setState] = useState<SheetSession>(() => openSheet())
  const [activeSheet, setActiveSheet] = useState<SheetId>('game')
  const [focusName, setFocusName] = useState<string | null>(null)
  const showHelp = activeSheet === 'help'
  const won = hasWon(state.game)

  function update(next: (current: SheetSession) => SheetSession) {
    setFocusName(null)
    setState(next)
  }

  return (
    <main>
      <section className="workbook" aria-label="Spider Solitaire workbook">
        <TitleBar />
        <Toolbar
          hidden={showHelp}
          canUndo={state.history.length > 0}
          preview={state.preview}
          onNewGame={() => update(() => openSheet())}
          onUndo={() => update(undo)}
          onPreview={() => update(() => openSheet(true))}
        >
          <a className="toolbar-link" href="studio/">Studio dashboard</a>
        </Toolbar>
        <FormulaBar hidden={showHelp} name={focusName ?? state.name} formula={state.formula} />
        <GameGrid
          hidden={showHelp}
          labelledBy="game-tab"
          sessionId={state.id}
          game={state.game}
          pick={state.pick}
          won={won}
          onActivate={(column, depth, pinned) => update(current => activate(current, column, depth, pinned))}
          onFocusCell={setFocusName}
          onCancel={() => setState(clearSelection)}
        />
        <HowToPlay hidden={!showHelp} labelledBy="help-tab" />
        <SheetTabs active={activeSheet} preview={state.preview} onSelect={setActiveSheet} />
        <StatusBar
          message={showHelp ? 'Select Sheet1 to return to your game.' : state.status}
          error={!showHelp && Boolean(state.error)}
          won={won}
          runs={state.game.runs.length}
        />
      </section>
    </main>
  )
}

export default App
