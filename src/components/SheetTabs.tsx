export type SheetId = 'game' | 'help'

const sheets: { id: SheetId; label: string }[] = [
  { id: 'game', label: 'Sheet1' },
  { id: 'help', label: 'How to play' },
]

type SheetTabsProps = {
  active: SheetId
  preview: boolean
  onSelect: (sheet: SheetId) => void
  /** The element every tab shows, when the sheets share one panel instead of one panel each. */
  panelId?: string
  credit?: string
}

export function SheetTabs({ active, preview, onSelect, panelId, credit = 'Built with AG Grid' }: SheetTabsProps) {
  function select(sheet: SheetId) {
    onSelect(sheet)
    document.getElementById(`${sheet}-tab`)?.focus()
  }

  return (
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
            aria-controls={panelId ?? id}
            aria-selected={active === id}
            tabIndex={active === id ? 0 : -1}
            onClick={() => onSelect(id)}
            onKeyDown={event => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
              event.preventDefault()
              select(event.key === 'Home' ? 'game' : event.key === 'End' ? 'help' : active === 'help' ? 'game' : 'help')
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <span className="sheet-mode">{preview ? 'Preview' : '1 suit'}</span>
      <span className="credit">{credit}</span>
    </div>
  )
}
