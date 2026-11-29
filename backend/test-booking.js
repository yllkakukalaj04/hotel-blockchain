import 'dotenv/config'

const dar = {
  '@context': process.env.HOTEL_PROFILE_TAR,
  hotelName: 'Hotel Lumbardhi',
  city: 'Prizren',
  roomNumber: 205,
  roomType: 'Dyshe',
  checkIn: '2026-12-10',
  checkOut: '2026-12-13',
  guestName: 'Test Klient',
  totalPrice: 195,
  currency: 'EUR',
  used: false,
}

const res = await fetch(`${process.env.COMPELLIO_BASE_URL}/api/v1/TAR`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-session-key': process.env.COMPELLIO_KEY,
  },
  body: JSON.stringify(dar),
})

console.log('Status:', res.status)
console.log(await res.text())