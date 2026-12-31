import { useEffect, useMemo, useRef, useState } from 'react'
import type { AgStudioApi, AgStudioMode } from 'ag-studio'
import { studioTheme } from 'ag-studio'
import { AgStudio } from 'ag-studio-react'
import { TitleBar } from '../components/TitleBar.tsx'
import { Toolbar } from '../components/Toolbar.tsx'
import { SheetTabs } from '../components/SheetTabs.tsx'
import type { SheetId } from '../components/SheetTabs.tsx'
import { StatusBar } from '../components/StatusBar.tsx'
import { hasWon } from '../game.ts'
import { sourcesFor, syncState, syncTables, tablesFor } from './data.ts'
import { breakpoints, initialState, layout, pageFor, panels, widgets } from './report.ts'
import type { SheetRegistry } from './registry.ts'
import { game, useGame } from './store.ts'

const theme = studioTheme.withParams({
  accentColor: '#2f7a55',
  backgroundColor: '#fdfdfa',
  foregroundColor: '#173c31',
  borderColor: '#cbd9ce',
  chartPaletteFills1Color: '#a9bcb0',
  chartPaletteFills2Color: '#2f7a55',
  chartPaletteFills3Color: '#c48a2c',
  chartPaletteStrokes1Color: '#8aa294',
  chartPaletteStrokes2Color: '#245d43',
  chartPaletteStrokes3Color: '#a06f1f',
  fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
})

const fill = { height: '100%', width: '100%' }

export function StudioApp() {
  const { session } = useGame()
  const [mode, setMode] = useState<AgStudioMode>('view')
  const studio = useRef<AgStudio<SheetRegistry>>(null)
  const [api, setApi] = useState<AgStudioApi<SheetRegistry>>()
  const [sheet, setSheet] = useState<SheetId>('game')
  const won = hasWon(session.game)
  const showHelp = sheet === 'help'

  function selectSheet(next: SheetId) {
    setSheet(next)
    const state = api?.getState()
    if (state && state.selectedPageId !== pageFor[next]) api?.setState({ ...state, selectedPageId: pageFor[next] })
  }

  // Studio is created from the game as it stood on mount, and the sync loop starts from those same rows.
  const [sync] = useState(() => syncState(tablesFor(game.get())))
  const data = useMemo(() => sourcesFor(sync.acknowledged), [sync])

  useEffect(() => (api ? syncTables(api, sync) : undefined), [api, sync])

  const editing = mode === 'edit'

  return (
    <main>
      <section className="workbook studio-workbook" aria-label="Spider Solitaire dashboard">
        <TitleBar />
        <Toolbar
          canUndo={session.history.length > 0}
          preview={session.preview}
          onNewGame={game.newGame}
          onUndo={game.undo}
          onPreview={game.preview}
        >
          <button className="edit-toggle" type="button" aria-pressed={editing} onClick={() => setMode(editing ? 'view' : 'edit')}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 14h3l8.5-8.5-3-3L2 11ZM9 4l3 3" /></svg>
            {editing ? 'Done editing' : 'Edit dashboard'}
          </button>
          <a className="toolbar-link" href="../">Classic sheet</a>
        </Toolbar>
        <div className="studio-frame" id="studio-page" role="tabpanel" aria-labelledby={`${sheet}-tab`}>
          <AgStudio<SheetRegistry>
            data={data}
            initialState={initialState}
            widgets={widgets}
            layout={layout}
            responsiveLayoutBreakpoints={breakpoints}
            panels={panels}
            mode={mode}
            theme={theme}
            style={fill}
            ref={studio}
            onStudioReady={() => setApi(studio.current?.api)}
            onStateUpdated={() => {
              const page = studio.current?.api?.getState().selectedPageId
              setSheet(page === pageFor.help ? 'help' : 'game')
            }}
          />
        </div>
        <SheetTabs
          active={sheet}
          preview={session.preview}
          onSelect={selectSheet}
          panelId="studio-page"
          credit="Built with AG Studio"
        />
        <StatusBar
          message={showHelp ? 'Select Sheet1 to return to your game.' : session.status}
          error={!showHelp && Boolean(session.error)}
          won={won}
          runs={session.game.runs.length}
        />
      </section>
    </main>
  )
}
