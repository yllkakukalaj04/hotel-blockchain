import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { Routes, Route, Link, useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { supabase } from './supabase'
import { verifyTar, txUrl } from './tar'

const AuthCtx = createContext({ user: null })
const useAuth = () => useContext(AuthCtx)

const THEMES = [
  ['light', 'Dritë', '#1d4ed8'],
  ['dark', 'Natë', '#0f172a'],
  ['ocean', 'Oqean', '#0891b2'],
  ['forest', 'Pyll', '#047857'],
]

const ICONS = {
  WiFi: '📶',
  Mëngjes: '🍳',
  Parking: '🅿️',
  Spa: '💆',
  Restorant: '🍽️',
  Terrasë: '🌇',
  Kuzhinë: '👨‍🍳',
  Oxhak: '🔥',
  Sallë: '🏛️',
  Pishinë: '🏊',
  Fitnes: '🏋️',
  Bar: '🍸',
  Klimë: '❄️',
}

function readList(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || '[]')
  } catch {
    return []
  }
}

function addDays(str, n) {
  const d = new Date(str + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return d.toLocaleDateString('sv-SE')
}

function nightsBetween(a, b) {
  return Math.max(0, Math.round((new Date(b) - new Date(a)) / 86400000))
}

function Img({ src, alt, className }) {
  const [failed, setFailed] = useState(false)
  if (failed || !src) {
    return (
      <div className={`${className} bg-gradient-to-br from-brand-soft to-line flex items-center justify-center text-4xl`}>
        🏨
      </div>
    )
  }
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={className} />
}

const Stars = ({ n }) => (
  <span className="text-amber-500">
    {'★'.repeat(n)}
    <span className="text-muted opacity-40">{'★'.repeat(5 - n)}</span>
  </span>
)

const Chip = ({ children }) => (
  <span className="text-xs bg-brand-soft text-brand px-2 py-1 rounded-full">
    {ICONS[children] || '✔️'} {children}
  </span>
)

function ThemeMenu() {
  const [open, setOpen] = useState(false)
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('theme') || 'light'
    } catch {
      return 'light'
    }
  })

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('theme', theme)
    } catch {}
  }, [theme])

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="text-sm font-medium bg-brand-soft text-brand px-3 py-2 rounded-lg">
        🎨 Fonti
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-44 bg-card border border-line rounded-xl shadow-lg p-2 z-50">
            {THEMES.map(([key, label, color]) => (
              <button
                key={key}
                onClick={() => {
                  setTheme(key)
                  setOpen(false)
                }}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-left hover:bg-brand-soft ${
                  theme === key ? 'font-bold text-brand' : 'text-ink'
                }`}
              >
                <span className="w-4 h-4 rounded-full border border-line" style={{ background: color }} />
                {label}
                {theme === key && <span className="ml-auto">✓</span>}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function Home() {
  const [hotels, setHotels] = useState([])
  const [rooms, setRooms] = useState([])
  const [search, setSearch] = useState('')
  const [city, setCity] = useState('Të gjitha')
  const [minStars, setMinStars] = useState(0)
  const [maxPrice, setMaxPrice] = useState(300)
  const [sort, setSort] = useState('default')
  const [favs, setFavs] = useState(() => readList('favHotels'))
  const [onlyFavs, setOnlyFavs] = useState(false)

  useEffect(() => {
    supabase.from('hotels').select('*').order('id').then(({ data }) => setHotels(data || []))
    supabase.from('rooms').select('hotel_id, price').then(({ data }) => setRooms(data || []))
  }, [])

  function toggleFav(e, id) {
    e.preventDefault()
    e.stopPropagation()
    const next = favs.includes(id) ? favs.filter((f) => f !== id) : [...favs, id]
    setFavs(next)
    try {
      localStorage.setItem('favHotels', JSON.stringify(next))
    } catch {}
  }

  const minPrice = useMemo(() => {
    const m = {}
    rooms.forEach((r) => {
      m[r.hotel_id] = Math.min(m[r.hotel_id] ?? Infinity, Number(r.price))
    })
    return m
  }, [rooms])

  const cities = ['Të gjitha', ...new Set(hotels.map((h) => h.city))]

  const filtered = hotels
    .filter(
      (h) =>
        (city === 'Të gjitha' || h.city === city) &&
        h.name.toLowerCase().includes(search.toLowerCase()) &&
        h.stars >= minStars &&
        (minPrice[h.id] ?? 0) <= maxPrice &&
        (!onlyFavs || favs.includes(h.id))
    )
    .sort((a, b) => {
      if (sort === 'price') return (minPrice[a.id] ?? 0) - (minPrice[b.id] ?? 0)
      if (sort === 'stars') return b.stars - a.stars
      return a.id - b.id
    })

  return (
    <div>
      <div className="relative rounded-3xl overflow-hidden mb-8">
        <div className="absolute inset-0 bg-gradient-to-br from-brand to-brand-2" />
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 15% 20%, white 0, transparent 40%), radial-gradient(circle at 85% 85%, white 0, transparent 35%)',
          }}
        />
        <div className="relative px-6 py-12 md:px-14 md:py-20 text-white">
          <p className="uppercase tracking-widest text-xs text-white/70">Hotele në Kosovë</p>
          <h2 className="text-3xl md:text-5xl font-bold mt-2 max-w-2xl">
            Gjej qëndrimin e përsosur për udhëtimin tënd
          </h2>
          <p className="mt-3 text-white/80 max-w-xl">
            Krahaso hotele në gjithë vendin, zgjidh datat dhe rezervo në pak sekonda.
          </p>

          <div className="mt-8 bg-card text-ink rounded-2xl p-2 flex flex-col md:flex-row gap-2 max-w-3xl shadow-xl">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="🔍 Kërko hotel..."
              className="flex-1 px-4 py-3 rounded-xl bg-transparent outline-none"
            />
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="px-4 py-3 rounded-xl bg-brand-soft text-ink outline-none"
            >
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c === 'Të gjitha' ? '📍 Të gjitha qytetet' : c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="bg-card rounded-xl shadow-sm p-4 mb-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted">Yje:</span>
          {[0, 3, 4, 5].map((n) => (
            <button
              key={n}
              onClick={() => setMinStars(n)}
              className={`px-3 py-1 rounded-full text-sm ${
                minStars === n ? 'bg-amber-500 text-white' : 'bg-brand-soft text-ink'
              }`}
            >
              {n === 0 ? 'Të gjitha' : `${n}★+`}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-3 text-sm text-muted">
          Çmimi deri në <b className="text-brand">{maxPrice} €</b>
          <input type="range" min="20" max="300" step="10" value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))} />
        </label>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="px-3 py-2 rounded-lg bg-brand-soft text-ink text-sm outline-none"
        >
          <option value="default">Renditja: Standarde</option>
          <option value="price">Çmimi: ma i ulëti</option>
          <option value="stars">Çmimi: ma të lartat</option>
        </select>

        <button
          onClick={() => setOnlyFavs(!onlyFavs)}
          className={`px-4 py-2 rounded-full text-sm font-medium ${onlyFavs ? 'bg-rose-500 text-white' : 'bg-brand-soft text-ink'}`}
        >
          ❤️ Të preferuarat ({favs.length})
        </button>
      </div>

      <p className="text-sm text-muted mb-4">
        {filtered.length} {filtered.length === 1 ? 'hotel u gjet' : 'hotele u gjetën'}
      </p>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((h) => (
          <Link
            key={h.id}
            to={`/hotel/${h.id}`}
            className="bg-card rounded-2xl shadow-sm overflow-hidden hover:shadow-xl hover:-translate-y-1 transition"
          >
            <div className="relative">
              <Img src={h.image_url} alt={h.name} className="h-48 w-full object-cover" />
              <span className="absolute top-3 left-3 bg-card/90 text-ink text-sm px-3 py-1 rounded-full">📍 {h.city}</span>
              <button
                onClick={(e) => toggleFav(e, h.id)}
                className="absolute top-3 right-3 bg-card/90 w-9 h-9 rounded-full text-lg"
                aria-label="Preferuar"
              >
                {favs.includes(h.id) ? '❤️' : '🤍'}
              </button>
            </div>
            <div className="p-5">
              <div className="flex justify-between items-start">
                <h3 className="text-lg font-semibold">{h.name}</h3>
                <Stars n={h.stars} />
              </div>
              <p className="text-muted text-sm mt-1">{h.description}</p>
              <div className="flex flex-wrap gap-1 mt-3">
                {(h.amenities || []).slice(0, 3).map((a) => (
                  <Chip key={a}>{a}</Chip>
                ))}
              </div>
              <p className="mt-4 text-right">
                <span className="text-muted text-sm">nga </span>
                <span className="text-xl font-bold text-brand">{minPrice[h.id] ?? '-'} €</span>
                <span className="text-muted text-sm"> / natë</span>
              </p>
            </div>
          </Link>
        ))}
      </div>
      {filtered.length === 0 && <p className="text-muted">S'u gjet asnjë hotel.</p>}

      <div className="mt-14">
        <h3 className="text-2xl font-bold mb-4">Pse Konak?</h3>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ['🔒', 'Rezervim i sigurt', 'Çdo rezervim merr një kod unik dhe QR code që verifikohet në recepsion.'],
            ['🚫', 'Pa rezervime të dyfishta', 'Një dhomë nuk mund të rezervohet dy herë për të njëjtat data.'],
            ['💶', 'Pagesa në hotel', 'Rezervo pa pagesë online dhe paguaj kur të arrish në recepsion.'],
          ].map(([icon, t, d]) => (
            <div key={t} className="bg-card rounded-xl p-6 shadow-sm">
              <div className="text-3xl">{icon}</div>
              <p className="font-semibold mt-3">{t}</p>
              <p className="text-muted text-sm mt-1">{d}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-14 mb-4 max-w-3xl">
        <h3 className="text-2xl font-bold mb-4">Pyetje të shpeshta</h3>
        <div className="space-y-3">
          {[
            ['Si rezervoj një dhomë?', 'Krijo një llogari, zgjidh hotelin, datat dhe dhomën, konfirmo me emrin dhe telefonin. Menjëherë merr një QR code.'],
            ['A paguaj online?', 'Jo. Rezervimi është pa pagesë online, pagesa bëhet në recepsion kur arrin.'],
            ['Kush i sheh të dhënat e mia?', 'Vetëm ti. Të tjerët shohin vetëm që dhoma është e zënë, pa asnjë të dhënë personale.'],
          ].map(([q, a]) => (
            <details key={q} className="bg-card rounded-xl shadow-sm p-4">
              <summary className="font-medium cursor-pointer">{q}</summary>
              <p className="text-muted text-sm mt-2">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </div>
  )
}

function Rooms() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const today = new Date().toLocaleDateString('sv-SE')

  const [hotel, setHotel] = useState(null)
  const [rooms, setRooms] = useState([])
  const [checkIn, setCheckIn] = useState(today)
  const [checkOut, setCheckOut] = useState(addDays(today, 1))
  const [taken, setTaken] = useState([])
  const [selected, setSelected] = useState(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const nights = nightsBetween(checkIn, checkOut)

  useEffect(() => {
    supabase.from('hotels').select('*').eq('id', id).single().then(({ data }) => setHotel(data))
    supabase.from('rooms').select('*').eq('hotel_id', id).order('price').then(({ data }) => setRooms(data || []))
  }, [id])

  useEffect(() => {
    setName(user?.user_metadata?.full_name || '')
    setPhone(user?.user_metadata?.phone || '')
  }, [user])

  function loadTaken() {
    if (nights < 1) return
    supabase
      .rpc('taken_rooms', { p_hotel: Number(id), p_in: checkIn, p_out: checkOut })
      .then(({ data }) =>
        setTaken((data || []).map((x) => Number(typeof x === 'object' ? Object.values(x)[0] : x)))
      )
  }

  useEffect(() => {
    loadTaken()
  }, [id, checkIn, checkOut])

  function startBooking(r) {
    if (!user) {
      navigate(`/auth?next=${encodeURIComponent('/hotel/' + id)}`)
      return
    }
    setSelected(r)
    setError('')
  }

  async function confirmBooking() {
    if (!name.trim()) return setError('Shkruaj emrin tënd.')
    if (phone.replace(/\D/g, '').length < 8) return setError('Shkruaj një numër telefoni të vlefshëm.')
    setLoading(true)
    setError('')
    const { data, error } = await supabase
      .from('bookings')
      .insert({
        room_id: selected.id,
        hotel_id: Number(id),
        guest_name: name.trim(),
        guest_email: user.email,
        guest_phone: phone.trim(),
        check_in: checkIn,
        check_out: checkOut,
        total_price: nights * Number(selected.price),
      })
      .select()
      .single()
    setLoading(false)
    if (error) {
      setError(
        error.code === '23P01'
          ? 'Kjo dhomë është e zënë për një pjesë të këtyre datave. Zgjidh data ose dhomë tjetër.'
          : 'Gabim: ' + error.message
      )
      loadTaken()
      return
    }
    // Krijon TAR-in te Compellio (Edge Function: supabase/functions/create-tar)
    await supabase.functions.invoke('create-tar', { body: { booking_id: data.id } })
    navigate(`/booking/${data.id}`)
  }

  if (!hotel) return <p>Duke u ngarkuar...</p>

  return (
    <div>
      <Link to="/" className="text-brand font-medium">← Kthehu te hotelet</Link>

      <div className="relative mt-4 rounded-2xl overflow-hidden">
        <Img src={hotel.image_url} alt={hotel.name} className="h-64 w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent flex items-end p-6">
          <div className="text-white">
            <h2 className="text-3xl font-bold">{hotel.name}</h2>
            <p>📍 {hotel.city} · <Stars n={hotel.stars} /></p>
          </div>
        </div>
      </div>

      <p className="mt-4 text-muted">{hotel.description}</p>
      <div className="flex flex-wrap gap-2 mt-3">
        {(hotel.amenities || []).map((a) => <Chip key={a}>{a}</Chip>)}
      </div>

      <div className="mt-8 mb-4 flex flex-wrap items-center gap-4">
        <h3 className="text-xl font-bold">Dhomat</h3>
        <label className="flex items-center gap-2 bg-card rounded-lg px-3 py-2 shadow-sm">
          <span className="text-sm text-muted">Nga:</span>
          <input
            type="date"
            min={today}
            value={checkIn}
            onChange={(e) => {
              setCheckIn(e.target.value)
              if (checkOut <= e.target.value) setCheckOut(addDays(e.target.value, 1))
            }}
            className="outline-none bg-transparent"
          />
        </label>
        <label className="flex items-center gap-2 bg-card rounded-lg px-3 py-2 shadow-sm">
          <span className="text-sm text-muted">Deri:</span>
          <input type="date" min={addDays(checkIn, 1)} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="outline-none bg-transparent" />
        </label>
        <span className="text-sm font-medium text-brand">
          {nights} {nights === 1 ? 'natë' : 'netë'}
        </span>
      </div>

      {!user && (
        <p className="mb-4 text-sm bg-brand-soft text-brand rounded-lg px-4 py-3">
          Për të rezervuar duhet të kyçesh ose të krijosh një llogari falas.{' '}
          <Link to={`/auth?next=${encodeURIComponent('/hotel/' + id)}`} className="underline font-medium">
            Hyr këtu
          </Link>
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {rooms.map((r) => {
          const isTaken = taken.includes(r.id)
          return (
            <div key={r.id} className="bg-card rounded-2xl shadow-sm overflow-hidden flex flex-col sm:flex-row">
              <Img src={r.image_url} alt="" className="h-40 sm:h-auto sm:w-44 object-cover" />
              <div className="p-4 flex flex-col justify-between flex-1">
                <div>
                  <p className="text-lg font-semibold">Dhoma {r.room_number} · {r.type}</p>
                  <p className="text-muted text-sm">{r.description}</p>
                  <p className="text-sm mt-1">👤 {r.capacity} {r.capacity === 1 ? 'person' : 'persona'}</p>
                </div>
                <div className="flex items-center justify-between mt-3">
                  <div>
                    <p className="text-xl font-bold text-brand">{nights * Number(r.price)} €</p>
                    <p className="text-muted text-xs">
                      {r.price} € × {nights} {nights === 1 ? 'natë' : 'netë'}
                    </p>
                  </div>
                  {isTaken ? (
                    <span className="bg-red-500/15 text-red-500 px-4 py-2 rounded-lg text-sm font-medium">E zënë</span>
                  ) : (
                    <button
                      disabled={nights < 1}
                      onClick={() => startBooking(r)}
                      className="bg-brand hover:bg-brand-hover text-white px-4 py-2 rounded-lg transition disabled:opacity-50"
                    >
                      Rezervo
                    </button>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {selected && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-card rounded-2xl p-6 w-full max-w-md">
            <h3 className="text-xl font-bold">Konfirmo rezervimin</h3>
            <div className="text-muted mt-2 text-sm space-y-1">
              <p>{hotel.name} · Dhoma {selected.room_number} ({selected.type})</p>
              <p>
                <b className="text-ink">{checkIn}</b> → <b className="text-ink">{checkOut}</b> ({nights} {nights === 1 ? 'natë' : 'netë'})
              </p>
              <p>
                {selected.price} € × {nights} = <b className="text-brand text-base">{nights * Number(selected.price)} €</b>
              </p>
            </div>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Emri dhe mbiemri"
              className="mt-4 w-full border border-line bg-card text-ink rounded-lg px-4 py-3 outline-none focus:border-brand"
            />
            <input
              value={user?.email || ''}
              disabled
              className="mt-3 w-full border border-line bg-page text-muted rounded-lg px-4 py-3"
            />
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Numri i telefonit (p.sh. +383 44 123 456)"
              className="mt-3 w-full border border-line bg-card text-ink rounded-lg px-4 py-3 outline-none focus:border-brand"
            />
            {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
            <div className="flex gap-3 mt-5 justify-end">
              <button onClick={() => setSelected(null)} className="px-4 py-2 rounded-lg bg-line text-ink">
                Anulo
              </button>
              <button onClick={confirmBooking} disabled={loading} className="px-4 py-2 rounded-lg bg-brand text-white disabled:opacity-50">
                {loading ? 'Duke rezervuar...' : 'Konfirmo'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Lexon TAR-in nga blockchain-i (ethers.js) dhe e krahason me checksum-in te Supabase
function TarVerify({ tarId, checksum }) {
  const [res, setRes] = useState(null)

  useEffect(() => {
    let alive = true
    setRes(null)
    verifyTar(tarId, checksum).then((r) => alive && setRes(r))
    return () => {
      alive = false
    }
  }, [tarId, checksum])

  const box = 'text-left rounded-xl p-4 mt-3 text-xs break-all border'
  if (!res) return <div className={`${box} border-line text-muted`}>⏳ Duke lexuar nga blockchain-i...</div>

  const where = res.network && (
    <p className="mt-1 text-muted">
      {res.network} · Kontrata:{' '}
      {res.explorer ? (
        <a href={res.explorer} target="_blank" rel="noreferrer" className="text-brand underline">{res.address}</a>
      ) : (
        res.address
      )}
      {res.version != null && <> · Versioni {res.version}</>}
    </p>
  )

  if (res.status === 'match')
    return (
      <div className={`${box} bg-green-500/10 border-green-500/30`}>
        <p className="font-bold text-green-500 text-sm">⛓️ Verifikuar në blockchain</p>
        <p className="mt-1">Checksum-i në blockchain përputhet me rezervimin.</p>
        {where}
      </div>
    )
  if (res.status === 'mismatch')
    return (
      <div className={`${box} bg-red-500/10 border-red-500/30`}>
        <p className="font-bold text-red-500 text-sm">⚠️ Checksum-i NUK përputhet</p>
        <p className="mt-1"><b>Blockchain:</b> {res.checksum}</p>
        <p><b>Rezervimi:</b> {checksum}</p>
        {where}
      </div>
    )
  if (res.status === 'empty')
    return (
      <div className={`${box} bg-amber-500/10 border-amber-500/30`}>
        <p className="font-bold text-amber-500 text-sm">⏳ Kontrata s'ka ende asnjë version</p>
        {where}
      </div>
    )
  if (res.status === 'error')
    return (
      <div className={`${box} bg-red-500/10 border-red-500/30`}>
        <p className="font-bold text-red-500 text-sm">❌ Leximi nga blockchain-i dështoi</p>
        <p className="mt-1">{res.error}</p>
        {where}
      </div>
    )
  return (
    <div className={`${box} border-line text-muted`}>
      ⏳ Në pritje të regjistrimit në blockchain (TAR-i s'ka ende adresë kontrate në Polygon).
    </div>
  )
}

function Booking() {
  const { id } = useParams()
  const { user, ready } = useAuth()
  const [b, setB] = useState(null)
  const [missing, setMissing] = useState(false)
  const [anchoring, setAnchoring] = useState(false)
  const [anchorError, setAnchorError] = useState('')

  function load() {
    return supabase
      .from('bookings')
      .select('*, rooms(room_number, type, price), hotels(name, city)')
      .eq('id', id)
      .single()
      .then(({ data, error }) => (error ? setMissing(true) : setB(data)))
  }

  useEffect(() => {
    if (user) load()
  }, [id, user])

  // Për rezervimet që kanë vetëm receipt: e vendos TAR-in në blockchain
  async function anchor() {
    setAnchoring(true)
    setAnchorError('')
    let { data, error } = await supabase.functions.invoke('create-tar', { body: { booking_id: b.id } })
    // Për status 4xx/5xx, supabase-js e fsheh përgjigjen: e lexojmë vetë
    if (error && !data && error.context?.json) data = await error.context.json().catch(() => null)
    if (error || data?.chain_error || data?.error)
      setAnchorError([data?.error, data?.chain_error, data?.detail].filter(Boolean).join(' · ') || error.message)
    else if (!data?.tar_id?.startsWith('urn:tar:'))
      setAnchorError(
        "S'u regjistrua në blockchain. Kontrollo te Supabase: (1) create-tar është përditësuar me kodin e ri dhe Deploy, (2) CHAIN_PRIVATE_KEY është te Secrets."
      )
    await load()
    setAnchoring(false)
  }

  if (!ready) return <p>Duke u ngarkuar...</p>
  if (!user)
    return (
      <p>
        Duhet të kyçesh për ta parë rezervimin. <Link to={`/auth?next=/booking/${id}`} className="text-brand underline">Hyr</Link>
      </p>
    )
  if (missing) return <p>Rezervimi nuk u gjet.</p>
  if (!b) return <p>Duke u ngarkuar...</p>

  const link = `${window.location.origin}/reception?code=${b.code}`
  const n = nightsBetween(b.check_in, b.check_out)

  return (
    <div className="max-w-md mx-auto bg-card rounded-2xl shadow p-8 text-center">
      <p className="text-green-500 font-semibold">✅ Rezervimi u konfirmua</p>
      <h2 className="text-2xl font-bold mt-2">Kodi: {b.code}</h2>
      <div className="flex justify-center my-6">
        <div className="bg-white p-3 rounded-xl">
          <QRCodeSVG value={link} size={200} />
        </div>
      </div>
      <p className="text-sm text-muted mb-4">Paraqite këtë QR code ose kodin në recepsion</p>
      <div className="text-left bg-page rounded-xl p-4 space-y-1 text-sm">
        <p><b>Hoteli:</b> {b.hotels?.name}, {b.hotels?.city}</p>
        <p><b>Dhoma:</b> {b.rooms?.room_number} ({b.rooms?.type})</p>
        <p><b>Data:</b> {b.check_in} → {b.check_out} ({n} {n === 1 ? 'natë' : 'netë'})</p>
        <p><b>Klienti:</b> {b.guest_name}</p>
        <p><b>Telefoni:</b> {b.guest_phone}</p>
        <p><b>Totali:</b> {b.total_price} € (pagesa në recepsion)</p>
      </div>

      {b.tar_id && (
        <div className="text-left bg-page rounded-xl p-4 mt-3 text-xs break-all">
          <p><b>TAR:</b> {b.tar_id}</p>
          {b.tar_receipt && b.tar_receipt !== b.tar_id && <p><b>Receipt (Compellio):</b> {b.tar_receipt}</p>}
          <p><b>Checksum:</b> {b.tar_checksum}</p>
          {b.tx_hash && (
            <p>
              <b>Transaksioni:</b>{' '}
              <a href={txUrl(b.tar_id, b.tx_hash)} target="_blank" rel="noreferrer" className="text-brand underline">
                {b.tx_hash.slice(0, 18)}…
              </a>
            </p>
          )}
        </div>
      )}
      {b.tar_id && <TarVerify tarId={b.tar_id} checksum={b.tar_checksum} />}
      {!b.tar_id?.startsWith('urn:tar:') && (
        <div className="mt-3">
          <button
            onClick={anchor}
            disabled={anchoring}
            className="bg-brand hover:bg-brand-hover text-white text-sm px-4 py-2 rounded-lg disabled:opacity-50"
          >
            {anchoring ? '⏳ Duke e regjistruar në blockchain (~20 sek)...' : '⛓️ Regjistro në blockchain'}
          </button>
          {anchorError && <p className="text-red-500 text-xs mt-2 break-all">{anchorError}</p>}
        </div>
      )}

      <Link to="/my-bookings" className="inline-block mt-6 text-brand font-medium">Rezervimet e mia →</Link>
    </div>
  )
}

function Reception() {
  const [params] = useSearchParams()
  const [code, setCode] = useState(params.get('code') || '')
  const [result, setResult] = useState(null)

  async function verify(c) {
    const clean = (c || '').trim().toLowerCase()
    if (!clean) return setResult({ valid: false })
    const { data } = await supabase.rpc('verify_booking', { p_code: clean })
    setResult(data && data.length > 0 ? { valid: true, b: data[0] } : { valid: false })
  }

  useEffect(() => {
    if (params.get('code')) verify(params.get('code'))
  }, [])

  return (
    <div className="max-w-md mx-auto bg-card rounded-2xl shadow p-8">
      <h2 className="text-2xl font-bold">Recepsioni</h2>
      <p className="text-muted text-sm mt-1">Fut kodin e rezervimit ose skano QR code-in.</p>
      <div className="flex gap-2 mt-4">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="p.sh. a3f9c21b"
          className="flex-1 border border-line bg-card text-ink rounded-lg px-4 py-3 outline-none focus:border-brand"
        />
        <button onClick={() => verify(code)} className="bg-brand text-white px-5 rounded-lg">
          Verifiko
        </button>
      </div>

      {result && result.valid && (
        <div className="mt-6 rounded-xl bg-green-500/10 border border-green-500/30 p-4">
          <p className="text-2xl font-bold text-green-500">✅ VALID</p>
          <p className="text-sm mt-2"><b>Klienti:</b> {result.b.guest}</p>
          <p className="text-sm"><b>Hoteli:</b> {result.b.hotel}, {result.b.city}</p>
          <p className="text-sm"><b>Dhoma:</b> {result.b.room} ({result.b.room_type})</p>
          <p className="text-sm"><b>Data:</b> {result.b.d_in} → {result.b.d_out}</p>
          {result.b.tar_id ? (
            <TarVerify tarId={result.b.tar_id} checksum={result.b.tar_checksum} />
          ) : (
            <p className="text-xs text-muted mt-2">Ky rezervim s'ka TAR në blockchain.</p>
          )}
        </div>
      )}
      {result && !result.valid && (
        <div className="mt-6 rounded-xl bg-red-500/10 border border-red-500/30 p-4">
          <p className="text-2xl font-bold text-red-500">❌ JO VALID</p>
          <p className="text-sm mt-1">Ky rezervim nuk ekziston.</p>
        </div>
      )}
    </div>
  )
}

function MyBookings() {
  const { user, ready } = useAuth()
  const [list, setList] = useState(null)

  useEffect(() => {
    if (!user) return
    supabase
      .from('bookings')
      .select('*, rooms(room_number, type, price), hotels(name, city)')
      .order('check_in', { ascending: false })
      .then(({ data }) => setList(data || []))
  }, [user])

  if (!ready) return <p>Duke u ngarkuar...</p>
  if (!user)
    return (
      <p>
        Hyr për të parë rezervimet e tua. <Link to="/auth?next=/my-bookings" className="text-brand underline">Hyr</Link>
      </p>
    )
  if (!list) return <p>Duke u ngarkuar...</p>

  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold mb-4">Rezervimet e mia</h2>
      {list.length === 0 && (
        <p className="text-muted">
          Nuk ke asnjë rezervim ende. <Link to="/" className="text-brand">Gjej një hotel</Link>
        </p>
      )}
      <div className="space-y-4">
        {list.map((b) => (
          <Link key={b.id} to={`/booking/${b.id}`} className="block bg-card rounded-xl shadow-sm p-5 hover:shadow-md transition">
            <div className="flex justify-between items-center gap-4">
              <div>
                <p className="font-semibold">{b.hotels?.name}, {b.hotels?.city}</p>
                <p className="text-sm text-muted">
                  Dhoma {b.rooms?.room_number} ({b.rooms?.type}) · {b.check_in} → {b.check_out}
                </p>
                <p className="text-sm text-muted">Totali: {b.total_price} €</p>
              </div>
              <span className="text-brand font-medium whitespace-nowrap">{b.code} →</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

function Auth() {
  const [params] = useSearchParams()
  const next = params.get('next') || '/'
  const navigate = useNavigate()
  const { user } = useAuth()

  const [mode, setMode] = useState('login')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (user) navigate(next, { replace: true })
  }, [user])

  function niceError(msg) {
    if (/invalid login/i.test(msg)) return 'Email ose fjalëkalim i gabuar.'
    if (/already registered/i.test(msg)) return 'Ky email është tashmë i regjistruar. Provo të hysh.'
    if (/at least 6/i.test(msg)) return 'Fjalëkalimi duhet të ketë të paktën 6 karaktere.'
    return msg
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    setInfo('')
    if (mode === 'register') {
      if (!fullName.trim()) return setError('Shkruaj emrin tënd.')
      if (phone.replace(/\D/g, '').length < 8) return setError('Shkruaj një numër telefoni të vlefshëm.')
    }
    setLoading(true)
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError(niceError(error.message))
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName.trim(), phone: phone.trim() } },
      })
      if (error) setError(niceError(error.message))
      else if (!data.session) setInfo('Llogaria u krijua. Kontrollo emailin për konfirmim, pastaj hyr.')
    }
    setLoading(false)
  }

  const field = 'w-full border border-line bg-card text-ink rounded-lg px-4 py-3 outline-none focus:border-brand'

  return (
    <div className="max-w-md mx-auto bg-card rounded-2xl shadow p-8">
      <div className="flex gap-2 mb-6">
        {[
          ['login', 'Hyr'],
          ['register', 'Krijo llogari'],
        ].map(([m, label]) => (
          <button
            key={m}
            onClick={() => {
              setMode(m)
              setError('')
              setInfo('')
            }}
            className={`flex-1 py-2 rounded-lg font-medium ${mode === m ? 'bg-brand text-white' : 'bg-brand-soft text-ink'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-3">
        {mode === 'register' && (
          <>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Emri dhe mbiemri" className={field} />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Telefoni (p.sh. +383 44 123 456)" className={field} />
          </>
        )}
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className={field} />
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Fjalëkalimi (min. 6 karaktere)"
          className={field}
        />
        {error && <p className="text-red-500 text-sm">{error}</p>}
        {info && <p className="text-green-500 text-sm">{info}</p>}
        <button disabled={loading} className="w-full bg-brand hover:bg-brand-hover text-white py-3 rounded-lg font-medium disabled:opacity-50">
          {loading ? 'Prit...' : mode === 'login' ? 'Hyr' : 'Krijo llogarinë'}
        </button>
      </form>
      <p className="text-xs text-muted mt-4">Projekt kursi: përdor një email dhe numër testues, jo të dhëna të vërteta.</p>
    </div>
  )
}

function About() {
  return (
    <div className="max-w-3xl mx-auto">
      <h2 className="text-3xl font-bold">Rreth Konak</h2>
      <p className="text-muted mt-3">
        Konak është një platformë për rezervimin e hoteleve në Kosovë. Qëllimi ynë është që rezervimi i një dhome të jetë i thjeshtë, i qartë
        dhe pa surpriza: zgjedh hotelin, datat dhe dhomën, dhe merr menjëherë një kod unik me QR që e paraqet në recepsion.
      </p>

      <div className="grid gap-4 md:grid-cols-3 mt-8">
        {[
          ['🏨', 'Hotele në gjithë vendin', 'Nga Prishtina te Prizreni, Peja dhe qytetet e tjera.'],
          ['🔐', 'Të dhënat e tua janë private', 'Vetëm ti dhe hoteli i sheh rezervimin. Të tjerët shohin vetëm që dhoma është e zënë.'],
          ['✅', 'Pa rezervime të dyfishta', 'Sistemi nuk lejon dy rezervime për të njëjtën dhomë në të njëjtat data.'],
        ].map(([i, t, d]) => (
          <div key={t} className="bg-card rounded-xl p-5 shadow-sm">
            <div className="text-3xl">{i}</div>
            <p className="font-semibold mt-2">{t}</p>
            <p className="text-muted text-sm mt-1">{d}</p>
          </div>
        ))}
      </div>

      <h3 className="text-xl font-bold mt-10 mb-3">Si funksionon</h3>
      <ol className="space-y-2 text-muted list-decimal pl-5">
        <li>Krijo një llogari falas me emër, email dhe telefon.</li>
        <li>Zgjidh hotelin, datat e qëndrimit dhe dhomën.</li>
        <li>Konfirmo rezervimin dhe merr kodin me QR.</li>
        <li>Paraqite në recepsion dhe paguaj aty.</li>
      </ol>

    
    </div>
  )
}

function Contact() {
  const [sent, setSent] = useState(false)
  const field = 'w-full border border-line bg-card text-ink rounded-lg px-4 py-3 outline-none focus:border-brand'

  return (
    <div className="max-w-3xl mx-auto">
      <h2 className="text-3xl font-bold">Kontakt</h2>
      <p className="text-muted mt-2">Ke pyetje ose nevojë për ndihmë? Na shkruaj.</p>

      <div className="grid gap-6 md:grid-cols-2 mt-6">
        <div className="space-y-3">
          {[
            ['📍', 'Adresa', 'Rr. Nënë Tereza, Prishtinë'],
            ['📞', 'Telefoni', '+383 44 000 000'],
            ['✉️', 'Email', 'info@konak.example'],
            ['🕒', 'Orari', 'E hënë - E shtunë, 09:00 - 18:00'],
          ].map(([i, t, d]) => (
            <div key={t} className="bg-card rounded-xl p-4 shadow-sm flex gap-3">
              <span className="text-2xl">{i}</span>
              <div>
                <p className="font-semibold">{t}</p>
                <p className="text-muted text-sm">{d}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-card rounded-xl p-5 shadow-sm">
          {sent ? (
            <p className="text-green-500 font-medium">Faleminderit! Mesazhi u pranua.</p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                setSent(true)
              }}
              className="space-y-3"
            >
              <input required placeholder="Emri" className={field} />
              <input required type="email" placeholder="Email" className={field} />
              <textarea required rows="4" placeholder="Mesazhi" className={field} />
              <button className="w-full bg-brand hover:bg-brand-hover text-white py-3 rounded-lg font-medium">Dërgo</button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null)
      setReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const navLink = 'text-sm font-medium hover:text-brand'

  return (
    <AuthCtx.Provider value={{ user, ready }}>
      <div className="min-h-screen flex flex-col">
        <header className="bg-card shadow-sm">
          <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap justify-between items-center gap-3">
            <Link to="/" className="text-xl font-bold text-brand">🏨 Konak</Link>
            <div className="flex flex-wrap items-center gap-5">
              <Link to="/about" className={navLink}>Rreth nesh</Link>
              <Link to="/contact" className={navLink}>Kontakt</Link>
              <Link to="/my-bookings" className={navLink}>Rezervimet e mia</Link>
              <Link to="/reception" className={navLink}>Recepsioni</Link>
              <ThemeMenu />
              {user ? (
                <div className="flex items-center gap-3">
                  <span className="text-sm text-muted hidden md:inline">
                    👤 {user.user_metadata?.full_name || user.email}
                  </span>
                  <button onClick={() => supabase.auth.signOut()} className="text-sm bg-line text-ink px-3 py-2 rounded-lg">
                    Dil
                  </button>
                </div>
              ) : (
                <Link to="/auth" className="text-sm bg-brand text-white px-4 py-2 rounded-lg">
                  Hyr
                </Link>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-8">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/hotel/:id" element={<Rooms />} />
            <Route path="/booking/:id" element={<Booking />} />
            <Route path="/reception" element={<Reception />} />
            <Route path="/my-bookings" element={<MyBookings />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
          </Routes>
        </main>

        <footer className="text-center text-sm text-muted py-6">
          <Link to="/about" className="hover:text-brand">Rreth nesh</Link> ·{' '}
          <Link to="/contact" className="hover:text-brand">Kontakt</Link>
          <p className="mt-1"></p>
        </footer>
      </div>
    </AuthCtx.Provider>
  )
}