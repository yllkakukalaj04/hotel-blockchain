// Supabase Edge Function: create-tar
// Krijon një TAR te Compellio për një rezervim dhe e ruan tar_id + tar_checksum te bookings.
// Thirret nga frontend-i pas rezervimit: supabase.functions.invoke('create-tar', { body: { booking_id } })
//
// Secrets (Supabase > Edge Functions > Secrets), asnjëherë në kod:
//   PUBLISHABLE_KEY, SECRET_KEY, COMPELLIO_BASE_URL, COMPELLIO_KEY, HOTEL_PROFILE_TAR
// SUPABASE_URL e jep Supabase automatikisht.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  try {
    const { booking_id } = await req.json()
    const url = Deno.env.get('SUPABASE_URL')!

    // Klienti i kyçur: lexon vetëm rezervimet e veta (RLS)
    const userClient = createClient(url, Deno.env.get('PUBLISHABLE_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: b, error } = await userClient
      .from('bookings')
      .select('*, rooms(room_number, type), hotels(name, city)')
      .eq('id', booking_id)
      .single()
    if (error || !b) return json({ error: 'Rezervimi nuk u gjet' }, 404)
    if (b.tar_id) return json({ tar_id: b.tar_id, tar_checksum: b.tar_checksum })

    // DAR: pa email e telefon
    const dar = {
      '@context': Deno.env.get('HOTEL_PROFILE_TAR'),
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

    const r = await fetch(`${Deno.env.get('COMPELLIO_BASE_URL')}/api/v1/TAR`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-session-key': Deno.env.get('COMPELLIO_KEY')! },
      body: JSON.stringify(dar),
    })
    const text = await r.text()
    if (!r.ok) return json({ error: `Compellio ${r.status}`, detail: text.slice(0, 300) }, 502)
    const out = JSON.parse(text)
    const tar_id = out.id || out.receipt

    // Shkrimi bëhet me çelësin secret
    const admin = createClient(url, Deno.env.get('SECRET_KEY')!)
    await admin.from('bookings').update({ tar_id, tar_checksum: out.checksum }).eq('id', b.id)

    return json({ tar_id, tar_checksum: out.checksum })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
})
