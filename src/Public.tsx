import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Fragment, useEffect, useRef, useState } from 'react'
import { api, useQ, dt, L, cl, Fi, toast, renderRichText, prefetch, primeCache } from './lib'
import { InlineAdBanner, readSiteCache } from './Ads'
const SITE_NAME = 'কুমিল্লা সরকারি পলিটেকনিক ইনস্টিটিউট প্রেসক্লাব'
const REL = ['সাংবাদিক', 'সদস্য', 'শিক্ষক', 'শিক্ষার্থী', 'কর্মকর্তা', 'অতিথি', 'অন্যান্য']
function FadeImg({ s, c = '', alt = '', eager = false }: any) {
  const [ok, setOk] = useState(false)
  const ref = useRef<HTMLImageElement>(null)
  useEffect(() => { setOk(Boolean(ref.current?.complete && ref.current?.naturalWidth > 0)) }, [s])
  return <div className={'relative overflow-hidden ' + c}>
    {!ok && <div className="shimmer absolute inset-0" />}
    <img ref={ref} src={s} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} decoding="async" alt={alt} onLoad={() => setOk(true)} onError={() => setOk(true)} className={'w-full h-full object-cover object-center transition-opacity duration-300 ' + (ok ? 'opacity-100' : 'opacity-0')} />
  </div>
}
const Img = ({ s, c = '', alt = '', eager = false }: any) => s ? <FadeImg s={s} c={c} alt={alt} eager={eager} /> : <div className={'bg-off border border-line grid place-items-center text-mute ' + c}><span className="flex flex-col items-center gap-1"><Fi n="picture" c="text-2xl" /><span>ছবি নেই</span></span></div>
const Sk = () => <div className="space-y-4 py-8"><div className="shimmer h-7 w-2/3" /><div className="shimmer h-52 w-full" /><div className="grid grid-cols-3 gap-4"><div className="shimmer h-4" /><div className="shimmer h-4" /><div className="shimmer h-4" /></div></div>
const Empty = ({ m }: any) => <p className="py-16 text-center text-mute">{m}</p>
const H = ({ t, to }: any) => <div className="flex items-end justify-between border-t-2 border-ink mt-10 mb-4 pt-2"><h2 className="text-2xl font-bold border-b-2 border-red">{t}</h2>{to && <Link to={to} className="text-red text-sm inline-flex items-center gap-0.5">সব দেখুন<Fi n="angle-small-right" /></Link>}</div>
const JCard = ({ e, big, noImg }: any) => <Link to={L('/news', e.slug)} onMouseEnter={() => prefetch('/journal/' + encodeURIComponent(e.slug))} onFocus={() => prefetch('/journal/' + encodeURIComponent(e.slug))} className="block group">{!noImg && <div className="overflow-hidden"><Img s={e.cover_image} alt={e.title} eager={big} c={big ? 'h-48 sm:h-auto sm:aspect-[16/9]' : 'h-40 sm:h-auto sm:aspect-[16/10]'} /></div>}
  <p className={'text-red text-sm ' + (noImg ? '' : 'mt-2')}>{e.categories?.name || 'সংবাদ'} <span className="text-mute">• {dt(e.published_at)}</span></p>
  <h3 className={'font-bold group-hover:text-red ' + (big ? 'text-2xl sm:text-3xl md:text-4xl leading-tight' : 'text-xl')}>{e.title}</h3><p className="text-mute line-clamp-3">{e.excerpt}</p></Link>
const PCard = ({ p }: any) => <Link to={L('/people', p.slug)} onMouseEnter={() => prefetch('/people/' + encodeURIComponent(p.slug))} onFocus={() => prefetch('/people/' + encodeURIComponent(p.slug))} className="block group"><div className="h-52 sm:h-auto sm:aspect-[4/5] overflow-hidden">{p.profile_image ? <img src={p.profile_image} loading="lazy" decoding="async" alt={p.name} className={'w-full h-full ' + (/\.png(\?|$)/i.test(p.profile_image) ? 'object-contain object-bottom' : 'object-cover object-top')} /> : <Img s={null} c="h-full" />}</div>
  <h3 className="font-bold text-lg mt-2 group-hover:text-red">{p.name}</h3><p className="text-red text-sm">{p.relationship}{p.first_met_date && <span className="text-mute"> • {dt(p.first_met_date)}</span>}</p><p className="text-mute text-sm line-clamp-2">{p.introduction}</p></Link>
const MCard = ({ m }: any) => <Link to={L('/gallery', m.slug)} onMouseEnter={() => prefetch('/memories/' + encodeURIComponent(m.slug))} onFocus={() => prefetch('/memories/' + encodeURIComponent(m.slug))} className="block group"><div className="overflow-hidden"><Img s={m.memory_gallery?.[0]?.image_url} alt={m.title} c="h-44 sm:h-auto sm:aspect-[4/3]" /></div>
  <h3 className="font-bold text-lg mt-2 group-hover:text-red">{m.title}</h3><p className="text-mute text-sm">{dt(m.event_date)}</p></Link>
const Grid = ({ c, children }: any) => <div className={'grid gap-6 grid-cols-1 sm:grid-cols-2 ' + c}>{children}</div>

export function Home() {
  const home = useQ(() => api('/home').then(d => {
    if (d) {
      if (d.site) {
        primeCache('/site', d.site)
        try { localStorage.setItem('tt_site', JSON.stringify(d.site)) } catch { }
        window.dispatchEvent(new Event('site-primed'))
      }
      if (d.journal) primeCache('/journal?limit=9', d.journal)
      if (d.people) primeCache('/people?limit=4', d.people)
      if (d.memories) primeCache('/memories?limit=4', d.memories)
    }
    return d
  }), [], '/home')
  if (home === undefined) return <Sk />
  const j = home?.journal || []
  const p = home?.people || []
  const m = home?.memories || []
  const [f, ...r] = j
  const side = r.slice(0, 4)
  return <div>
    {f ? (side.length ? <section className="grid lg:grid-cols-3 gap-8 py-6"><div className="lg:col-span-2"><JCard e={f} big /></div>
      <aside className="lg:border-l lg:border-line lg:pl-6"><div className="flex items-center justify-between border-b-2 border-red pb-1.5 mb-3"><h2 className="text-lg font-bold text-red">সাম্প্রতিক সংবাদ</h2><Link to="/news" className="text-xs text-red inline-flex items-center gap-0.5">সব দেখুন<Fi n="angle-small-right" /></Link></div><div className="divide-y divide-line">{side.map((e: any) => <div key={e.id} className="py-3 first:pt-0"><JCard e={e} noImg /></div>)}</div></aside></section>
      : <section className="py-6"><JCard e={f} big /></section>)
      : <Empty m="এখনো কোনো সংবাদ প্রকাশিত হয়নি। প্রশাসক প্যানেল থেকে প্রথম সংবাদটি যোগ করুন।" />}
    {r.length > 4 && <><H t="আরও সাম্প্রতিক সংবাদ" to="/news" /><Grid c="md:grid-cols-3">{r.slice(4).map((e: any) => <JCard key={e.id} e={e} />)}</Grid></>}
    <H t="সদস্য ও ব্যক্তিত্ব" to="/people" />{p?.length ? <Grid c="md:grid-cols-3 lg:grid-cols-4">{p.map((x: any) => <PCard key={x.id} p={x} />)}</Grid> : <Empty m="এখনো কোনো প্রোফাইল যোগ করা হয়নি।" />}
    <H t="ছবির গ্যালারি" to="/gallery" />{m?.length ? <Grid c="lg:grid-cols-4">{m.map((x: any) => <MCard key={x.id} m={x} />)}</Grid> : <Empty m="এখনো কোনো ছবি যোগ করা হয়নি।" />}
  </div>
}

export function Journal() {
  const [q, setQ] = useState(''); const [cat, setCat] = useState(''); const [yr, setYr] = useState(''); const [lim, setLim] = useState(9)
  const cats = useQ(() => api('/categories'), [], '/categories')
  const y = new Date().getFullYear()
  const jUrl = `/journal?limit=${lim + 1}&q=${encodeURIComponent(q)}&cat=${cat}&year=${yr}`
  const rows = useQ(() => api(jUrl), [q, cat, yr, lim], jUrl)
  return <div className="py-6"><h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-4">সাম্প্রতিক সংবাদ</h2>
    <div className="grid md:grid-cols-3 gap-3 mb-6 pb-4 border-b border-line">
      <input className="inp" placeholder="শিরোনাম বা সংবাদে খুঁজুন…" aria-label="অনুসন্ধান" value={q} onChange={e => { setQ(e.target.value); setLim(9) }} />
      <select className="inp" aria-label="বিভাগ" value={cat} onChange={e => setCat(e.target.value)}><option value="">সব বিভাগ</option>{cats?.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <select className="inp" aria-label="বছর" value={yr} onChange={e => setYr(e.target.value)}><option value="">সব বছর</option>{Array.from({ length: 10 }, (_, i) => y - i).map(v => <option key={v} value={v}>{new Date(v, 5).toLocaleDateString('bn-BD', { year: 'numeric' })}</option>)}</select></div>
    {rows === undefined ? <Sk /> : rows === null ? <Empty m="সংবাদ লোড করা যায়নি। সার্ভার চালু আছে কি না দেখুন।" /> : !rows.length ? <Empty m="কোনো সংবাদ পাওয়া যায়নি।" /> : <><Grid c="md:grid-cols-3">{rows.slice(0, lim).map((e: any) => <JCard key={e.id} e={e} />)}</Grid>
      {rows.length > lim && <div className="text-center mt-8"><button className="btn2" onClick={() => setLim(lim + 9)}>আরও দেখুন</button></div>}</>}</div>
}

export function Article() {
  const { slug } = useParams()
  const aUrl = '/journal/' + encodeURIComponent(slug || '')
  const a = useQ(() => api(aUrl), [slug], aUrl)
  const relUrl = a ? `/journal?limit=3&cat=${a.category_id || ''}&exclude=${a.id}` : ''
  const rel = useQ(() => a ? api(relUrl) : [], [a?.id], relUrl || undefined)
  if (a === undefined) return <Sk />; if (!a) return <NotFound />
  const badge = a.categories?.name ? `সংবাদ • ${a.categories.name}` : 'সংবাদ'
  return <EditorialSheet
    breadcrumb={<><Link to="/">প্রচ্ছদ</Link> / <Link to="/news">সাম্প্রতিক সংবাদ</Link>{a.categories?.name && <> / {a.categories.name}</>}</>}
    badge={badge}
    dateText={dt(a.published_at)}
    headline={a.title}
    quote={a.excerpt}
    byline={a.byline}
    body={a.content || ''}
    image={a.cover_image}
    captionTitle={a.categories?.name || 'সংবাদ'}
    captionSub={a.photo_credit}
    captionMeta={dt(a.published_at)}
    fileSlug={a.slug || 'cgpi-pressclub-news'}
    footerLabel="সংবাদ"
  >
    {!!a.journal_people?.filter((x: any) => x.people).length && <p className="mt-8 pt-3 border-t border-line">এই সংবাদে যাঁরা: {a.journal_people.filter((x: any) => x.people).map((x: any) => <Link key={x.people.slug} className="text-red mr-3" to={L('/people', x.people.slug)}>{x.people.name}</Link>)}</p>}
    {!!rel?.length && <><H t="আরও সংবাদ" /><Grid c="md:grid-cols-3">{rel.map((e: any) => <JCard key={e.id} e={e} />)}</Grid></>}
  </EditorialSheet>
}

export function People() {
  const [q, setQ] = useState(''); const [rl, setRl] = useState(''); const [so, setSo] = useState('created_at')
  const pUrl = `/people?q=${encodeURIComponent(q)}&rel=${encodeURIComponent(rl)}&sort=${so}`
  const rows = useQ(() => api(pUrl), [q, rl, so], pUrl)
  return <div className="py-6"><h2 className="text-2xl sm:text-3xl md:text-4xl font-bold">সদস্য ও ব্যক্তিত্ব</h2><p className="text-mute text-base sm:text-lg mb-4">প্রেসক্লাব সদস্য, শিক্ষক ও ক্যাম্পাসের বিশিষ্ট ব্যক্তিবর্গ।</p>
    <div className="grid md:grid-cols-[2fr_1fr] gap-3 mb-3"><input className="inp" aria-label="অনুসন্ধান" placeholder="নাম, পদবি বা বিবরণে খুঁজুন…" value={q} onChange={e => setQ(e.target.value)} />
      <select className="inp" aria-label="সাজান" value={so} onChange={e => setSo(e.target.value)}><option value="created_at">সম্প্রতি যোগ করা</option><option value="name">বর্ণানুক্রমে</option><option value="first_met_date">যুক্ত হওয়ার তারিখ</option></select></div>
    <div className="flex flex-wrap gap-1.5 sm:gap-2 mb-6 pb-4 border-b border-line">{['', ...REL].map(r => <button key={r} onClick={() => setRl(r)} className={'px-2.5 sm:px-3 py-1 text-sm sm:text-base border ' + (rl === r ? 'bg-red text-white border-red' : 'border-line')}>{r || 'সবাই'}</button>)}</div>
    {rows === undefined ? <Sk /> : rows === null ? <Empty m="তথ্য লোড করা যায়নি। সার্ভার চালু আছে কি না দেখুন।" /> : !rows.length ? <Empty m="কাউকে পাওয়া যায়নি।" /> : <Grid c="md:grid-cols-3 lg:grid-cols-4">{rows.map((p: any) => <PCard key={p.id} p={p} />)}</Grid>}</div>
}

function splitBodySegments(rawBody: string, autoInline: boolean) {
  if (!rawBody) return []
  const marker = /\n?\[\[(?:AD|বিজ্ঞাপন)\]\]\n?/gi
  if (marker.test(rawBody)) {
    return rawBody.split(marker).map(s => s.trim())
  }
  if (autoInline) {
    const paras = rawBody.trim().split(/\n\s*\n/)
    if (paras.length >= 3) {
      const mid = Math.floor(paras.length / 2)
      return [paras.slice(0, mid).join('\n\n'), paras.slice(mid).join('\n\n')]
    }
  }
  return [rawBody]
}

function BroadsheetCard({
  sheetRef, desktop, badge, dateText, headline, subtitle, quote, byline, rawBody, image,
  captionTitle, captionSub, captionMeta, footerLabel
}: any) {
  const [site, setSite] = useState<any>(() => readSiteCache())
  useEffect(() => {
    const sync = () => { const c = readSiteCache(); if (c) setSite(c) }
    window.addEventListener('site-primed', sync)
    window.addEventListener('site-updated', sync)
    return () => { window.removeEventListener('site-primed', sync); window.removeEventListener('site-updated', sync) }
  }, [])
  const segments = splitBodySegments(rawBody || '', Boolean(site?.auto_inline_ad))
  const colCls = 'prose-bn news-cols !text-[0.98rem] !leading-[1.85] text-justify gap-7 ' + (desktop ? 'columns-3' : 'sm:columns-2 lg:columns-3')
  return <div ref={sheetRef} className={'bg-white border-2 border-ink text-[#1a1a1a] shadow-sm overflow-hidden ' + (desktop ? 'w-[1120px]' : '')}>
    <div className={'text-center pt-4 pb-2 border-b-4 border-double border-ink flex items-center justify-center gap-3 ' + (desktop ? 'px-5' : 'px-4 sm:px-5')}>
      {site?.logo ? (
        site.logo_mode === 'replace' ? (
          <img src={site.logo} alt={SITE_NAME} className={(desktop ? 'h-12' : 'h-10 md:h-12') + ' w-auto object-contain'} />
        ) : (
          <><img src={site.logo} alt="" className={(desktop ? 'h-9' : 'h-7 md:h-9') + ' w-auto object-contain'} /><span className={(desktop ? 'text-2xl' : 'text-lg sm:text-xl md:text-2xl') + ' font-bold tracking-wide text-red'}>{SITE_NAME}</span></>
        )
      ) : (
        <span className={(desktop ? 'text-2xl' : 'text-lg sm:text-xl md:text-2xl') + ' font-bold tracking-wide text-red'}>{SITE_NAME}</span>
      )}
    </div>
    <div className={'border-b border-line bg-off flex flex-wrap items-center justify-between gap-2 ' + (desktop ? 'px-8' : 'px-4 sm:px-5 md:px-8')}>
      <span className={'inline-block bg-red text-white font-bold px-3 py-1 ' + (desktop ? 'text-sm' : 'text-xs md:text-sm')}>{badge}</span>
      {dateText && <span className="text-xs text-mute py-1">{dateText}</span>}
    </div>

    <div className={'grid ' + (desktop ? 'grid-cols-12 gap-6 px-8 pt-6 pb-2' : 'grid-cols-1 md:grid-cols-12 gap-5 md:gap-6 px-4 sm:px-5 md:px-8 pt-5 md:pt-6 pb-2')}>
      <aside className={'flex flex-col justify-between pb-4 ' + (desktop ? 'col-span-3 border-r border-line pr-5' : 'md:col-span-3 border-b md:border-b-0 md:border-r border-line md:pr-5')}>
        <div>
          <h1 className={(desktop ? 'text-4xl' : 'text-2xl sm:text-3xl md:text-4xl') + ' font-bold leading-[1.2] text-[#111]'}>{headline}</h1>
          {subtitle && <p className="text-sm text-mute mt-1">{subtitle}</p>}
          <div className={'w-14 border-t-2 border-red ' + (desktop ? 'my-4' : 'my-3 md:my-4')} />
          {quote && <p className={'text-[#991b1b] leading-[1.7] font-medium ' + (desktop ? 'text-[1.14rem]' : 'text-base sm:text-lg md:text-[1.14rem]')}>{quote}</p>}
        </div>
        {(captionTitle || captionSub || captionMeta) && <div className={(desktop ? 'mt-8' : 'mt-4 md:mt-8') + ' pt-3 border-t border-line text-sm text-[#1e293b]'}>
          {captionTitle && <p className="font-bold">{captionTitle}</p>}
          {captionSub && <p className="text-xs text-mute">{captionSub}</p>}
          {captionMeta && <p className="text-xs text-mute mt-0.5">{captionMeta}</p>}
        </div>}
      </aside>

      <div className={(desktop ? 'col-span-9' : 'md:col-span-9') + ' flex flex-col pb-6'}>
        {image && <figure className="mb-4 sm:mb-5">
          <img src={image} decoding="async" alt={headline} className={'w-full ' + (desktop ? 'max-h-[460px] ' : 'max-h-[210px] sm:max-h-[340px] md:max-h-[460px] ') + (/\.png(\?|$)/i.test(image) ? 'object-contain' : 'object-cover object-top')} />
          {captionSub && <figcaption className="text-xs text-mute mt-1.5">{captionSub}</figcaption>}
        </figure>}
        {byline && <div className="mb-3"><span className="inline-block font-bold text-sm text-[#111] border-b border-ink pb-0.5">{byline}</span></div>}
        {!!segments.length && <div>
          {segments.map((seg, i) => (
            <Fragment key={i}>
              {seg && <div className={colCls} dangerouslySetInnerHTML={{ __html: renderRichText(seg) }} />}
              {i < segments.length - 1 && <InlineAdBanner offset={i} staticMode={desktop} />}
            </Fragment>
          ))}
        </div>}
      </div>
    </div>

    <div className={'bg-ink text-white text-xs py-2 flex flex-wrap justify-between items-center gap-2 ' + (desktop ? 'px-8' : 'px-4 sm:px-5 md:px-8')}>
      <span>{dateText || SITE_NAME}</span>
      <span>{SITE_NAME} • {footerLabel}</span>
    </div>
  </div>
}

const BLANK_IMG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'
function dataUrlToBlob(dataUrl: string): Blob {
  const [head, b64] = dataUrl.split(',')
  const mime = head.match(/:(.*?);/)?.[1] || 'image/jpeg'
  const bin = atob(b64)
  const arr = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i)
  return new Blob([arr], { type: mime })
}
function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 15000)
}

function EditorialSheet({
  breadcrumb, badge, dateText, headline, subtitle, quote, byline, body, image,
  captionTitle, captionSub, captionMeta, fileSlug, footerLabel, children
}: any) {
  const sheetRef = useRef<HTMLDivElement>(null)
  const exportRef = useRef<HTMLDivElement>(null)
  const [dl, setDl] = useState<'jpg' | 'pdf' | null>(null)
  const needsOffscreen = dl !== null && typeof window !== 'undefined' && window.innerWidth < 1024

  useEffect(() => {
    if (!dl) return
    let cancelled = false
    const run = async () => {
      try {
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
        if (cancelled) return
        const el = exportRef.current || sheetRef.current
        if (!el) return
        if (document.fonts?.ready) await document.fonts.ready
        const imgs = [...el.querySelectorAll('img')]
        await Promise.all(imgs.map(async im => {
          if (!im.complete) await new Promise(res => { im.onload = res; im.onerror = res })
          if (im.decode) await im.decode().catch(() => { })
        }))
        if (cancelled) return
        const w = Math.max(1, el.offsetWidth), h = Math.max(1, el.offsetHeight)
        const pixelRatio = Math.max(1, Math.min(2, Math.sqrt(10_000_000 / (w * h))))
        const [{ toJpeg }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')])
        const opts = { pixelRatio, quality: 0.9, backgroundColor: '#ffffff', width: w, height: h, imagePlaceholder: BLANK_IMG }
        let dataUrl = ''
        try {
          dataUrl = await toJpeg(el, opts)
        } catch {
          dataUrl = await toJpeg(el, { ...opts, skipFonts: true })
        }
        if (!dataUrl || dataUrl === 'data:,') throw new Error('empty')
        const base = (fileSlug || 'cgpi-pressclub').replace(/[\\/:*?"<>|]/g, '-')
        if (dl === 'jpg') {
          triggerBlobDownload(dataUrlToBlob(dataUrl), base + '.jpg')
        } else {
          const pdf = new jsPDF({ orientation: w > h ? 'landscape' : 'portrait', unit: 'pt', format: [w, h] })
          pdf.addImage(dataUrl, 'JPEG', 0, 0, w, h)
          triggerBlobDownload(pdf.output('blob'), base + '.pdf')
        }
        toast(dl === 'jpg' ? 'JPG ডাউনলোড শুরু হয়েছে' : 'PDF ডাউনলোড শুরু হয়েছে')
      } catch (err) {
        console.error('Export failed:', err)
        toast('ডাউনলোড তৈরি করা যায়নি')
      } finally { if (!cancelled) setDl(null) }
    }
    run()
    return () => { cancelled = true }
  }, [dl])

  const cardProps = { badge, dateText, headline, subtitle, quote, byline, rawBody: body || '', image, captionTitle, captionSub, captionMeta, footerLabel }
  return <article className="py-6">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
      <nav className="text-sm text-mute">{breadcrumb}</nav>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={dl !== null} onClick={() => setDl('jpg')} className="btn2 text-sm inline-flex items-center gap-1.5 bg-white hover:bg-off disabled:opacity-60"><Fi n="picture" />{dl === 'jpg' ? 'তৈরি হচ্ছে…' : 'JPG ডাউনলোড'}</button>
        <button type="button" disabled={dl !== null} onClick={() => setDl('pdf')} className="btn text-sm inline-flex items-center gap-1.5 disabled:opacity-60"><Fi n="file-pdf" />{dl === 'pdf' ? 'তৈরি হচ্ছে…' : 'PDF ডাউনলোড'}</button>
      </div>
    </div>

    <BroadsheetCard sheetRef={sheetRef} desktop={false} {...cardProps} />
    {needsOffscreen && <div aria-hidden="true" style={{ position: 'fixed', left: '-10000px', top: 0, width: '1120px', pointerEvents: 'none' }}>
      <BroadsheetCard sheetRef={exportRef} desktop={true} {...cardProps} />
    </div>}
    {children}
  </article>
}

export function Person() {
  const { slug } = useParams()
  const pUrl = '/people/' + encodeURIComponent(slug || '')
  const p = useQ(() => api(pUrl), [slug], pUrl)
  if (p === undefined) return <Sk />; if (!p) return <NotFound />
  const ms = (p.memory_people || []).map((x: any) => x.memories).filter((x: any) => x), js = (p.journal_people || []).map((x: any) => x.journal_entries).filter((x: any) => x)
  return <EditorialSheet
    breadcrumb={<><Link to="/">প্রচ্ছদ</Link> / <Link to="/people">সদস্য ও ব্যক্তিত্ব</Link> / {p.name}</>}
    badge={`সদস্য ও ব্যক্তিত্ব${p.relationship ? ` • ${p.relationship}` : ''}`}
    dateText={dt(p.first_met_date)}
    headline={p.headline || p.name}
    subtitle={p.nickname ? `পদবি / পরিচিতি: ${p.nickname}` : ''}
    quote={p.introduction}
    byline={p.byline}
    body={p.biography || ''}
    image={p.profile_image}
    captionTitle={p.name}
    captionSub={p.photo_credit || p.relationship}
    captionMeta={p.first_met_date ? `যুক্ত হওয়ার তারিখ: ${dt(p.first_met_date)}` : ''}
    fileSlug={p.slug || p.name || 'cgpi-pressclub-member'}
    footerLabel="সদস্য ও ব্যক্তিত্ব"
  >
    {!!p.person_gallery?.length && <><H t="আলোকচিত্র" /><Grid c="md:grid-cols-3">{p.person_gallery.map((g: any) => <figure key={g.id}><Img s={g.image_url} alt={g.caption || p.name} c="h-44 sm:h-auto sm:aspect-[4/3]" />{g.caption && <figcaption className="text-sm text-mute pt-1.5">{g.caption}</figcaption>}</figure>)}</Grid></>}
    {!!ms.length && <><H t="সম্পর্কিত গ্যালারি" /><ul>{ms.map((m: any) => <li key={m.slug}><Link className="text-red" to={L('/gallery', m.slug)}>{m.title}</Link></li>)}</ul></>}
    {!!js.length && <><H t="যে সংবাদে এঁর কথা আছে" /><ul>{js.map((m: any) => <li key={m.slug}><Link className="text-red" to={L('/news', m.slug)}>{m.title}</Link></li>)}</ul></>}
  </EditorialSheet>
}

export function Memories() {
  const [yr, setYr] = useState(''); const [q, setQ] = useState(''); const y = new Date().getFullYear()
  const mUrl = `/memories?q=${encodeURIComponent(q)}&year=${yr}`
  const rows = useQ(() => api(mUrl), [yr, q], mUrl)
  return <div className="py-6"><h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-4">ছবির গ্যালারি</h2><div className="grid md:grid-cols-[2fr_1fr] gap-3 mb-6 pb-4 border-b border-line">
    <input className="inp" aria-label="অনুসন্ধান" placeholder="ছবির অ্যালবাম খুঁজুন…" value={q} onChange={e => setQ(e.target.value)} />
    <select className="inp" aria-label="বছর" value={yr} onChange={e => setYr(e.target.value)}><option value="">সব বছর</option>{Array.from({ length: 30 }, (_, i) => y - i).map(v => <option key={v} value={v}>{new Date(v, 5).toLocaleDateString('bn-BD', { year: 'numeric' })}</option>)}</select></div>
    {rows === undefined ? <Sk /> : rows === null ? <Empty m="গ্যালারি লোড করা যায়নি। সার্ভার চালু আছে কি না দেখুন।" /> : !rows.length ? <Empty m="কোনো ছবি বা অ্যালবাম পাওয়া যায়নি।" /> : <Grid c="md:grid-cols-3">{rows.map((m: any) => <MCard key={m.id} m={m} />)}</Grid>}</div>
}

export function Memory() {
  const { slug } = useParams()
  const mUrl = '/memories/' + encodeURIComponent(slug || '')
  const m = useQ(() => api(mUrl), [slug], mUrl)
  if (m === undefined) return <Sk />; if (!m) return <NotFound />
  const lead = m.memory_gallery?.[0]
  return <EditorialSheet
    breadcrumb={<><Link to="/">প্রচ্ছদ</Link> / <Link to="/gallery">ছবির গ্যালারি</Link> / {m.title}</>}
    badge="ছবির গ্যালারি"
    dateText={dt(m.event_date)}
    headline={m.title}
    quote={m.excerpt}
    byline={m.byline}
    body={m.description || ''}
    image={lead?.image_url}
    captionTitle={m.title}
    captionSub={m.photo_credit || lead?.caption}
    captionMeta={dt(m.event_date)}
    fileSlug={m.slug || 'gallery'}
    footerLabel="ছবির গ্যালারি"
  >
    {!!(m.memory_people || []).filter((x: any) => x.people).length && <p className="mt-6 pt-3 border-t border-line">সংশ্লিষ্ট ব্যক্তিবর্গ: {m.memory_people.filter((x: any) => x.people).map((x: any) => <Link key={x.people.slug} className="text-red mr-3" to={L('/people', x.people.slug)}>{x.people.name}</Link>)}</p>}
    {!!m.memory_gallery?.length && <><H t="গ্যালারির ছবি" /><div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mt-4">{m.memory_gallery.map((g: any) => <figure key={g.id}><Img s={g.image_url} alt={g.caption || m.title} c="h-44 sm:h-auto sm:aspect-[4/3]" />{g.caption && <figcaption className="text-sm text-mute pt-1.5">{g.caption}</figcaption>}</figure>)}</div></>}
  </EditorialSheet>
}

export function Search() {
  const [sp] = useSearchParams(); const q = cl(sp.get('q') || '')
  const r = useQ(() => api('/search?q=' + encodeURIComponent(q)), [q])
  return <div className="py-6"><h2 className="text-2xl sm:text-3xl font-bold">“{q}” — অনুসন্ধানের ফলাফল</h2>{r === undefined ? <Sk /> : !r || !((r.j?.length || 0) + (r.p?.length || 0) + (r.m?.length || 0)) ? <Empty m="কিছু পাওয়া যায়নি। অন্য শব্দে চেষ্টা করুন।" /> : <>
    {!!r.j?.length && <><H t="সংবাদ" /><Grid c="md:grid-cols-3">{r.j.map((e: any) => <JCard key={e.id} e={e} />)}</Grid></>}
    {!!r.p?.length && <><H t="সদস্য ও ব্যক্তিত্ব" /><Grid c="md:grid-cols-3 lg:grid-cols-4">{r.p.map((e: any) => <PCard key={e.id} p={e} />)}</Grid></>}
    {!!r.m?.length && <><H t="ছবির গ্যালারি" /><Grid c="md:grid-cols-3">{r.m.map((e: any) => <MCard key={e.id} m={e} />)}</Grid></>}</>}</div>
}
const DEFAULT_ABOUT_BIO = `কুমিল্লা সরকারি পলিটেকনিক ইনস্টিটিউট প্রেসক্লাব একটি ডিজিটাল ক্যাম্পাস সংবাদপত্র ও সাংবাদিকতা প্ল্যাটফর্ম। ক্যাম্পাসের সাম্প্রতিক ঘটনা, শিক্ষা ও প্রযুক্তিবিষয়ক সংবাদ, শিক্ষার্থীদের অর্জন এবং গুরুত্বপূর্ণ তথ্যসমূহ ঐতিহ্যবাহী বাংলা সংবাদপত্রের আদলে পাঠকদের সামনে তুলে ধরাই আমাদের মূল লক্ষ্য।

<h4>সংবাদ</h4>
এই বিভাগে ক্যাম্পাস সংবাদ, জাতীয় ও শিক্ষাবিষয়ক খবর, প্রযুক্তি, খেলাধুলা, মতামত এবং বিশেষ প্রতিবেদন ক্যাটাগরি অনুযায়ী প্রকাশিত হয়। প্রতিটি সংবাদ পত্রিকার কলামের মতো সাজানো থাকে এবং লেখার মাঝে ছবি ও উপ-শিরোনাম যুক্ত করা যায়।

<h4>সদস্য ও ব্যক্তিত্ব</h4>
কুমিল্লা সরকারি পলিটেকনিক ইনস্টিটিউট প্রেসক্লাবের সদস্য, সংবাদকর্মী, শিক্ষক, কৃতি শিক্ষার্থী ও ক্যাম্পাসের বিশিষ্ট ব্যক্তিবর্গের পরিচিতি, সাক্ষাৎকার ও বিশেষ ফিচার এই অংশে সংরক্ষিত থাকে।

<h4>ছবির গ্যালারি</h4>
ক্যাম্পাসের বিশেষ অনুষ্ঠান, সেমিনার, সাংস্কৃতিক আয়োজন ও গুরুত্বপূর্ণ মুহূর্তের আলোকচিত্র এবং প্রতিবেদন তারিখ অনুযায়ী ছবির গ্যালারিতে সংরক্ষণ করা হয়।

<h4>সংরক্ষণ ও ডাউনলোড</h4>
এই পোর্টালের প্রতিটি সংবাদ, ফিচার, গ্যালারি এবং পরিচিতি পাতা মোবাইল বা ডেস্কটপ থেকে সরাসরি পত্রিকার পাতার আদলে JPG ছবি ও PDF ফাইল হিসেবে ডাউনলোড ও সংরক্ষণ করা যায়।`

export function About() {
  const a = useQ(() => api('/about'), [], '/about')
  if (a === undefined) return <Sk />
  const name = a?.name || SITE_NAME
  const quote = a?.tagline || 'কুমিল্লা সরকারি পলিটেকনিক ইনস্টিটিউটের ক্যাম্পাস সংবাদ, শিক্ষার্থীদের কণ্ঠস্বর ও বস্তুনিষ্ঠ সাংবাদিকতার বিশ্বস্ত ডিজিটাল মাধ্যম।'
  const bio = a?.bio || DEFAULT_ABOUT_BIO
  return <EditorialSheet
    breadcrumb={<><Link to="/">প্রচ্ছদ</Link> / আমাদের সম্পর্কে</>}
    badge="আমাদের সম্পর্কে"
    dateText={a?.location}
    headline={name}
    quote={quote}
    body={bio}
    image={a?.photo}
    captionTitle={name}
    captionSub={a?.location}
    captionMeta={a?.email}
    fileSlug="amader-shomporke"
    footerLabel="আমাদের সম্পর্কে"
  />
}
export const NotFound = () => <div className="text-center py-24"><h2 className="text-7xl font-bold text-red">৪০৪</h2><p className="text-xl my-3">দুঃখিত, এই পাতাটি খুঁজে পাওয়া যায়নি।</p><Link to="/" className="btn inline-flex items-center gap-1.5"><Fi n="home" />প্রচ্ছদে ফিরুন</Link></div>
