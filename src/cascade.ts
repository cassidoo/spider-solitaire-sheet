import { useEffect, useState } from 'react'
import { columns } from './game.ts'

const emptyFrame: ReadonlyMap<number, string> = new Map()
const glyphs = ['K♠', 'Q♠', 'J♠', '10♠', '9♠', '8♠', '7♠', '6♠', '5♠', '4♠', '3♠', '2♠', 'A♠']
const lifetime = 1500

function bounce(value: number, size: number) {
  if (size <= 1) return 0
  const limit = size - 1
  const phase = ((value % (2 * limit)) + 2 * limit) % (2 * limit)
  return Math.round(limit - Math.abs(phase - limit))
}

export function useCascade(won: boolean, rows: number) {
  const [frame, setFrame] = useState(emptyFrame)

  useEffect(() => {
    if (!won) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let handle = 0
    let started: number | undefined
    let previous = -Infinity

    function tick(now: number) {
      started ??= now
      const elapsed = now - started
      if (elapsed >= lifetime + (glyphs.length - 1) * 90) {
        setFrame(emptyFrame)
        return
      }
      if (now - previous >= 32) {
        previous = now
        const next = new Map<number, string>()
        glyphs.forEach((glyph, index) => {
          const age = elapsed - index * 90
          if (age < 0 || age > lifetime) return
          const time = age / 130
          const x = bounce(1 + index % 8 + time * (index % 2 ? -1.15 : 0.9), columns.length)
          const y = bounce(time * time / 2.8, rows)
          next.set(y * columns.length + x, glyph)
        })
        setFrame(next)
      }
      handle = requestAnimationFrame(tick)
    }

    function syncMotion() {
      cancelAnimationFrame(handle)
      setFrame(emptyFrame)
      if (!motion.matches) {
        started = undefined
        previous = -Infinity
        handle = requestAnimationFrame(tick)
      }
    }

    syncMotion()
    motion.addEventListener('change', syncMotion)
    return () => {
      cancelAnimationFrame(handle)
      motion.removeEventListener('change', syncMotion)
    }
  }, [won, rows])

  return won ? frame : emptyFrame
}
