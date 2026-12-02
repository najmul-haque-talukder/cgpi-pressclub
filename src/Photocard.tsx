import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, Fi, toast } from './lib'
import { readSiteCache } from './Ads'

type HighlightStyle = 'text' | 'bg'

type CardState = {
  dateText: string
  logoUrl: string
  logoText: string
  photoUrl: string
  photoZoom: number
  photoX: number
  photoY: number
  headline: string
  headlineSize: number
  headlineColor: string
  highlightColor: string
  highlightStyle: HighlightStyle
  highlightBg: string
  ctaText: string
  bottomBarText: string
  bottomBarColor: string
  themeColor: string
  accentColor: string
}

const THEMES = [
  { name: 'প্রেসক্লাব লাল', theme: '#990f15', accent: '#dc2626' },
  { name: 'উজ্জ্বল লাল', theme: '#b91c1c', accent: '#ef4444' },
  { name: 'গাঢ় নীল', theme: '#0f294a', accent: '#1d4ed8' },
  { name: 'সবুজ', theme: '#065f46', accent: '#10b981' },
  { name: 'কালো', theme: '#18181b', accent: '#dc2626' },
]

function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null)
  return new Promise(resolve => {
    const img = new Image()
    if (/^https?:\/\//i.test(src) && !src.startsWith(location.origin)) {
      img.crossOrigin = 'anonymous'
    }
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.lineTo(x + w - rad, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad)
  ctx.lineTo(x + w, y + h - rad)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h)
  ctx.lineTo(x + rad, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad)
  ctx.lineTo(x, y + rad)
  ctx.quadraticCurveTo(x, y, x + rad, y)
  ctx.closePath()
}

type WordTok = { text: string; hl: boolean; space: boolean }
type LineRun = { text: string; hl: boolean; gapBefore: number; w: number }

function parseParagraphTokens(para: string): WordTok[] {
  const tokens: WordTok[] = []
  let pendingSpace = false
  const parts = para.split(/(\[\[[\s\S]*?\]\])/g)
  for (const part of parts) {
    if (!part) continue
    const isHl = part.startsWith('[[') && part.endsWith(']]')
    const raw = isHl ? part.slice(2, -2) : part
    const segs = raw.split(/(\s+)/)
    for (const s of segs) {
      if (!s) continue
      if (/^\s+$/.test(s)) {
        pendingSpace = true
      } else {
        tokens.push({ text: s, hl: isHl, space: tokens.length > 0 && pendingSpace })
        pendingSpace = false
      }
    }
  }
  return tokens
}

function layoutRichLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  bgPadX: number
): LineRun[][] {
  const spaceW = ctx.measureText(' ').width
  const lines: LineRun[][] = []

  const buildRuns = (toks: WordTok[]): LineRun[] => {
    const runs: LineRun[] = []
    for (const t of toks) {
      const prev = runs[runs.length - 1]
      if (prev && prev.hl === t.hl) {
        prev.text += (t.space ? ' ' : '') + t.text
      } else {
        runs.push({ text: t.text, hl: t.hl, gapBefore: prev && t.space ? spaceW : 0, w: 0 })
      }
    }
    for (const r of runs) r.w = ctx.measureText(r.text).width
    return runs
  }

  const lineWidth = (toks: WordTok[]) => {
    const runs = buildRuns(toks)
    return runs.reduce((acc, r) => acc + r.gapBefore + r.w + (r.hl ? bgPadX * 2 : 0), 0)
  }

  for (const para of text.replace(/\r\n/g, '\n').split('\n')) {
    const toks = parseParagraphTokens(para)
    if (!toks.length) {
      lines.push([])
      continue
    }
    let cur: WordTok[] = []
    for (const t of toks) {
      const candidate = [...cur, cur.length ? t : { ...t, space: false }]
      if (!cur.length || lineWidth(candidate) <= maxWidth) {
        cur = candidate
      } else {
        lines.push(buildRuns(cur))
        cur = [{ ...t, space: false }]
      }
    }
    if (cur.length) lines.push(buildRuns(cur))
  }
  return lines
}

function renderPhotocard(
  canvas: HTMLCanvasElement,
  size: number,
  st: CardState,
  logoImg: HTMLImageElement | null,
  photoImg: HTMLImageElement | null
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  if (canvas.width !== size || canvas.height !== size) {
    canvas.width = size
    canvas.height = size
  }
  const k = size / 1080
  const hasBottomBar = Boolean(st.bottomBarText.trim())
  const bottomBarH = hasBottomBar ? 58 * k : 0
  const cardBottom = size - bottomBarH
  const splitY = hasBottomBar ? 508 * k : 535 * k

  // 1. Two-tone background: crisp white top, deep theme bottom
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, size, splitY)
  ctx.fillStyle = st.themeColor
  ctx.fillRect(0, splitY, size, cardBottom - splitY)

  // 2. Top-right corner accent triangle with thin subtle inner line
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(size - 178 * k, 0)
  ctx.lineTo(size, 178 * k)
  ctx.strokeStyle = '#d4d4d8'
  ctx.lineWidth = 3 * k
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(size - 166 * k, 0)
  ctx.lineTo(size, 0)
  ctx.lineTo(size, 166 * k)
  ctx.closePath()
  ctx.fillStyle = st.accentColor
  ctx.fill()
  ctx.restore()

  // 3. Top-left dot grid (on white)
  ctx.save()
  ctx.fillStyle = st.themeColor
  ctx.globalAlpha = 0.72
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 9; c++) {
      ctx.beginPath()
      ctx.arc((20 + c * 12) * k, (104 + r * 12) * k, 2.2 * k, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()

  // 4. Bottom-right dot grid (on deep theme background, above bottom white bar)
  ctx.save()
  ctx.fillStyle = '#ffffff'
  ctx.globalAlpha = 0.42
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 6; c++) {
      ctx.beginPath()
      ctx.arc((978 + c * 13) * k, cardBottom - ((hasBottomBar ? 96 : 102) - r * 13) * k, 2.4 * k, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()

  // 5. Top pill header (Date | Logo)
  const pillW = 730 * k
  const pillH = 84 * k
  const pillX = (size - pillW) / 2
  const pillY = 66 * k
  ctx.save()
  roundRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.strokeStyle = st.accentColor
  ctx.lineWidth = 1.8 * k
  ctx.stroke()

  const hasDate = Boolean(st.dateText.trim())
  const hasLogo = Boolean(logoImg || st.logoText.trim())
  const divX = pillX + pillW * 0.46

  if (hasDate && hasLogo) {
    ctx.beginPath()
    ctx.moveTo(divX, pillY + 14 * k)
    ctx.lineTo(divX, pillY + pillH - 14 * k)
    ctx.strokeStyle = st.accentColor
    ctx.globalAlpha = 0.45
    ctx.lineWidth = 1.6 * k
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  if (hasDate) {
    const leftX = pillX + 20 * k
    const leftW = (hasLogo ? divX - pillX : pillW) - 34 * k
    let dFont = 30 * k
    ctx.font = `700 ${dFont}px "Siyam Rupali", sans-serif`
    while (ctx.measureText(st.dateText).width > leftW && dFont > 16 * k) {
      dFont -= 1.5 * k
      ctx.font = `700 ${dFont}px "Siyam Rupali", sans-serif`
    }
    ctx.fillStyle = st.themeColor
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(st.dateText, leftX + leftW / 2, pillY + pillH / 2 + 1 * k)
  }

  if (hasLogo) {
    const rightX = hasDate ? divX + 16 * k : pillX + 24 * k
    const rightW = hasDate ? pillX + pillW - divX - 36 * k : pillW - 48 * k
    const rightH = pillH - 20 * k
    const rightY = pillY + 10 * k
    if (logoImg && logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0) {
      const scale = Math.min(rightW / logoImg.naturalWidth, rightH / logoImg.naturalHeight)
      const dw = logoImg.naturalWidth * scale
      const dh = logoImg.naturalHeight * scale
      ctx.drawImage(logoImg, rightX + (rightW - dw) / 2, rightY + (rightH - dh) / 2, dw, dh)
    } else if (st.logoText.trim()) {
      let lFont = 26 * k
      ctx.font = `700 ${lFont}px "Siyam Rupali", sans-serif`
      while (ctx.measureText(st.logoText).width > rightW && lFont > 13 * k) {
        lFont -= 1.2 * k
        ctx.font = `700 ${lFont}px "Siyam Rupali", sans-serif`
      }
      ctx.fillStyle = '#18181b'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(st.logoText, rightX + rightW / 2, pillY + pillH / 2 + 1 * k)
    }
  }
  ctx.restore()

  // 6. Main rounded photo frame (overlapping split line)
  const fx = 94 * k
  const fy = 196 * k
  const fw = size - 188 * k
  const fh = hasBottomBar ? 474 * k : 520 * k
  const fr = 24 * k

  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.22)'
  ctx.shadowBlur = 22 * k
  ctx.shadowOffsetY = 6 * k
  roundRectPath(ctx, fx, fy, fw, fh, fr)
  ctx.fillStyle = '#f3f4f6'
  ctx.fill()
  ctx.restore()

  ctx.save()
  roundRectPath(ctx, fx, fy, fw, fh, fr)
  ctx.clip()
  if (photoImg && photoImg.naturalWidth > 0 && photoImg.naturalHeight > 0) {
    const baseScale = Math.max(fw / photoImg.naturalWidth, fh / photoImg.naturalHeight)
    const sc = baseScale * Math.max(1, st.photoZoom)
    const dw = photoImg.naturalWidth * sc
    const dh = photoImg.naturalHeight * sc
    const dx = fx + (fw - dw) * (st.photoX / 100)
    const dy = fy + (fh - dh) * (st.photoY / 100)
    ctx.drawImage(photoImg, dx, dy, dw, dh)
  } else {
    ctx.fillStyle = '#e5e7eb'
    ctx.fillRect(fx, fy, fw, fh)
    ctx.fillStyle = '#6b7280'
    ctx.font = `700 ${32 * k}px "Siyam Rupali", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('এখানে সংবাদের মূল ছবি বসবে', fx + fw / 2, fy + fh / 2)
  }
  ctx.restore()

  // Crisp white + hairline border around photo frame
  ctx.save()
  roundRectPath(ctx, fx, fy, fw, fh, fr)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 6 * k
  ctx.stroke()
  ctx.strokeStyle = 'rgba(0,0,0,0.16)'
  ctx.lineWidth = 1.2 * k
  ctx.stroke()
  ctx.restore()

  // 7. Main headline / quote text with inline [[highlight]] color support
  const hasCta = Boolean(st.ctaText.trim())
  const ctaH = 50 * k
  const ctaY = cardBottom - (hasBottomBar ? 92 * k : 108 * k)
  const textTop = fy + fh + 20 * k
  const textBottom = hasCta ? ctaY - 16 * k : cardBottom - 28 * k
  const textBandH = Math.max(80 * k, textBottom - textTop)
  const maxTextW = size - 150 * k

  if (st.headline.trim()) {
    ctx.save()
    let fSize = st.headlineSize * k
    let lines: LineRun[][] = []
    let lineH = fSize * 1.32
    let bgPadX = st.highlightStyle === 'bg' ? 12 * k : 0
    while (fSize >= 24 * k) {
      ctx.font = `700 ${fSize}px "Siyam Rupali", sans-serif`
      bgPadX = st.highlightStyle === 'bg' ? Math.max(6 * k, fSize * 0.22) : 0
      lines = layoutRichLines(ctx, st.headline, maxTextW, bgPadX)
      lineH = fSize * 1.32
      if (lines.length * lineH <= textBandH) break
      fSize -= 2 * k
    }
    const totalH = lines.length * lineH
    let startY = textTop + (textBandH - totalH) / 2 + lineH * 0.5
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'

    for (const runs of lines) {
      const totalW = runs.reduce((acc, r) => acc + r.gapBefore + r.w + (r.hl ? bgPadX * 2 : 0), 0)
      let curX = size / 2 - totalW / 2
      for (const r of runs) {
        curX += r.gapBefore
        if (r.hl && st.highlightStyle === 'bg') {
          ctx.save()
          ctx.shadowColor = 'transparent'
          roundRectPath(ctx, curX, startY - lineH * 0.43, r.w + bgPadX * 2, lineH * 0.86, 10 * k)
          ctx.fillStyle = st.highlightBg
          ctx.fill()
          ctx.restore()

          ctx.fillStyle = st.highlightColor
          ctx.shadowColor = 'rgba(0,0,0,0.22)'
          ctx.shadowBlur = 4 * k
          ctx.shadowOffsetY = 1 * k
          ctx.fillText(r.text, curX + bgPadX, startY)
          curX += r.w + bgPadX * 2
        } else {
          ctx.fillStyle = r.hl ? st.highlightColor : st.headlineColor
          ctx.shadowColor = 'rgba(0,0,0,0.32)'
          ctx.shadowBlur = 8 * k
          ctx.shadowOffsetY = 2 * k
          ctx.fillText(r.text, curX, startY)
          curX += r.w
        }
      }
      startY += lineH
    }
    ctx.restore()
  }

  // 8. Bottom CTA pill badge
  if (hasCta) {
    ctx.save()
    const cFont = 26 * k
    ctx.font = `700 ${cFont}px "Siyam Rupali", sans-serif`
    const tw = ctx.measureText(st.ctaText.trim()).width
    const bw = Math.max(310 * k, Math.min(780 * k, tw + 80 * k))
    const bh = ctaH
    const bx = (size - bw) / 2
    const by = ctaY

    roundRectPath(ctx, bx, by, bw, bh, bh / 2)
    ctx.fillStyle = st.accentColor
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.lineWidth = 2.2 * k
    ctx.stroke()

    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(st.ctaText.trim(), size / 2, by + bh / 2 + 1 * k)
    ctx.restore()
  }

  // 9. Very-bottom white strip for link or motto (বাণী)
  if (hasBottomBar) {
    ctx.save()
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, cardBottom, size, bottomBarH)
    ctx.fillStyle = st.accentColor
    ctx.globalAlpha = 0.25
    ctx.fillRect(0, cardBottom, size, 2 * k)
    ctx.globalAlpha = 1

    const bText = st.bottomBarText.trim()
    let bFont = 24 * k
    const maxBW = size - 64 * k
    ctx.font = `700 ${bFont}px "Siyam Rupali", sans-serif`
    while (ctx.measureText(bText).width > maxBW && bFont > 13 * k) {
      bFont -= 1.2 * k
      ctx.font = `700 ${bFont}px "Siyam Rupali", sans-serif`
    }
    ctx.fillStyle = st.bottomBarColor || '#18181b'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(bText, size / 2, cardBottom + bottomBarH / 2 + 3 * k)
    ctx.restore()
  }
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result || ''))
    r.onerror = rej
    r.readAsDataURL(file)
  })
}

export function Photocard() {
  const cachedSite = readSiteCache()
  const todayBn = new Date().toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' })

  const [st, setSt] = useState<CardState>({
    dateText: todayBn,
    logoUrl: cachedSite?.logo || '',
    logoText: 'সিজিপিআই প্রেসক্লাব',
    photoUrl: '',
    photoZoom: 1,
    photoX: 50,
    photoY: 35,
    headline: 'ক্যাম্পাস সংবাদের জন্য [[কুমিল্লা পলিটেকনিক প্রেসক্লাবের]] সাথেই থাকুন',
    headlineSize: 52,
    headlineColor: '#fde047',
    highlightColor: '#ffffff',
    highlightStyle: 'text',
    highlightBg: '#dc2626',
    ctaText: 'নিউজ লিংক কমেন্টে',
    bottomBarText: 'সত্য ও বস্তুনিষ্ঠ সংবাদে ক্যাম্পাসের কণ্ঠস্বর • কুমিল্লা পলিটেকনিক প্রেসক্লাব',
    bottomBarColor: '#990f15',
    themeColor: '#990f15',
    accentColor: '#dc2626',
  })

  const previewRef = useRef<HTMLCanvasElement>(null)
  const headlineRef = useRef<HTMLTextAreaElement>(null)
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null)
  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null)
  const [fontsReady, setFontsReady] = useState(false)
  const [busy, setBusy] = useState<'png' | 'jpg' | null>(null)

  const set = <K extends keyof CardState>(k: K, v: CardState[K]) => setSt(prev => ({ ...prev, [k]: v }))

  useEffect(() => {
    document.fonts?.ready.then(() => setFontsReady(true)).catch(() => setFontsReady(true))
    if (!cachedSite?.logo) {
      api('/site').then(d => {
        if (d?.logo) setSt(prev => (prev.logoUrl ? prev : { ...prev, logoUrl: d.logo }))
      }).catch(() => { })
    }
  }, [])

  useEffect(() => {
    let ok = true
    loadImage(st.logoUrl).then(img => { if (ok) setLogoImg(img) })
    return () => { ok = false }
  }, [st.logoUrl])

  useEffect(() => {
    let ok = true
    loadImage(st.photoUrl).then(img => { if (ok) setPhotoImg(img) })
    return () => { ok = false }
  }, [st.photoUrl])

  useEffect(() => {
    if (!previewRef.current) return
    renderPhotocard(previewRef.current, 1080, st, logoImg, photoImg)
  }, [st, logoImg, photoImg, fontsReady])

  const pickFile = async (e: React.ChangeEvent<HTMLInputElement>, key: 'logoUrl' | 'photoUrl', msg: string) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const url = await readAsDataUrl(file)
      set(key, url)
      toast(msg)
    } catch {
      toast('ছবি লোড করা যায়নি')
    }
  }

  const toggleHighlightSelection = () => {
    const el = headlineRef.current
    const v = st.headline
    if (!el) return
    const s = el.selectionStart ?? v.length
    const e = el.selectionEnd ?? v.length
    if (s === e) {
      const snippet = '[[হাইলাইট]]'
      const next = v.slice(0, s) + snippet + v.slice(e)
      set('headline', next)
      requestAnimationFrame(() => {
        el.focus()
        el.setSelectionRange(s + 2, s + snippet.length - 2)
      })
      return
    }
    const sel = v.slice(s, e)
    const unwrapped = sel.startsWith('[[') && sel.endsWith(']]') ? sel.slice(2, -2) : `[[${sel}]]`
    const next = v.slice(0, s) + unwrapped + v.slice(e)
    set('headline', next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(s, s + unwrapped.length)
    })
  }

  const clearHighlights = () => {
    set('headline', st.headline.replace(/\[\[([\s\S]*?)\]\]/g, '$1'))
  }

  const download4k = async (fmt: 'png' | 'jpg') => {
    setBusy(fmt)
    try {
      if (document.fonts?.ready) await document.fonts.ready
      const [freshLogo, freshPhoto] = await Promise.all([
        logoImg ? Promise.resolve(logoImg) : loadImage(st.logoUrl),
        photoImg ? Promise.resolve(photoImg) : loadImage(st.photoUrl),
      ])
      const cv = document.createElement('canvas')
      renderPhotocard(cv, 3840, st, freshLogo, freshPhoto)
      const mime = fmt === 'png' ? 'image/png' : 'image/jpeg'
      const blob = await new Promise<Blob | null>(res => cv.toBlob(res, mime, fmt === 'jpg' ? 0.96 : undefined))
      if (!blob) throw new Error('export failed')
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `cgpi-photocard-4k-${Date.now()}.${fmt}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 15000)
      toast(`4K ${fmt.toUpperCase()} (3840×3840) ডাউনলোড শুরু হয়েছে`)
    } catch (err) {
      console.error(err)
      toast('4K ডাউনলোড তৈরি করা যায়নি')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="min-h-screen bg-off/60 overflow-x-hidden">
      <header className="bg-white border-b-2 border-ink">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-bold text-red leading-snug">ফটোকার্ড মেকার (4K UHD)</h1>
            <p className="text-xs sm:text-sm text-mute leading-snug">কুমিল্লা সরকারি পলিটেকনিক ইনস্টিটিউট প্রেসক্লাব — লগইন ছাড়াই তাৎক্ষণিক নিউজ ফটোকার্ড তৈরি ও 4K ডাউনলোড</p>
          </div>
          <Link to="/" className="btn2 text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 bg-white shrink-0 w-full sm:w-auto">
            <Fi n="home" />মূল পোর্টালে ফিরুন
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-3 sm:px-4 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        <section className="lg:col-span-6 lg:sticky lg:top-4 space-y-3 min-w-0">
          <div className="bg-white border border-line p-2 sm:p-3 shadow-sm max-w-[440px] lg:max-w-none mx-auto">
            <canvas ref={previewRef} className="w-full h-auto aspect-square block border border-line bg-white" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 max-w-[440px] lg:max-w-none mx-auto">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => download4k('png')}
              className="btn w-full text-sm inline-flex items-center justify-center gap-2 font-bold disabled:opacity-60"
            >
              <Fi n="picture" />{busy === 'png' ? '4K তৈরি হচ্ছে…' : '4K PNG ডাউনলোড'}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => download4k('jpg')}
              className="btn2 bg-white w-full text-sm inline-flex items-center justify-center gap-2 font-bold disabled:opacity-60"
            >
              <Fi n="picture" />{busy === 'jpg' ? '4K তৈরি হচ্ছে…' : '4K JPG ডাউনলোড'}
            </button>
          </div>
          <p className="text-[11px] text-mute text-center">আউটপুট রেজোলিউশন: 3840 × 3840 পিক্সেল (Full 4K UHD)</p>
        </section>

        <section className="lg:col-span-6 space-y-4 min-w-0">
          <div className="bg-white border border-line p-3.5 sm:p-4 space-y-3">
            <h2 className="font-bold text-base sm:text-lg border-b border-line pb-1.5">১. উপরের তারিখ ও লোগো</h2>
            <label className="block">
              <span className="text-xs text-mute">তারিখ (খালি রাখলে দেখাবে না)</span>
              <input className="inp mt-1 text-sm" value={st.dateText} onChange={e => set('dateText', e.target.value)} placeholder="২৩ মার্চ ২০২৬" />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <label className="block min-w-0">
                <span className="text-xs text-mute block mb-1">লোগো ছবি আপলোড (PNG/JPG)</span>
                <input type="file" accept="image/*" className="block w-full max-w-full text-xs" onChange={e => pickFile(e, 'logoUrl', 'লোগো যোগ হয়েছে')} />
              </label>
              <label className="block min-w-0">
                <span className="text-xs text-mute">বিকল্প লোগো টেক্সট (ছবি না দিলে)</span>
                <input className="inp mt-1 text-sm" value={st.logoText} onChange={e => set('logoText', e.target.value)} placeholder="সিজিপিআই প্রেসক্লাব" />
              </label>
            </div>
            {st.logoUrl && (
              <div className="flex items-center justify-between gap-2 bg-off border border-line px-3 py-2">
                <img src={st.logoUrl} alt="লোগো" className="h-8 w-auto max-w-[160px] object-contain" />
                <button type="button" onClick={() => set('logoUrl', '')} className="text-red text-xs inline-flex items-center gap-1 shrink-0">
                  <Fi n="trash" />লোগো সরান
                </button>
              </div>
            )}
          </div>

          <div className="bg-white border border-line p-3.5 sm:p-4 space-y-3">
            <h2 className="font-bold text-base sm:text-lg border-b border-line pb-1.5">২. মূল ছবি</h2>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="btn cursor-pointer inline-flex items-center justify-center gap-1.5 text-sm w-full sm:w-auto">
                <Fi n="picture" />{st.photoUrl ? 'অন্য ছবি নির্বাচন করুন' : 'ছবি আপলোড করুন'}
                <input type="file" accept="image/*" className="hidden" onChange={e => pickFile(e, 'photoUrl', 'ছবি যোগ হয়েছে')} />
              </label>
              {st.photoUrl && (
                <button type="button" onClick={() => set('photoUrl', '')} className="text-red text-xs inline-flex items-center gap-1">
                  <Fi n="trash" />ছবি সরান
                </button>
              )}
            </div>
            {st.photoUrl && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
                <label className="block">
                  <span className="text-mute">জুম ({st.photoZoom.toFixed(1)}x)</span>
                  <input type="range" min={1} max={2.5} step={0.05} value={st.photoZoom} onChange={e => set('photoZoom', Number(e.target.value))} className="w-full accent-red" />
                </label>
                <label className="block">
                  <span className="text-mute">ডানে-বামে ({st.photoX}%)</span>
                  <input type="range" min={0} max={100} value={st.photoX} onChange={e => set('photoX', Number(e.target.value))} className="w-full accent-red" />
                </label>
                <label className="block">
                  <span className="text-mute">উপর-নিচ ({st.photoY}%)</span>
                  <input type="range" min={0} max={100} value={st.photoY} onChange={e => set('photoY', Number(e.target.value))} className="w-full accent-red" />
                </label>
              </div>
            )}
          </div>

          <div className="bg-white border border-line p-3.5 sm:p-4 space-y-3">
            <h2 className="font-bold text-base sm:text-lg border-b border-line pb-1.5">৩. শিরোনাম, হাইলাইট ও নিচের ব্যাজ</h2>
            <label className="block">
              <span className="text-xs text-mute">মূল শিরোনাম / উদ্ধৃতি (যেকোনো অংশ রঙিন করতে `[[লেখা]]` ব্যবহার করুন)</span>
              <textarea ref={headlineRef} rows={3} className="inp mt-1 text-sm" value={st.headline} onChange={e => set('headline', e.target.value)} placeholder="সংবাদের শিরোনাম লিখুন…" />
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleHighlightSelection}
                className="btn2 text-xs px-2.5 py-1.5 inline-flex items-center gap-1 border-red text-red bg-white"
                title="আগে লেখা সিলেক্ট করে এই বাটনে চাপুন"
              >
                <Fi n="pencil" />সিলেক্ট করা লেখা হাইলাইট (`[[ ]]`)
              </button>
              {/\[\[[\s\S]*?\]\]/.test(st.headline) && (
                <button type="button" onClick={clearHighlights} className="btn2 text-xs px-2.5 py-1.5 bg-white">
                  হাইলাইট সরান
                </button>
              )}
            </div>

            <div className="border border-line bg-off/50 p-3 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-ink">হাইলাইট করা অংশের ধরন (`[[...]]`):</span>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => set('highlightStyle', 'text')} className={'px-2.5 py-1 border ' + (st.highlightStyle === 'text' ? 'bg-red text-white border-red' : 'bg-white border-line')}>
                    শুধু লেখার রঙ
                  </button>
                  <button type="button" onClick={() => set('highlightStyle', 'bg')} className={'px-2.5 py-1 border ' + (st.highlightStyle === 'bg' ? 'bg-red text-white border-red' : 'bg-white border-line')}>
                    ব্যাকগ্রাউন্ড বক্সসহ
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-mute">হাইলাইট লেখার রঙ:</span>
                {[['#ffffff', 'সাদা'], ['#fde047', 'হলুদ'], ['#7dd3fc', 'আকাশি'], ['#86efac', 'হালকা সবুজ'], ['#18181b', 'কালো']].map(([c, l]) => (
                  <button key={c} type="button" onClick={() => set('highlightColor', c)} className={'px-2 py-1 border ' + (st.highlightColor === c ? 'border-red font-bold bg-white' : 'border-line bg-white')}>
                    {l}
                  </button>
                ))}
                <input type="color" aria-label="হাইলাইট লেখার কাস্টম রঙ" value={st.highlightColor} onChange={e => set('highlightColor', e.target.value)} className="h-7 w-9 border border-line cursor-pointer" />
              </div>
              {st.highlightStyle === 'bg' && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-mute">হাইলাইট বক্সের রঙ:</span>
                  {[['#dc2626', 'লাল'], ['#18181b', 'কালো'], ['#facc15', 'হলুদ'], ['#1d4ed8', 'নীল'], ['#ffffff', 'সাদা']].map(([c, l]) => (
                    <button key={c} type="button" onClick={() => set('highlightBg', c)} className={'px-2 py-1 border ' + (st.highlightBg === c ? 'border-red font-bold bg-white' : 'border-line bg-white')}>
                      {l}
                    </button>
                  ))}
                  <input type="color" aria-label="হাইলাইট বক্সের কাস্টম রঙ" value={st.highlightBg} onChange={e => set('highlightBg', e.target.value)} className="h-7 w-9 border border-line cursor-pointer" />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <label className="block text-xs">
                <span className="text-mute">লেখার আকার ({st.headlineSize}px)</span>
                <input type="range" min={34} max={76} value={st.headlineSize} onChange={e => set('headlineSize', Number(e.target.value))} className="w-full accent-red mt-1" />
              </label>
              <div className="text-xs">
                <span className="text-mute block mb-1">মূল লেখার রঙ</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[['#fde047', 'হলুদ'], ['#ffffff', 'সাদা'], ['#fef08a', 'হালকা হলুদ']].map(([c, l]) => (
                    <button key={c} type="button" onClick={() => set('headlineColor', c)} className={'px-2.5 py-1 border ' + (st.headlineColor === c ? 'border-red font-bold bg-off' : 'border-line')}>
                      {l}
                    </button>
                  ))}
                  <input type="color" aria-label="কাস্টম লেখার রঙ" value={st.headlineColor} onChange={e => set('headlineColor', e.target.value)} className="h-7 w-9 border border-line cursor-pointer" />
                </div>
              </div>
            </div>
            <label className="block">
              <span className="text-xs text-mute">নিচের ব্যাজ টেক্সট (খালি রাখলে লুকানো থাকবে)</span>
              <input className="inp mt-1 text-sm" value={st.ctaText} onChange={e => set('ctaText', e.target.value)} placeholder="নিউজ লিংক কমেন্টে" />
            </label>
            <div className="border-t border-line pt-3 space-y-2">
              <label className="block">
                <span className="text-xs font-bold text-ink">একদম নিচের সাদা অংশ — লিংক বা বাণী (খালি রাখলে লুকানো থাকবে)</span>
                <input className="inp mt-1 text-sm" value={st.bottomBarText} onChange={e => set('bottomBarText', e.target.value)} placeholder="যেমন: www.cgpipressclub.com অথবা একটি বাণী" />
              </label>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-mute">সাদা অংশের লেখার রঙ:</span>
                {[['#990f15', 'গাঢ় লাল'], ['#18181b', 'কালো'], ['#0f294a', 'গাঢ় নীল']].map(([c, l]) => (
                  <button key={c} type="button" onClick={() => set('bottomBarColor', c)} className={'px-2 py-1 border ' + (st.bottomBarColor === c ? 'border-red font-bold bg-off' : 'border-line bg-white')}>
                    {l}
                  </button>
                ))}
                <input type="color" aria-label="সাদা অংশের কাস্টম লেখার রঙ" value={st.bottomBarColor} onChange={e => set('bottomBarColor', e.target.value)} className="h-7 w-9 border border-line cursor-pointer" />
              </div>
            </div>
          </div>

          <div className="bg-white border border-line p-3.5 sm:p-4 space-y-3">
            <h2 className="font-bold text-base sm:text-lg border-b border-line pb-1.5">৪. কার্ডের থিম ও রঙ</h2>
            <div className="flex flex-wrap gap-2">
              {THEMES.map(t => (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => setSt(prev => ({ ...prev, themeColor: t.theme, accentColor: t.accent }))}
                  className={'px-3 py-1.5 text-xs border inline-flex items-center gap-1.5 ' + (st.themeColor === t.theme ? 'border-ink font-bold bg-off' : 'border-line')}
                >
                  <span className="w-3 h-3 rounded-full inline-block" style={{ background: t.theme }} />
                  {t.name}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-4 text-xs pt-1">
              <label className="inline-flex items-center gap-2">
                <span className="text-mute">নিচের মূল রঙ:</span>
                <input type="color" value={st.themeColor} onChange={e => set('themeColor', e.target.value)} className="h-7 w-10 border border-line cursor-pointer" />
              </label>
              <label className="inline-flex items-center gap-2">
                <span className="text-mute">অ্যাক্সেন্ট / বর্ডার রঙ:</span>
                <input type="color" value={st.accentColor} onChange={e => set('accentColor', e.target.value)} className="h-7 w-10 border border-line cursor-pointer" />
              </label>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
