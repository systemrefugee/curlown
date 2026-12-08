// Staff panel: printer connection, the print-allow switch (off by default), the last bitmap, the log.
import { useEffect, useState, type ReactNode } from 'react'
import type { Bitmap } from './print/bitmap'
import { PRINT, PROFILES, ACTIVE_PROFILE } from './print/settings'
import { TRANSPORT_LABEL, type Transport } from './print/transport'

export interface LogEntry { at: string; key: string; serial: number; kind: string; detail: string; ms?: number }

interface Props {
  printer: { connect(): Promise<void>; isConnected(): boolean }
  connection: { transport(): Transport; setTransport(t: Transport): Promise<void>; available(t: Transport): boolean }
  printEnabled: boolean
  onPrintEnabled(v: boolean): void
  lastBitmap: Bitmap | null
  log: LogEntry[]
  onClose(): void
  renderBitmap(b: Bitmap): ReactNode
}

export function Staff({ printer, connection, printEnabled, onPrintEnabled, lastBitmap, log, onClose, renderBitmap }: Props) {
  const [connected, setConnected] = useState(printer.isConnected())
  const [connecting, setConnecting] = useState(false)
  const [transport, setTransport] = useState<Transport>(connection.transport())
  const [error, setError] = useState('')
  useEffect(() => {
    const id = setInterval(() => setConnected(printer.isConnected()), 1000)
    return () => clearInterval(id)
  }, [printer])

  async function connect() {
    setError('')
    setConnecting(true)
    try {
      await printer.connect()
      setConnected(printer.isConnected())
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setConnecting(false)
    }
  }

  async function choose(t: Transport) {
    setError('')
    await connection.setTransport(t)
    setTransport(connection.transport())
    setConnected(printer.isConnected())
  }

  function toggle() {
    if (printEnabled) return onPrintEnabled(false)
    if (window.confirm('디자이너가 시험 출력을 허락했나요? 켜면 출력하기가 실제로 프린터에 보내요.')) onPrintEnabled(true)
  }

  const p = PROFILES[ACTIVE_PROFILE]
  return (
    <div role="dialog" aria-label="직원 화면" className="fixed inset-0 z-50 overflow-y-auto bg-chocolate/40 p-6">
      <div className="mx-auto max-w-[720px] bg-cream p-8 text-chocolate">
        <div className="flex items-baseline justify-between">
          <h2 className="text-h1">직원 화면</h2>
          <button type="button" className="text-body underline" onClick={onClose}>닫기</button>
        </div>

        <section className="mt-6 grid gap-3">
          <p className="text-h3">프린터 · {connected ? `연결됨 (${TRANSPORT_LABEL[transport]})` : '연결 안 됨'}</p>
          <div className="flex gap-2" role="group" aria-label="연결 방식">
            {(['usb', 'bluetooth'] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={transport === t}
                disabled={connecting || !connection.available(t)}
                className={`min-h-12 flex-1 px-4 text-body font-semibold disabled:opacity-50 ${transport === t ? 'bg-chocolate text-cream' : 'bg-oat'}`}
                onClick={() => choose(t)}
              >
                {TRANSPORT_LABEL[t]}
                {connection.available(t) ? '' : ' (이 브라우저는 안 돼요)'}
              </button>
            ))}
          </div>
          <button type="button" disabled={connecting || connected} className="min-h-12 bg-oat px-5 text-left text-body font-semibold disabled:opacity-50" onClick={connect}>
            {connecting
              ? '연결 중…'
              : connected
                ? `연결됨 (${TRANSPORT_LABEL[transport]})`
                : transport === 'usb'
                  ? '프린터 연결 (USB, 처음 한 번은 크롬에서 포트 선택)'
                  : '프린터 연결 (블루투스, 목록에서 B21 Pro 선택)'}
          </button>
          {transport === 'bluetooth' && !connected && (
            <p className="text-caption text-cocoa">프린터 전원을 켜 두세요. 새로고침한 뒤에는 프린터 연결을 한 번 더 눌러야 할 수 있어요.</p>
          )}
          {error && <p className="text-caption text-tomato">{error}</p>}
          <label className="flex min-h-12 items-center gap-3 bg-oat px-5 text-body font-semibold">
            <input type="checkbox" checked={printEnabled} onChange={toggle} data-testid="print-enabled" />
            출력 허용 {printEnabled ? '켜짐: 출력하기가 실제로 출력해요' : '꺼짐: 연습 모드'}
          </label>
          <p className="font-latin text-caption text-cocoa">
            {PRINT.printTask} · density {PRINT.density} · speed {PRINT.speed} · label type {PRINT.labelType} · threshold {PRINT.threshold} · {p.width}×{p.height} · offset {p.offset.x}/{p.offset.y} inner · {PRINT.direction}
          </p>
        </section>

        <section className="mt-8">
          <h3 className="text-h3">마지막으로 보낸(또는 보낼) 그림</h3>
          <div className="mt-3">{lastBitmap ? renderBitmap(lastBitmap) : <p className="text-body text-cocoa">아직 없어요</p>}</div>
        </section>

        <section className="mt-8">
          <h3 className="text-h3">기록</h3>
          <ul className="mt-3 grid gap-1 text-caption">
            {log.length === 0 && <li className="text-cocoa">아직 없어요</li>}
            {log.map((l, i) => (
              <li key={i}>
                {l.at} · No. {String(l.serial).padStart(4, '0')} · {l.key} · {l.kind}{l.ms !== undefined ? ` · ${(l.ms / 1000).toFixed(1)}초` : ''}{l.detail ? ` · ${l.detail}` : ''}
              </li>
            ))}
          </ul>
        </section>

        <p className="mt-8 text-caption text-cocoa">Printing by niimbluelib (MIT) · MultiMote</p>
      </div>
    </div>
  )
}
