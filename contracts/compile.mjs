// Kompajlon kontratën TAR të Compellio-s (src/TAR.sol) me solc 0.8.24 + OpenZeppelin v5.
// Rezultati: build/TAR.json (abi + bytecode), që e përdor Edge Function create-tar.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const solc = require('solc')

const read = (p) => fs.readFileSync(p, 'utf8')
const input = {
  language: 'Solidity',
  sources: {
    'TAR.sol': { content: read('src/TAR.sol') },
    'ITAR.sol': { content: read('src/ITAR.sol') },
  },
  settings: {
    optimizer: { enabled: true, runs: 200 },
    evmVersion: 'paris',
    outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } },
  },
}

function findImports(p) {
  const local = path.join('src', p)
  if (fs.existsSync(local)) return { contents: read(local) }
  const nm = path.join('node_modules', p)
  if (fs.existsSync(nm)) return { contents: read(nm) }
  return { error: 'Nuk u gjet: ' + p }
}

const out = JSON.parse(solc.compile(JSON.stringify(input), { import: findImports }))
const errors = (out.errors || []).filter((e) => e.severity === 'error')
for (const e of out.errors || []) console.log(e.formattedMessage)
if (errors.length) process.exit(1)

const c = out.contracts['TAR.sol'].TAR
fs.mkdirSync('build', { recursive: true })
fs.writeFileSync(
  'build/TAR.json',
  JSON.stringify({ contractName: 'TAR', compiler: 'solc ' + solc.version(), abi: c.abi, bytecode: '0x' + c.evm.bytecode.object }, null, 2)
)
console.log('OK: build/TAR.json', (c.evm.bytecode.object.length / 2) + ' bytes')
