import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { createClient } from '@supabase/supabase-js'

const app = express()
app.use(cors({ origin: 'http://localhost:5173' }))
app.use(express.json())

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)

// DAR: rezervimi si të dhëna (pa email e telefon)
function buildDar(b) {
  return {
    '@context': process.env.HOTEL_PROFILE_TAR,
    hotelName: b.hotels.name,
    city: b.hotels.city,
    roomNumber: b.rooms.room_number,
    roomType: b.rooms.type,
    checkIn: b.check_in,
    checkOut: b.check_out,
    guestName: b.guest_name,
    totalPrice: Number(b.total_price),
    currency: 'EUR',
    used: false,
  }
}

// TAR: regjistrohet te Compellio; id mund të vijë bosh, atëherë përdorim receipt
async function createTar(dar) {
  const res = await fetch(`${process.env.COMPELLIO_BASE_URL}/api/v1/TAR`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-session-key': process.env.COMPELLIO_KEY,
    },
    body: JSON.stringify(dar),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`Compellio ${res.status}: ${text.slice(0, 300)}`)
  const out = JSON.parse(text)
  return { id: out.id || out.receipt, checksum: out.checksum }
}

app.post('/api/bookings/:id/tar', async (req, res) => {
  try {
    const { data: b, error } = await supabase
      .from('bookings')
      .select('*, rooms(room_number, type), hotels(name, city)')
      .eq('id', req.params.id)
      .single()
          if (error) console.error('Supabase:', error.message)
    if (error || !b) return res.status(404).json({ error: 'Rezervimi nuk u gjet', detail: error?.message })
    if (b.tar_id) return res.json({ tar_id: b.tar_id, tar_checksum: b.tar_checksum })

    const result = await createTar(buildDar(b))
    await supabase
      .from('bookings')
      .update({ tar_id: result.id, tar_checksum: result.checksum })
      .eq('id', b.id)

    res.json({ tar_id: result.id, tar_checksum: result.checksum })
  } catch (e) {
    console.error(e.message)
    res.status(500).json({ error: e.message })
  }
})

app.listen(process.env.PORT || 3001, () => console.log('Backend në portin', process.env.PORT || 3001))