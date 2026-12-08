// Dry-run walk through the booth page in Chromium. Never connects to or prints on a printer.
//
//   npx vite --port 5291 --strictPort      (or npm run dev, then pass its URL)
//   npm run booth:check [url]              → screens/booth-*.png
//
// Checks: W → 가늘다 → 많다 → 긴 머리 gives W13; 출력하기 in dry run shows a 632 × 1015 bitmap whose
// corner is white (offset applied), with the per-print number stamped; the print switch is off.
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { ACTIVE_PROFILE, PROFILES } from '../../src/booth/print/settings.ts'

const URL = process.argv[2] ?? 'http://localhost:5291/booth.html'
const fail = (msg: string) => { console.error(`booth check FAILED: ${msg}`); process.exit(1) }

mkdirSync('screens', { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 820, height: 1180 } })
page.on('pageerror', (e) => fail(`page error: ${e.message}`))
await page.goto(URL)

if (!(await page.getByText('소요시간 30초').isVisible())) fail('idle: 소요시간 30초 missing')
if (await page.getByText('네 번만 누르면 돼요').count()) fail('idle: old line still there')
await page.getByRole('button', { name: '시작하기' }).click()
const icons = await page.locator('[data-icon]').evaluateAll((els) => els.map((e) => e.getAttribute('data-icon')))
if (icons.join() !== 'wave,loop,spiral,exclamation,question') fail(`curl icons ${icons}`)
if (!(await page.getByRole('button', { name: '이전' }).isVisible())) fail('이전 button missing')
if (!(await page.getByRole('button', { name: '처음으로' }).isVisible())) fail('처음으로 button missing on the questions')
await page.screenshot({ path: 'screens/booth-curl.png' })
await page.getByRole('button', { name: /물결\(W\)/ }).click()
await page.getByRole('button', { name: /가늘다/ }).click()
await page.getByRole('button', { name: /많다/ }).click()
await page.getByRole('button', { name: /긴 머리/ }).click()
const label = page.locator('main img').first()
const alt = await label.getAttribute('alt')
if (!alt?.startsWith('W13')) fail(`result image alt is ${alt}`)
await page.waitForFunction(() => { const i = document.querySelector('main img') as HTMLImageElement | null; return !!i && i.complete && i.naturalWidth > 0 }, null, { timeout: 5000 }).catch(() => fail('label image did not load'))
const natural = await label.evaluate((i: HTMLImageElement) => i.naturalWidth)
if (natural !== 632) fail(`label image is ${natural} px wide`)
await page.screenshot({ path: 'screens/booth-result.png' })

await page.waitForFunction(() => document.querySelector('[data-testid="curl-strand"]')?.getAttribute('data-loops') === '17', null, { timeout: 4000 }).catch(() => {})
const strandLoops = await page.getByTestId('curl-strand').getAttribute('data-loops')
if (strandLoops !== '17') fail(`result strand shows ${strandLoops} loops, expected all 17`)
if (!(await page.getByRole('heading', { name: /당신의.*-타입은\.\.\./ }).isVisible())) fail('result heading missing')

await page.getByRole('button', { name: '출력하기' }).click()
await page.getByTestId('dry-run').waitFor()
const offset = PROFILES[ACTIVE_PROFILE].offset
const info = await page.evaluate((offset) => {
  const c = document.querySelector('canvas[data-testid="dry-bitmap"]') as HTMLCanvasElement
  const ctx = c.getContext('2d')!
  const corner = Array.from(ctx.getImageData(0, 0, 1, 1).data)
  // number digits: master x 518.6–579.5, y ≈ 55–73, shifted by the profile offset
  const digits = ctx.getImageData(516 + offset.x, 53 + offset.y, 66, 22).data
  let ink = 0
  for (let i = 0; i < digits.length; i += 4) if (digits[i] === 0) ink++
  return { w: c.width, h: c.height, corner, ink }
}, offset)
if (info.w !== 632 || info.h !== 1015) fail(`bitmap is ${info.w} × ${info.h}`)
if (info.corner.join() !== '255,255,255,255') fail(`corner pixel ${info.corner}`)
if (info.ink < 40) fail(`number not stamped (${info.ink} ink pixels)`)
await page.screenshot({ path: 'screens/booth-dry.png', fullPage: true })

const mark = page.getByRole('button', { name: '컬로운' })
const box = (await mark.boundingBox())!
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
await page.mouse.down()
await page.waitForTimeout(3200)
await page.mouse.up()
await page.getByRole('dialog', { name: '직원 화면' }).waitFor()
if (await page.getByTestId('print-enabled').isChecked()) fail('print switch is on')
const usb = page.getByRole('button', { name: /^USB/ })
const bt = page.getByRole('button', { name: /^블루투스/ })
if ((await usb.getAttribute('aria-pressed')) !== 'true') fail('USB is not the default connection')
if (!(await bt.isVisible())) fail('Bluetooth choice missing')
let btNote = 'Bluetooth not offered by this browser'
if (await bt.isEnabled()) {
  await bt.click()
  if ((await bt.getAttribute('aria-pressed')) !== 'true') fail('Bluetooth did not switch on')
  if (!(await page.getByRole('button', { name: /프린터 연결 \(블루투스/ }).isVisible())) fail('connect button does not say Bluetooth')
  await usb.click()
  if ((await usb.getAttribute('aria-pressed')) !== 'true') fail('could not switch back to USB')
  btNote = 'USB ↔ Bluetooth switch works'
}
console.log(btNote)
await page.screenshot({ path: 'screens/booth-staff.png', fullPage: true })

await browser.close()
console.log(`booth check passed (bitmap ${info.w}×${info.h}, number ink ${info.ink} px, print switch off)`)
