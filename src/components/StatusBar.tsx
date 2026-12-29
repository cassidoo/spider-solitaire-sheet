import { totalRuns } from '../game.ts'

type StatusBarProps = { message: string; error: boolean; won: boolean; runs: number }

export function StatusBar({ message, error, won, runs }: StatusBarProps) {
  return (
    <div className={`status${error ? ' status--error' : ''}${won ? ' status--won' : ''}`}>
      <span className="status-light" aria-hidden="true" />
      <span role="status">{message}</span>
      <span className="run-count">{runs} / {totalRuns} runs filed</span>
    </div>
  )
}
