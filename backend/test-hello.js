import 'dotenv/config'

const res = await fetch(`${process.env.COMPELLIO_BASE_URL}/api/v1/TAR`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-session-key': process.env.COMPELLIO_KEY,
  },
  body: JSON.stringify({
    '@context': 'urn:tar:eip155.128123:cc5e02c2b2f688c7778838e045dc7e5bf9601245',
    helloWorldText: 'Hello World',
  }),
})

console.log('Status:', res.status)
console.log(await res.text())