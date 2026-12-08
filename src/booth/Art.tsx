// The designer's icons and progress strand (symbol_261116_3.ai), drawn from the extracted paths in
// art.generated.ts. Colour is currentColor: the art's own chocolate, the booth's text colour.
import { useEffect, useId, useRef, useState } from 'react'
import { ICONS, STRAND, STRAND_DRAW } from './art.generated'
import { drawState, glideMs, penEase, penLink, timeCut, type IconName } from './look'
// one draw-time map per loop (scripts/booth/extract_art.py)
const TIME_URL = Object.entries(import.meta.glob<string>('./strand-time/*.png', { eager: true, query: '?url', import: 'default' }))
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, url]) => url)

export function Icon({ name, className }: { name: IconName; className?: string }) {
  const { box, paths } = ICONS[name]
  return (
    <svg viewBox={box.join(' ')} className={className} aria-hidden="true" focusable="false">
      {paths.map((d, i) => <path key={i} d={d} fill="currentColor" />)}
    </svg>
  )
}

/** Glides `value` to `target` like a pen: ~0.32 s per loop, easing out; immediate when motion is reduced. */
function useGlide(target: number): number {
  const [value, setValue] = useState(target)
  const from = useRef(target)
  const current = useRef(target)
  useEffect(() => {
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      current.current = target
      setValue(target)
      return
    }
    from.current = current.current
    const distance = Math.abs(target - from.current)
    const duration = glideMs(distance)
    const start = performance.now()
    let raf = 0
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration)
      current.current = from.current + (target - from.current) * penEase(p)
      setValue(current.current)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target])
  return value
}

/**
 * Progress strand: long-a-half's straight run from the curls to the hook, with long-a-full's loops drawn in
 * from the left like a pen stroke. Loops at rest are the drawn paths, untouched. The loop being drawn is the
 * same path shown wherever its draw time (strand-time/NN.png) has passed, so its shape and its thick and thin parts
 * never change and the leading edge runs straight across the stroke, without a round pen tip.
 * As in the reference video, the straight part stays attached to the pen: a link leaves the pen tip and bends
 * down onto the straight part ahead (kept out of the loop's hole), so the strand reads as one line throughout.
 */
export function CurlStrand({ loops, className }: { loops: number; className?: string }) {
  const t = useGlide(loops)
  const { done, drawing, front } = drawState(t)
  const maskId = useId()
  const holeId = useId()
  const cutId = useId()
  const { bar } = STRAND
  let pen = null
  if (drawing) {
    const { hole } = STRAND_DRAW.loops[drawing.loop]
    const holePath = `M${Array.from({ length: hole.length / 2 }, (_, j) => `${hole[j * 2]} ${hole[j * 2 + 1]}`).join(' L')} Z`
    const [bx, by, bw, bh] = STRAND.box
    const cut = timeCut(drawing.at)
    const time = STRAND_DRAW.loops[drawing.loop].time
    pen = (
      <>
        {/* the link from the pen to the straight part, kept out of the loop's hole */}
        <mask id={holeId} maskUnits="userSpaceOnUse" x={bx - 10} y={by - 10} width={bw + 20} height={bh + 20}>
          <rect x={bx - 10} y={by - 10} width={bw + 20} height={bh + 20} fill="white" stroke="none" />
          <path d={holePath} fill="black" stroke="black" strokeWidth={1} />
        </mask>
        <path d={penLink(drawing.loop, drawing.upTo).d} mask={`url(#${holeId})`} />
        <filter id={cutId} filterUnits="userSpaceOnUse" x={time.x} y={time.y} width={time.width} height={time.height} colorInterpolationFilters="sRGB">
          <feComponentTransfer>
            <feFuncR type="linear" slope={cut.slope} intercept={cut.intercept} />
            <feFuncG type="linear" slope={cut.slope} intercept={cut.intercept} />
            <feFuncB type="linear" slope={cut.slope} intercept={cut.intercept} />
          </feComponentTransfer>
        </filter>
        <mask id={maskId} maskUnits="userSpaceOnUse" x={time.x} y={time.y} width={time.width} height={time.height}>
          <image href={TIME_URL[drawing.loop]} x={time.x} y={time.y} width={time.width} height={time.height} preserveAspectRatio="none" filter={`url(#${cutId})`} />
        </mask>
        <path d={STRAND.loops[drawing.loop].d} mask={`url(#${maskId})`} />
      </>
    )
  }
  return (
    <svg viewBox={STRAND.box.join(' ')} className={className} role="img" aria-label="진행도" data-testid="curl-strand" data-loops={Math.round(t * 100) / 100}>
      {/* a hairline of the same colour closes the anti-aliasing seams where the drawn pieces meet */}
      <g fill="currentColor" stroke="currentColor" strokeWidth={0.8} strokeLinejoin="round">
        <path d={STRAND.tail} />
        {front < bar.x1 && <rect x={front} y={bar.y0} width={bar.x1 - front} height={bar.y1 - bar.y0} />}
        {STRAND.loops.slice(0, done).map((loop, i) => <path key={i} d={loop.d} />)}
        {pen}
        <path d={STRAND.hook} />
      </g>
    </svg>
  )
}
