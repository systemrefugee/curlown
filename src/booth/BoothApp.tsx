// Booth page: 4-tap curl quiz → result → 출력하기. The visitor never sees the printer; staff open the
// panel by holding the wordmark for 3 s. Printing stays off (dry run) until the staff switch allows it.
import { useEffect, useReducer, useRef, useState } from 'react'
import { QUESTIONS } from '../content/quiz'
import { boothReducer, initialBooth, type Screen } from './flow'
import { describe, labelKey, labelUrl } from './result'
import { createPrinter, type PrintResult } from './print/printer'
import { stampNumber, type DigitAtlas } from './print/number'
import { bitmapToCanvas, canvasEncode, createNiimbotClient, loadBitmapFromUrl, loadDigitAtlas, transportAvailable } from './print/niimbot'
import { createSwitchableClient, type Transport } from './print/transport'
import type { Bitmap } from './print/bitmap'
import { Staff, type LogEntry } from './Staff'
import { CurlStrand, Icon } from './Art'
import { CURL_ICON, OPTION_FILL, optionBackground, progressLoops } from './look'

function store<T>(key: string, fallback: T): [() => T, (v: T) => void] {
  return [
    () => { try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback } catch { return fallback } },
    (v) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* private window: keep going */ } },
  ]
}
const [readSerial, writeSerial] = store('booth.serial', 0)
const [readLog, writeLog] = store<LogEntry[]>('booth.log', [])
const [readTransport, writeTransport] = store<Transport>('booth.transport', 'usb')

// USB (Web Serial) or Bluetooth (Web Bluetooth), chosen in the staff panel and remembered on this device
const niimbot = createSwitchableClient(
  { usb: () => createNiimbotClient('usb'), bluetooth: () => createNiimbotClient('bluetooth') },
  readTransport() === 'bluetooth' ? 'bluetooth' : 'usb',
  { available: transportAvailable, remember: writeTransport },
)
let atlas: DigitAtlas | null = null
const printer = createPrinter({
  client: niimbot,
  loadBitmap: loadBitmapFromUrl,
  encode: canvasEncode,
  stamp: (b, n) => (atlas ? stampNumber(b, atlas, n) : b),
})

type Choice = { value: string | number; label: string; sub?: string }
const pattern = QUESTIONS.pattern as { title: string; helper?: string; options: Choice[] }
const QUIZ: Partial<Record<Screen, { step: number; title: string; helper?: string; options: Choice[] }>> = {
  curl: {
    step: 1, title: pattern.title, helper: pattern.helper,
    options: [
      ...pattern.options.filter((o) => o.value !== 'unknown'),
      { value: 'straight', label: '생머리예요', sub: '곧게 떨어져요' },
      ...pattern.options.filter((o) => o.value === 'unknown'),
    ],
  },
  thickness: { step: 2, ...(QUESTIONS.thickness as { title: string; helper?: string; options: Choice[] }) },
  density: { step: 3, ...(QUESTIONS.density as { title: string; helper?: string; options: Choice[] }) },
  length: {
    step: 4, title: '지금 머리 길이는요?', helper: '어깨를 기준으로 골라 주세요.',
    options: [{ value: 'L', label: '긴 머리', sub: '어깨에 닿거나 더 길어요' }, { value: 'S', label: '짧은 머리', sub: '어깨 위예요' }],
  },
}

/** The C symbol set in a line of text, sized to the capitals like the label's "MY [C]-TYPE IS...". */
function SymbolMark() {
  return <Icon name="symbol" className="mx-[0.06em] inline-block h-[0.92em] w-auto align-[-0.1em]" />
}

function BitmapView({ bitmap, scale }: { bitmap: Bitmap; scale: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const canvas = bitmapToCanvas(bitmap)
    canvas.style.width = `${bitmap.width * scale}px`
    canvas.style.imageRendering = 'pixelated'
    canvas.dataset.testid = 'dry-bitmap'
    ref.current?.replaceChildren(canvas)
  }, [bitmap, scale])
  return <div ref={ref} className="inline-block border border-stone bg-white" />
}

export function BoothApp() {
  const [state, dispatch] = useReducer(boothReducer, Date.now(), initialBooth)
  const [staffOpen, setStaffOpen] = useState(false)
  const [printEnabled, setPrintEnabled] = useState(false) // never persisted: every reload starts in dry run
  const [log, setLog] = useState<LogEntry[]>(readLog)
  const [lastBitmap, setLastBitmap] = useState<Bitmap | null>(null)
  const hold = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    const id = setInterval(() => dispatch({ type: 'TICK', now: Date.now() }), 1000)
    loadDigitAtlas().then((a) => { atlas = a }).catch(() => { atlas = null })
    niimbot.reconnect?.().catch(() => false)
    return () => clearInterval(id)
  }, [])

  const key = labelKey(state.answers)
  const now = () => Date.now()

  async function print() {
    if (!key) return
    dispatch({ type: 'PRINT', now: now() })
    const serial = readSerial() + 1
    writeSerial(serial)
    const started = performance.now()
    let result: PrintResult
    try {
      result = await printer.printLabel(key, printEnabled, serial)
    } catch (e) {
      result = { kind: 'error', reason: 'failed', message: e instanceof Error ? e.message : String(e) }
    }
    const ms = Math.round(performance.now() - started)
    if ('bitmap' in result && result.bitmap) setLastBitmap(result.bitmap)
    const entry: LogEntry = { at: new Date().toLocaleTimeString('ko-KR'), key, serial, kind: result.kind, ms, detail: result.kind === 'error' ? `${result.reason}${result.message ? ` · ${result.message}` : ''}` : '' }
    const next = [entry, ...log].slice(0, 20)
    setLog(next)
    writeLog(next)
    dispatch({ type: 'PRINTED', result, now: now() })
  }

  const q = QUIZ[state.screen]
  const d = key ? describe(key) : null

  return (
    <div className="min-h-dvh bg-cream text-chocolate">
      <div className="mx-auto flex min-h-dvh max-w-[820px] flex-col px-10 py-10">
        <header className="flex items-center justify-between">
          <button
            type="button"
            aria-label="컬로운"
            // touch-none + no callout: on a tablet a 3 s press stays a press (no scroll, no long-press menu)
            className="font-latin text-[22px] font-medium tracking-[0.08em] select-none touch-none [-webkit-touch-callout:none]"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={() => { hold.current = setTimeout(() => setStaffOpen(true), 3000) }}
            onPointerUp={() => clearTimeout(hold.current)}
            onPointerLeave={() => clearTimeout(hold.current)}
          >
            CURLOWN
          </button>
          {q && <span className="font-latin text-caption text-cocoa">{q.step} / 4</span>}
        </header>
        {state.screen !== 'idle' && (
          <div className="mt-6" role="progressbar" aria-valuemin={0} aria-valuemax={4} aria-valuenow={q ? q.step - 1 : 4} aria-label="질문 진행도">
            <CurlStrand loops={progressLoops(state.screen)} className="block h-auto w-full" />
          </div>
        )}

        <main className="flex flex-1 flex-col justify-center">
          {state.screen === 'idle' && (
            <section className="text-center">
              <h1 className="text-[44px] font-semibold leading-tight">내 <SymbolMark />-타입 찾기</h1>
              <p className="mt-4 text-h3 font-normal text-cocoa">소요시간 30초</p>
              <button type="button" className="mt-12 min-h-16 bg-chocolate px-16 text-[22px] font-semibold text-cream" onClick={() => dispatch({ type: 'START', now: now() })}>
                시작하기
              </button>
            </section>
          )}

          {q && (
            <section>
              <h1 className="text-[34px] font-semibold leading-tight">{q.title}</h1>
              {q.helper && <p className="mt-3 text-h3 font-normal text-cocoa">{q.helper}</p>}
              <div className={`mt-10 grid gap-4 ${q.options.length > 3 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {q.options.map((o) => {
                  const fill = OPTION_FILL[state.screen as keyof typeof OPTION_FILL]?.[String(o.value)] ?? 'oat'
                  const icon = state.screen === 'curl' ? CURL_ICON[String(o.value)] : undefined
                  return (
                    <button
                      key={String(o.value)}
                      type="button"
                      data-fill={fill}
                      className="flex min-h-24 items-center gap-5 px-6 py-5 text-left"
                      style={{ backgroundColor: optionBackground(fill) }}
                      onClick={() => dispatch({ type: 'ANSWER', value: o.value, now: now() })}
                    >
                      {icon && (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center" data-icon={icon}>
                          <Icon name={icon} className="h-full w-auto max-w-full" />
                        </span>
                      )}
                      <span>
                        <span className="block text-[24px] font-semibold">{o.label}</span>
                        {o.sub && <span className="mt-1 block text-body text-cocoa">{o.sub}</span>}
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>
          )}

          {state.screen === 'result' && d && key && (
            <section className="flex flex-col items-center text-center">
              <h1 className="text-[34px] font-semibold leading-tight">당신의 <SymbolMark />-타입은...</h1>
              <img src={labelUrl(key)} alt={`${d.code} ${d.sentence}`} className="mt-6 w-[316px] border border-stone bg-white" />
              {(state.result?.kind === 'error' || state.result?.kind === 'busy') && (
                <div role="alert" className="mt-6 w-full max-w-[480px] bg-oat px-6 py-5">
                  <p className="text-h3">결과지가 잠시 쉬고 있어요</p>
                  <p className="mt-1 text-body text-cocoa">이 코드를 기억해 주세요</p>
                  <p className="mt-2 font-latin text-[56px] font-medium leading-none">{d.code}</p>
                </div>
              )}
              <button type="button" className="mt-8 min-h-16 bg-chocolate px-16 text-[22px] font-semibold text-cream" onClick={print}>
                출력하기
              </button>
              <button type="button" className="mt-4 text-body text-cocoa underline" onClick={() => dispatch({ type: 'RESET', now: now() })}>
                처음으로
              </button>
            </section>
          )}

          {state.screen === 'printing' && (
            <section className="text-center" aria-live="polite">
              <h1 className="text-[34px] font-semibold">결과지가 나오고 있어요</h1>
              <p className="mt-3 text-h3 font-normal text-cocoa">잠시만 기다려 주세요</p>
            </section>
          )}

          {state.screen === 'done' && (
            <section className="flex flex-col items-center text-center">
              <h1 className="text-[34px] font-semibold">결과지를 스티커로 꾸며 보세요</h1>
              <p className="mt-3 text-h3 font-normal text-cocoa">질문에 맞는 스티커를 골라 빈칸에 붙여요</p>
              {state.result?.kind === 'dry' && (
                <div className="mt-8 bg-oat p-4" data-testid="dry-run">
                  <p className="mb-3 text-caption text-cocoa">연습 모드 · 출력 허용이 꺼져 있어서 프린터로 보내지 않았어요. 아래가 보낼 그림이에요.</p>
                  <BitmapView bitmap={state.result.bitmap} scale={0.5} />
                </div>
              )}
              <button type="button" className="mt-8 text-body text-cocoa underline" onClick={() => dispatch({ type: 'RESET', now: now() })}>
                처음으로
              </button>
            </section>
          )}
        </main>

        {q && (
          <footer className="flex items-center justify-between pt-8">
            <button type="button" className="inline-flex min-h-12 items-center gap-2 pr-4 text-h3 font-normal text-cocoa" onClick={() => dispatch({ type: 'BACK', now: now() })}>
              <Icon name="return" className="h-6 w-auto" />
              이전
            </button>
            <button type="button" className="inline-flex min-h-12 items-center pl-4 text-h3 font-normal text-cocoa" onClick={() => dispatch({ type: 'RESET', now: now() })}>
              처음으로
            </button>
          </footer>
        )}
      </div>

      {staffOpen && (
        <Staff
          printer={printer}
          connection={niimbot}
          printEnabled={printEnabled}
          onPrintEnabled={setPrintEnabled}
          lastBitmap={lastBitmap}
          log={log}
          onClose={() => setStaffOpen(false)}
          renderBitmap={(b) => <BitmapView bitmap={b} scale={0.4} />}
        />
      )}
    </div>
  )
}
