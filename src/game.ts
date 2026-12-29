export const columns = 'ABCDEFGHIJ'.split('')
export const runLength = 13
export const totalRuns = 8
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const rankNames = ['Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King']

export type Card = Readonly<{ id: number; rank: number; faceUp: boolean }>
export type Game = Readonly<{
  tableau: readonly (readonly Card[])[]
  stock: readonly Card[]
  runs: readonly (readonly Card[])[]
  moves: number
}>
export type Position = Readonly<{ column: number; depth: number }>
export type Action = { type: 'move'; from: Position; to: number } | { type: 'deal' }
type Result = { game: Game; collected: number } | { error: string }

export const cardText = (card: Card) => `${ranks[card.rank - 1]}♠`
export const cardName = (card: Card) => `${rankNames[card.rank - 1]} of spades`
export const address = ({ column, depth }: Position) => `${columns[column]}${depth + 2}`
export const score = (game: Game) => Math.max(0, 500 - game.moves + 100 * game.runs.length)
export const hasWon = (game: Game) => game.runs.length === totalRuns

function makeRun(copy: number): Card[] {
  return Array.from({ length: runLength }, (_, index) => ({
    id: copy * runLength + index,
    rank: runLength - index,
    faceUp: true,
  }))
}

export function newGame(random = Math.random): Game {
  const deck = Array.from({ length: totalRuns }, (_, copy) => makeRun(copy)).flat()
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const card = deck[i]
    deck[i] = deck[j]
    deck[j] = card
  }
  const tableau = columns.map((_, column) => {
    const count = column < 4 ? 6 : 5
    return deck.splice(0, count).map((card, index) => ({ ...card, faceUp: index === count - 1 }))
  })
  return { tableau, stock: deck.map(card => ({ ...card, faceUp: false })), runs: [], moves: 0 }
}

export function nearWin(): Game {
  const last = makeRun(totalRuns - 1)
  const tableau = columns.map((_, column) =>
    column === 2 ? last.slice(-1) : column === 7 ? last.slice(0, -1) : [],
  )
  return { tableau, stock: [], runs: Array.from({ length: 7 }, (_, copy) => makeRun(copy)), moves: 0 }
}

function descending(cards: readonly Card[]): boolean {
  return cards.length > 0 && cards.every((card, index) =>
    card.faceUp && (index === 0 || cards[index - 1].rank === card.rank + 1),
  )
}

export function canPick(game: Game, { column, depth }: Position): boolean {
  const pile = game.tableau[column]
  return Boolean(pile && depth >= 0 && depth < pile.length && descending(pile.slice(depth)))
}

export function canLand(game: Game, from: Position, to: number): boolean {
  const destination = game.tableau[to]
  const top = destination?.at(-1)
  return Boolean(destination && from.column !== to && canPick(game, from) &&
    (!top || (top.faceUp && top.rank === game.tableau[from.column][from.depth].rank + 1)))
}

function reveal(pile: Card[]) {
  const top = pile.at(-1)
  if (top && !top.faceUp) pile[pile.length - 1] = { ...top, faceUp: true }
}

export function play(game: Game, action: Action): Result {
  if (hasWon(game)) return { error: 'This sheet is complete.' }
  const tableau = game.tableau.map(pile => [...pile])
  const runs = [...game.runs]
  let stock = game.stock

  if (action.type === 'deal') {
    if (stock.length < columns.length) return { error: 'No stock deals remain.' }
    if (tableau.some(pile => pile.length === 0)) return { error: 'Fill every empty column before dealing from stock.' }
    stock.slice(0, columns.length).forEach((card, column) => tableau[column].push({ ...card, faceUp: true }))
    stock = stock.slice(columns.length)
  } else {
    if (!canLand(game, action.from, action.to)) {
      return { error: 'Choose a different column ending one rank higher, or an empty column.' }
    }
    const source = tableau[action.from.column]
    tableau[action.to].push(...source.splice(action.from.depth))
    reveal(source)
  }

  for (const pile of tableau) {
    while (pile.length >= runLength && descending(pile.slice(-runLength))) {
      runs.push(pile.splice(-runLength))
      reveal(pile)
    }
  }

  return { game: { tableau, runs, stock, moves: game.moves + 1 }, collected: runs.length - game.runs.length }
}
