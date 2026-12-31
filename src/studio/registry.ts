import type { AgBaseRegistry, AgBaseWidgetDefinition, AgDefaultWidgetDefinition, AgWidgetDataFormat } from 'ag-studio'

export type GameWidget = { type: 'spider-game'; format?: AgWidgetDataFormat<unknown> }
export type HelpWidget = { type: 'how-to-play'; format?: AgWidgetDataFormat<unknown> }

/** Studio's default widgets plus the two widgets this app provides. */
export interface SheetRegistry extends AgBaseRegistry {
  widgets: readonly (
    | AgDefaultWidgetDefinition
    | AgBaseWidgetDefinition<'spider-game', GameWidget>
    | AgBaseWidgetDefinition<'how-to-play', HelpWidget>
  )[]
}
