// The booth's look rules: progress strand (long-a-full / long-a-half), curl icons, option colours.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CURL_ICON, OPTION_FILL, contrast, drawState, glideMs, optionBackground, penEase, penLink, progressLoops, timeCut } from '../src/booth/look.ts'
import { STRAND, STRAND_DRAW } from '../src/booth/art.generated.ts'
import { palette } from '../src/content/palette.ts'

test('the strand starts straight and curls from the left as questions are answered', () => {
  assert.equal(STRAND.loops.length, 17)
  assert.deepEqual(
    (['curl', 'thickness', 'density', 'length', 'result', 'printing', 'done'] as const).map(progressLoops),
    [0, 4, 9, 13, 17, 17, 17],
  )
})

test('loops are drawn one after another along their own line, like a pen', () => {
  const at0 = drawState(0)
  assert.deepEqual([at0.done, at0.drawing], [0, null])
  assert.equal(at0.front, STRAND.loops[0].x0, 'straight from the tail')
  const at4 = drawState(4)
  assert.deepEqual([at4.done, at4.drawing], [4, null])
  assert.equal(at4.front, STRAND.loops[3].x1)
  assert.equal(drawState(5).front, STRAND.bar.halfX0, 'five loops = long-a-half exactly')
  const mid = drawState(4.5)
  assert.equal(mid.done, 4)
  assert.equal(mid.drawing?.loop, 4)
  const n = STRAND_DRAW.loops[4].line.length / 5
  assert.equal(mid.drawing?.upTo, Math.round(n * 0.5))
  assert.equal(mid.front, penLink(4, mid.drawing!.upTo).front, 'while a loop is drawn, the straight part starts where the link from the pen lands')
  const end = drawState(17)
  assert.deepEqual([end.done, end.drawing], [17, null])
  assert.equal(end.front, STRAND.bar.x1, 'all loops = long-a-full: no straight part left')
})

test('while a loop is drawn, the straight part never moves back toward the pen', () => {
  for (let k = 0; k < 17; k++) {
    let last = -Infinity
    const n = STRAND_DRAW.loops[k].line.length / 5
    for (let u = 1; u <= n; u++) {
      const f = penLink(k, u).front
      assert.ok(f >= last - 1e-9, `loop ${k}: front moved back at point ${u}`)
      last = f
    }
  }
})

test('every loop has its drawing order (line with the stroke\'s reach to each side, and its hole)', () => {
  assert.equal(STRAND_DRAW.loops.length, 17)
  for (const l of STRAND_DRAW.loops) {
    assert.equal(l.line.length % 5, 0)
    assert.ok(l.line.length / 5 > 100)
    assert.ok(l.hole.length / 2 >= 8, 'each loop knows its hole, so the link never crosses it')
  }
})

test('each curl answer carries the designer icon', () => {
  assert.deepEqual(CURL_ICON, { W: 'wave', C: 'loop', S: 'spiral', straight: 'exclamation', unknown: 'question' })
})

test('option colours are brand pastels, differ within a question, and keep chocolate text readable', () => {
  const pastels = ['pink', 'lilac', 'sage', 'sky', 'oat', 'mustard']
  for (const [screen, fills] of Object.entries(OPTION_FILL)) {
    const tokens = Object.values(fills)
    assert.equal(new Set(tokens).size, tokens.length, `${screen}: every option its own colour`)
    for (const t of tokens) {
      assert.ok(pastels.includes(t), `${screen}: ${t} is not a pastel`)
      assert.ok(contrast(palette.chocolate, palette[t]) >= 4.5, `${screen}: chocolate on ${t}`)
      assert.notEqual(t, 'cream', 'cards must stand off the cream page')
    }
  }
  assert.equal(OPTION_FILL.curl.C, 'pink', 'pattern-curly-pink')
  assert.equal(OPTION_FILL.curl.W, 'sage', 'pattern-wavy-green')
})

test('contrast follows WCAG relative luminance', () => {
  assert.equal(Math.round(contrast('#000000', '#FFFFFF') * 10) / 10, 21)
  assert.equal(contrast('#502C1D', '#502C1D'), 1)
})

test('option cards are the pastels lightened to the beige (oat) card, so the text reads easily', () => {
  const lum = (hex: string) => contrast(hex, '#000000') // monotonic in luminance
  assert.equal(optionBackground('oat'), palette.oat)
  for (const fills of Object.values(OPTION_FILL))
    for (const t of Object.values(fills)) {
      const bg = optionBackground(t)
      assert.match(bg, /^#[0-9A-F]{6}$/)
      assert.ok(Math.abs(lum(bg) - lum(palette.oat)) / lum(palette.oat) < 0.04, `${t} → ${bg} is as light as oat`)
      assert.ok(contrast(palette.cocoa, bg) >= 4, `cocoa sub-text on ${bg}`)
    }
  assert.notEqual(optionBackground('pink'), optionBackground('sky'), 'still different hues')
})

test('the link leaves the pen and lands on the straight part at its own height and thickness, like the video', () => {
  const BAR_MID = (STRAND.bar.y0 + STRAND.bar.y1) / 2
  for (const [k, u] of [[1, 20], [1, 60], [1, 100], [4, 140], [16, 140]] as const) {
    const line = STRAND_DRAW.loops[k].line
    const pen = [line[(u - 1) * 5], line[(u - 1) * 5 + 1]]
    const back = Math.max(0, u - 4)
    const behind = [line[back * 5], line[back * 5 + 1]]
    const { d, front, landing } = penLink(k, u)
    assert.ok(front >= pen[0] && front <= STRAND.bar.x1, `loop ${k} @${u}: lands ahead of the pen, before the hook`)
    assert.deepEqual(landing, [front, BAR_MID])
    const pts = d.slice(1, -2).split(' L').map((q) => q.split(' ').map(Number))
    const ends = [pts[pts.length / 2 - 1], pts[pts.length / 2]].map((q) => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10])
    assert.deepEqual(ends.map((q) => q[0]), [Math.round(front * 10) / 10, Math.round(front * 10) / 10], 'flat end at the straight part')
    assert.deepEqual(ends.map((q) => q[1]).sort((a, b) => a - b), [Math.round(STRAND.bar.y0 * 10) / 10, Math.round(STRAND.bar.y1 * 10) / 10], 'as thick as the straight part')
    const start = [(pts[0][0] + pts[pts.length - 1][0]) / 2, (pts[0][1] + pts[pts.length - 1][1]) / 2]
    assert.ok(Math.hypot(start[0] - behind[0], start[1] - behind[1]) < 0.01, 'starts on the line just behind the pen, inside what is drawn')
  }
})

test('the loop is revealed wherever its draw time has passed, with a soft edge straight across the stroke', () => {
  const mask = (at: number, idx: number) => {
    const { slope, intercept } = timeCut(at)
    return Math.min(1, Math.max(0, slope * (idx / 255) + intercept))
  }
  assert.equal(mask(40, 38), 1, 'drawn')
  assert.equal(mask(40, 42), 0, 'not yet')
  assert.ok(mask(40, 40) > 0.3 && mask(40, 40) < 0.7, 'the pen sits on the soft edge')
  assert.equal(mask(146, 255), 0, 'background never shows')
  assert.equal(mask(0, 0), 0.5)
  const mid = drawState(4.5)
  assert.equal(mid.drawing?.at, (STRAND_DRAW.loops[4].line.length / 5) * 0.5, 'the pen moves smoothly, between line points too')
})

test('each loop has its own draw-time map covering it, with room past its edges', () => {
  STRAND.loops.forEach((l, i) => {
    const { x, y, width, height } = STRAND_DRAW.loops[i].time
    assert.ok(x <= l.x0 - 2.5 && x + width >= l.x1 + 2.5, `loop ${i} across`)
    assert.ok(y <= STRAND.box[1] && y + height >= STRAND.bar.y1, `loop ${i} top to bottom`)
  })
})

test('the soft edge is narrow, so thick parts switch on within a frame', () => {
  const { slope } = timeCut(10)
  assert.ok(-slope / 255 >= 1.5, 'edge no wider than ~0.6 of a line point')
})

test('the pen eases out: quick start, gentle arrival', () => {
  assert.equal(penEase(0), 0)
  assert.equal(penEase(1), 1)
  assert.ok(penEase(0.25) > 0.5, 'more than half the way in the first quarter')
  assert.ok(penEase(0.9) - penEase(0.8) < 0.02, 'slow at the end')
  assert.equal(glideMs(4), 1280)
  assert.equal(glideMs(0.5), 450)
  assert.equal(glideMs(17), 2400)
})
