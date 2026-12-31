import type {
  AgPageLayoutState, AgPanelConfig, AgReportState, AgResponsiveLayoutBreakpoint, AgResponsiveLayoutCandidate,
  AgResponsiveLayoutState, AgWidgetLayoutState, AgWidgetsConfig,
} from 'ag-studio'
import { createWidgets } from 'ag-studio-react'
import type { SheetRegistry } from './registry.ts'
import { GameWidget } from './widgets/GameWidget.tsx'
import { HowToPlayWidget } from './widgets/HowToPlayWidget.tsx'

const spadeIcon = `<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M8 1C6 4 2 6 2 9.2 2 11 3.4 12.3 5 12.3c1 0 1.9-.5 2.4-1.2L6.6 15h2.8l-.8-3.9c.5.7 1.4 1.2 2.4 1.2 1.6 0 3-1.3 3-3.1C14 6 10 4 8 1Z"/></svg>`

/** Adds the game and help widgets to Studio's widget menu, after the built-in widgets. */
export const widgets = (defaults: AgWidgetsConfig<SheetRegistry>) => createWidgets<SheetRegistry>({
  additionalTypes: [
    {
      id: 'spider-game',
      label: 'Spider Solitaire',
      icon: spadeIcon,
      comp: GameWidget,
      form: params => params.createDefaults({}),
      defaultSize: { width: 720, height: 560 },
      minSize: { width: 300, height: 380 },
      toolbar: [],
    },
    {
      id: 'how-to-play',
      label: 'How to play',
      icon: spadeIcon,
      comp: HowToPlayWidget,
      form: params => params.createDefaults({}),
      defaultSize: { width: 560, height: 360 },
      minSize: { width: 280, height: 240 },
    },
  ],
  menu: [...defaults.menu, { label: 'Q4 Review', widgetIds: ['spider-game', 'how-to-play'] }],
})

function kpi(field: string, title: string) {
  return {
    type: 'value' as const,
    dataMapping: { value: [{ id: `scorecard.${field}`, aggregation: 'sum' as const }] },
    format: {
      title: { enabled: true, text: title },
      style: { typography: { fontSize: 30, fontWeight: 'bold' as const }, textAlign: 'left' as const },
    },
  }
}

/** The Studio page behind each workbook sheet tab. */
export const pageFor = { game: 'q4-review', help: 'how-to-play' } as const

export const initialState: AgReportState<SheetRegistry> = {
  pages: [
    {
      id: 'q4-review',
      widgets: {
        score: kpi('score', 'Score'),
        moves: kpi('moves', 'Moves'),
        runs: kpi('runs', 'Runs filed'),
        deals: kpi('dealsLeft', 'Deals left'),
        game: { type: 'spider-game' },
        cards: {
          type: 'donut-chart',
          dataMapping: {
            categoryKey: [{ id: 'cards.status' }],
            valueKey: [{ id: 'cards.id', aggregation: 'count' }],
          },
          format: {
            title: { enabled: true, text: 'Open items' },
            subtitle: { enabled: true, text: 'Tableau cards by status' },
          },
        },
        activity: {
          type: 'grid',
          dataMapping: {
            cols: [
              { id: 'activity.step' },
              { id: 'activity.action' },
              { id: 'activity.cell' },
              { id: 'activity.formula' },
            ],
          },
          sort: [{ field: { id: 'activity.step' }, direction: 'desc' }],
          format: { title: { enabled: true, text: 'Activity log' } },
        },
      },
      widgetLayout: {
        score: { xTrack: 0, yTrack: 0, xSpan: 4, ySpan: 4 },
        moves: { xTrack: 4, yTrack: 0, xSpan: 4, ySpan: 4 },
        runs: { xTrack: 8, yTrack: 0, xSpan: 4, ySpan: 4 },
        deals: { xTrack: 12, yTrack: 0, xSpan: 4, ySpan: 4 },
        game: { xTrack: 0, yTrack: 4, xSpan: 16, ySpan: 20 },
        cards: { xTrack: 16, yTrack: 0, xSpan: 8, ySpan: 10 },
        activity: { xTrack: 16, yTrack: 10, xSpan: 8, ySpan: 14 },
      },
    },
    {
      id: 'how-to-play',
      widgets: { help: { type: 'how-to-play' } },
      widgetLayout: { help: { xTrack: 0, yTrack: 0, xSpan: 14, ySpan: 12 } },
    },
  ],
  selectedPageId: 'q4-review',
  panels: {
    filters: { collapsed: true },
    data: { collapsed: true },
  },
}

/** A 24-column grid with 28px rows: the main page is 24 rows tall, about one laptop screen. */
export const layout: Partial<AgPageLayoutState> = { columns: 24, rowHeight: 28, minWidth: 300 }

const area = ({ layout }: AgResponsiveLayoutCandidate) => layout.xSpan * layout.ySpan

/**
 * Phone layout: the largest widget (the game) goes first at full width, then the rest follow in desktop
 * reading order. Narrow desktop widgets such as the KPI tiles pair up two to a row; the others stack.
 */
function phoneLayout(candidates: AgResponsiveLayoutCandidate[], { columns }: AgResponsiveLayoutState): AgWidgetLayoutState[] {
  const largest = candidates.reduce((best, candidate) => (area(candidate) > area(best) ? candidate : best), candidates[0])
  const rest = candidates
    .filter(candidate => candidate !== largest)
    .sort((a, b) => a.layout.yTrack - b.layout.yTrack || a.layout.xTrack - b.layout.xTrack)
  const half = Math.floor(columns / 2)
  const placed = new Map<AgResponsiveLayoutCandidate, AgWidgetLayoutState>()
  let yTrack = 0
  let column = 0
  let rowSpan = 0

  function endRow() {
    yTrack += rowSpan
    column = 0
    rowSpan = 0
  }

  for (const candidate of largest ? [largest, ...rest] : rest) {
    const paired = candidate !== largest && candidate.layout.xSpan <= columns / 4 && candidate.minSize.xSpan <= half
    if (!paired || column >= half * 2) endRow()
    const xSpan = paired ? half : columns
    const ySpan = Math.max(candidate.layout.ySpan, candidate.minSize.ySpan)
    placed.set(candidate, { xTrack: column, yTrack, xSpan, ySpan })
    rowSpan = Math.max(rowSpan, ySpan)
    column += xSpan
    if (!paired) endRow()
  }
  return candidates.map(candidate => placed.get(candidate)!)
}

/** Phones get their own layout; anything 720px or wider keeps the desktop layout. */
export const breakpoints: AgResponsiveLayoutBreakpoint[] = [{ maxWidth: 719, layout: phoneLayout }]

/** View mode is the finished report, so its side panels are hidden until someone edits the dashboard. */
export const panels: AgPanelConfig<SheetRegistry> = {
  edit: { left: ['filters'], right: ['edit', 'data'] },
  view: { left: [], right: [] },
}
