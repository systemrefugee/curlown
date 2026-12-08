// Booth look rules: the progress strand (the designer's long-a-full / long-a-half), the curl icons and the
// option colours. Pure, so the screen and the tests share them.
import { STRAND, STRAND_DRAW } from './art.generated.ts'
import type { Screen } from './flow.ts'
import { palette, tint, type Token } from '../content/palette.ts'

const LOOPS = STRAND.loops.length // 17

/** Loops shown per screen: straight on the first question, a quarter more per answer, all curled at the result. */
export function progressLoops(screen: Screen): number {
  const answered: Partial<Record<Screen, number>> = { curl: 0, thickness: 1, density: 2, length: 3 }
  const n = answered[screen]
  return n === undefined ? (screen === 'idle' ? 0 : LOOPS) : Math.round((LOOPS * n) / 4)
}

export interface DrawState {
  /** Loops already drawn in full (shown exactly as drawn). */
  done: number
  /** The loop the pen is on, how many points of its line are drawn (upTo) and exactly where the pen is (at). */
  drawing: { loop: number; upTo: number; at: number } | null
  /** Where the plain straight part starts (artboard points); while a loop is drawn, where the pen's link lands. */
  front: number
}

/** The strand when `t` loops' worth have been drawn (0 = straight, 17 = long-a-full). */
/**
 * The loop being drawn is shown wherever its draw time has passed. src/booth/strand-time/NN.png holds, for every
 * ink pixel of loop NN, the index of the line point it belongs to (grey = index / 255); this is the per-channel
 * transfer (feComponentTransfer, linear) that turns it into the mask: 1 up to the pen, 0 after it, with a soft
 * edge 0.6 of a line point wide straight across the stroke.
 */
export function timeCut(at: number): { slope: number; intercept: number } {
  const soft = 0.6
  return { slope: -255 / soft, intercept: at / soft + 0.5 }
}

export function drawState(t: number): DrawState {
  const clamped = Math.min(LOOPS, Math.max(0, t))
  const done = Math.floor(clamped)
  const start = done === 0 ? STRAND.loops[0].x0 : STRAND.loops[done - 1].x1
  if (done >= LOOPS) return { done: LOOPS, drawing: null, front: STRAND.loops[LOOPS - 1].x1 }
  const line = STRAND_DRAW.loops[done].line
  const at = (line.length / 5) * (clamped - done)
  const upTo = Math.round(at)
  if (upTo <= 0) return { done, drawing: null, front: start }
  return { done, drawing: { loop: done, upTo, at }, front: penLink(done, upTo).front }
}

const BAR_MID = (STRAND.bar.y0 + STRAND.bar.y1) / 2
const BAR_W = STRAND.bar.y1 - STRAND.bar.y0

/**
 * The link from the pen to the straight part, as in the reference video: the line leaves the pen tip and bends
 * down to land on the straight part ahead, at its height and thickness, so the strand reads as one line while a
 * loop is being drawn. It starts just behind the pen, inside what is drawn, no wider than the stroke there or
 * 1.3 × the line, and tapers to the line; it
 * lands further ahead the higher the pen is, and never moves back toward the pen. The loop art is untouched;
 * the page hides the link inside the loop's hole (STRAND_DRAW.loops[i].hole) so it never crosses it.
 */
export function penLink(loop: number, upTo: number): { d: string; front: number; landing: [number, number] } {
  const line = STRAND_DRAW.loops[loop].line
  const i = Math.max(0, upTo - 1)
  let front = -Infinity
  for (let j = 0; j <= i; j++) front = Math.max(front, line[j * 5] + 14 + 1.1 * Math.abs(line[j * 5 + 1] - BAR_MID))
  front = Math.min(front, STRAND.bar.x1)
  // start a few points behind the pen, inside what is already drawn, no wider than the stroke there
  const s0 = Math.max(0, i - 3)
  const P = [line[s0 * 5], line[s0 * 5 + 1]]
  const r0 = Math.min(line[s0 * 5 + 2], line[s0 * 5 + 3], (BAR_W / 2) * 1.3)
  let tx = Math.cos(line[i * 5 + 4]) + 1.2 // lean the way the line runs (to the right), as the video's track does
  let ty = Math.sin(line[i * 5 + 4])
  const tn = Math.hypot(tx, ty) || 1
  tx /= tn
  ty /= tn
  const Q = [front, BAR_MID]
  const reach = Math.hypot(Q[0] - P[0], Q[1] - P[1]) * 0.45
  const c1 = [P[0] + tx * reach, P[1] + ty * reach]
  const c2 = [Q[0] - reach, Q[1]]
  const left: string[] = [], right: string[] = []
  const N = 24
  for (let k = 0; k <= N; k++) {
    const u = k / N, m = 1 - u
    const x = m * m * m * P[0] + 3 * m * m * u * c1[0] + 3 * m * u * u * c2[0] + u * u * u * Q[0]
    const y = m * m * m * P[1] + 3 * m * m * u * c1[1] + 3 * m * u * u * c2[1] + u * u * u * Q[1]
    const dx = 3 * m * m * (c1[0] - P[0]) + 6 * m * u * (c2[0] - c1[0]) + 3 * u * u * (Q[0] - c2[0])
    const dy = 3 * m * m * (c1[1] - P[1]) + 6 * m * u * (c2[1] - c1[1]) + 3 * u * u * (Q[1] - c2[1])
    const dl = Math.hypot(dx, dy) || 1
    const e = u * u * (3 - 2 * u)
    const hw = r0 * (1 - e) + (BAR_W / 2) * e
    const nx = -dy / dl, ny = dx / dl
    left.push(`${(x + nx * hw).toFixed(2)} ${(y + ny * hw).toFixed(2)}`)
    right.push(`${(x - nx * hw).toFixed(2)} ${(y - ny * hw).toFixed(2)}`)
  }
  return { d: `M${[...left, ...right.reverse()].join(' L')} Z`, front, landing: [front, BAR_MID] }
}

/** Pen speed: ease-out (quick start, gentle arrival). */
export const penEase = (x: number) => 1 - (1 - x) ** 3

/** How long the pen takes to draw `loops` loops (ms). */
export function glideMs(loops: number): number {
  return Math.min(2400, Math.max(450, 320 * loops))
}

export type IconName = 'symbol' | 'loop' | 'spiral' | 'wave' | 'return' | 'question' | 'exclamation'

/** Curl answers → icons artboard: loop = curly, spiral, wave = wavy, ? = unknown, ! = straight (until its own icon). */
export const CURL_ICON: Record<string, IconName> = { W: 'wave', C: 'loop', S: 'spiral', straight: 'exclamation', unknown: 'question' }

/**
 * Option card colours from the brand pastels. Curly pink and wavy sage follow the designer's pattern artboards
 * (pattern-curly-pink, pattern-wavy-green). Page background (cream) and text colours stay as they were.
 */
export const OPTION_FILL: Record<'curl' | 'thickness' | 'density' | 'length', Record<string, Token>> = {
  curl: { W: 'sage', C: 'pink', S: 'lilac', straight: 'sky', unknown: 'oat' },
  thickness: { 1: 'sky', 2: 'lilac', 3: 'pink' },
  density: { 1: 'oat', 2: 'sage', 3: 'sky' },
  length: { L: 'pink', S: 'lilac' },
}

/** A pastel lightened toward cream until it is as light as the oat (beige) card, the lightness that reads best. */
export function optionBackground(hue: Token): string {
  const target = luminance(palette.oat)
  if (luminance(palette[hue]) >= target) return palette[hue]
  let lo = 0, hi = 1 // strength: 0 = cream, 1 = the pure hue
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (luminance(tint(hue, mid)) > target) lo = mid
    else hi = mid
  }
  return tint(hue, lo)
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio between two #RRGGBB colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
