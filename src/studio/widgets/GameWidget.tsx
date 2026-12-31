import { hasWon } from '../../game.ts'
import { FormulaBar } from '../../components/FormulaBar.tsx'
import { GameGrid } from '../../components/GameGrid.tsx'
import { game, useGame } from '../store.ts'

/** The playable sheet as a Studio widget: the formula bar above the AG Grid board. */
export function GameWidget() {
  const { session, focusName } = useGame()
  const won = hasWon(session.game)

  return (
    <div className="game-widget">
      <FormulaBar name={focusName ?? session.name} formula={session.formula} />
      <GameGrid
        sessionId={session.id}
        game={session.game}
        pick={session.pick}
        won={won}
        onActivate={game.activate}
        onFocusCell={game.focus}
        onCancel={game.clearSelection}
      />
    </div>
  )
}
