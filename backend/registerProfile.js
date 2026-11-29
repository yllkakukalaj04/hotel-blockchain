import 'dotenv/config'

const ROOT = 'urn:tar:eip155.128123:88ae69d82011d473dd23b16abc42f95236b3840c'

const profile = {
  '@context': [
    ROOT,
    {
      '@version': 1.1,
      '@protected': true,
      schema: 'https://schema.org/',
      satp: 'https://gateway.satp.ietf.org/',
      dc: 'http://purl.org/dc/terms/',
      hotelName: { '@id': 'schema:name', '@type': 'schema:Text' },
      city: { '@id': 'schema:addressLocality', '@type': 'schema:Text' },
      roomNumber: { '@id': 'satp:roomNumber', '@type': 'schema:Integer' },
      roomType: { '@id': 'satp:roomType', '@type': 'schema:Text' },
      checkIn: { '@id': 'schema:checkinTime', '@type': 'schema:Date' },
      checkOut: { '@id': 'schema:checkoutTime', '@type': 'schema:Date' },
      guestName: { '@id': 'satp:guestName', '@type': 'schema:Text' },
      totalPrice: { '@id': 'schema:price', '@type': 'schema:Number' },
      currency: { '@id': 'schema:priceCurrency', '@type': 'schema:Text' },
      used: { '@id': 'satp:used', '@type': 'schema:Boolean' },
    },
  ],
  '@type': 'satp:AssetProfile',
  'dc:title': { en: 'hotelBooking' },
  'dc:description': { en: 'Asset Profile for a hotel room booking' },
}

const res = await fetch(`${process.env.COMPELLIO_BASE_URL}/api/v1/TAR`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-session-key': process.env.COMPELLIO_KEY,
  },
  body: JSON.stringify(profile),
})

console.log('Status:', res.status)
console.log(await res.text())