import assert from 'node:assert/strict'
import test from 'node:test'
import { canPick, hasWon, nearWin, newGame, play, score } from '../src/game.ts'
import type { Game } from '../src/game.ts'

const cardsIn = (game: Game) => [...game.tableau.flat(), ...game.runs.flat(), ...game.stock]

function assertDeck(game: Game) {
  const cards = cardsIn(game)
  assert.equal(cards.length, 104)
  assert.equal(new Set(cards.map(card => card.id)).size, 104)
  for (let rank = 1; rank <= 13; rank++) {
    assert.equal(cards.filter(card => card.rank === rank).length, 8)
  }
}

test('a fresh game has ten piles with the standard deal and only exposed cards face up', () => {
  const game = newGame(() => 0.34)
  assertDeck(game)
  assert.deepEqual(game.tableau.map(pile => pile.length), [6, 6, 6, 6, 5, 5, 5, 5, 5, 5])
  assert.ok(game.tableau.every(pile => pile.every((card, index) => card.faceUp === (index === pile.length - 1))))
  assert.equal(game.stock.length, 50)
  const next = play(game, { type: 'deal' })
  assert.ok('game' in next)
  assert.equal(next.game.stock.length, 40)
  assert.equal(next.game.moves, 1)
  assertDeck(next.game)
})

test('illegal moves and blocked stock leave state unchanged', () => {
  const game = newGame(() => 0.34)
  const from = { column: 0, depth: 0 }
  assert.equal(canPick(game, from), false)
  assert.ok('error' in play(game, { type: 'move', from, to: 1 }))
  const blocked = { ...game, tableau: [[], ...game.tableau.slice(1)] }
  const result = play(blocked, { type: 'deal' })
  assert.ok('error' in result)
  assert.match(result.error, /empty column/)
  assert.equal(game.moves, 0)
  assert.equal(blocked.stock.length, 50)
})

test('moving to an empty column reveals the source without changing the undo snapshot', () => {
  const game = nearWin()
  const hidden = { ...game.tableau[7][0], faceUp: false }
  const original = { ...game, tableau: game.tableau.map((pile, i) => i === 7 ? [hidden, ...pile.slice(1)] : pile) }
  const next = play(original, { type: 'move', from: { column: 7, depth: 1 }, to: 0 })
  assert.ok('game' in next)
  assert.equal(next.game.tableau[0].length, 11)
  assert.equal(next.game.tableau[7][0].faceUp, true)
  assert.equal(original.tableau[7][0].faceUp, false)
  assert.equal(next.game.moves, 1)
  assertDeck(next.game)
})

test('the preview wins through a normal move and retains its pre-win snapshot', () => {
  const game = nearWin()
  assertDeck(game)
  assert.ok('error' in play(game, { type: 'deal' }))
  const wins = game.tableau.flatMap((pile, column) => pile.flatMap((_, depth) =>
    game.tableau.map((_, to) => play(game, { type: 'move', from: { column, depth }, to })),
  )).filter(result => 'game' in result && hasWon(result.game))
  assert.equal(wins.length, 1)
  const result = wins[0]
  assert.ok('game' in result)
  assert.equal(result.collected, 1)
  assert.equal(score(result.game), 1299)
  assert.equal(game.runs.length, 7)
  assert.equal(game.moves, 0)
  assertDeck(result.game)
})

test('a single stock deal collects multiple runs in one action', () => {
  const preview = nearWin()
  const [first, second, ...completed] = preview.runs
  const extra = [...completed.pop()!, ...preview.tableau.flat()]
  const game: Game = {
    tableau: [first.slice(0, -1), second.slice(0, -1),
      ...Array.from({ length: 8 }, (_, column) => extra.slice(8).filter((_, i) => i % 8 === column))],
    stock: [first[12], second[12], ...extra.slice(0, 8)],
    runs: completed,
    moves: 10,
  }
  assertDeck(game)
  const result = play(game, { type: 'deal' })
  assert.ok('game' in result)
  assert.equal(result.collected, 2)
  assert.equal(result.game.moves, 11)
  assert.equal(result.game.stock.length, 0)
  assert.equal(result.game.runs.length, 6)
  assert.equal(game.runs.length, 4)
  assertDeck(result.game)
})
