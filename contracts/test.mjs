// Test lokal (pa rrjet, pa para): deploy i TAR-it, push(checksum), lexim si recepsioni.
import { createRequire } from 'node:module'
import { ethers } from 'ethers'

const require = createRequire(import.meta.url)
const ganache = require('ganache')
const { abi, bytecode } = require('./build/TAR.json')

const provider = new ethers.BrowserProvider(ganache.provider({ logging: { quiet: true }, chain: { chainId: 80002 } }))
const owner = await provider.getSigner(0)
const stranger = await provider.getSigner(1)
let ok = true
const check = (name, cond) => {
  console.log((cond ? '✅' : '❌') + ' ' + name)
  if (!cond) ok = false
}

// 1. Deploy (si Edge Function create-tar)
const factory = new ethers.ContractFactory(abi, bytecode, owner)
const tar = await factory.deploy(await owner.getAddress(), 'https://example.org/tar', '')
await tar.waitForDeployment()
const address = await tar.getAddress()
console.log('Kontrata:', address)
check('total() = 0 pas deploy', (await tar.total()) === 0n)

// 2. push(checksum) nga pronari
const checksum = '0xB96EA16306395F5C4D30A9A1EF92B11EF47E1F715475F92FB0FE7B61205AFAC1'
await (await tar.push(checksum)).wait()
check('total() = 1 pas push', (await tar.total()) === 1n)

// 3. Lexim si recepsioni (vetëm ABI-ja e frontend-it, provider read-only)
const readAbi = [
  'function total() view returns (uint256)',
  'function checksum(uint256 version) view returns (string)',
  'function dataUri(uint256 version) view returns (string)',
]
const reader = new ethers.Contract(address, readAbi, provider)
const last = (await reader.total()) - 1n
check('checksum(total()-1) përputhet', (await reader.checksum(last)) === checksum)
console.log('dataUri:', await reader.dataUri(last))

// 4. URN si te Compellio dhe parse si te frontend/src/tar.js
const urn = `urn:tar:eip155.80002:${address.slice(2).toLowerCase()}`
const m = /^urn:tar:eip155[.:](\d+):(?:0x)?([0-9a-fA-F]{40})/.exec(urn)
check('URN lexohet: ' + urn, m && Number(m[1]) === 80002 && ethers.getAddress('0x' + m[2]) === address)

// 5. Askush tjetër s'mund të shkruajë
let blocked = false
try {
  await (await tar.connect(stranger).push('0xdead')).wait()
} catch {
  blocked = true
}
check('push nga dikush tjetër refuzohet (onlyOwner)', blocked)

console.log(ok ? '\nTë gjitha testet kaluan.' : '\nDisa teste dështuan.')
process.exit(ok ? 0 : 1)
