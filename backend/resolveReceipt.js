import 'dotenv/config'

const receipt = process.argv[2]
if (!receipt) {
  console.log('Përdorimi: node resolveReceipt.js <receipt>')
  process.exit(1)
}

const res = await fetch(
  `${process.env.COMPELLIO_BASE_URL}/api/v1/TAR/tarId/${receipt}`,
  { headers: { 'x-session-key': process.env.COMPELLIO_KEY } }
)

console.log('Status:', res.status)
console.log(await res.text())