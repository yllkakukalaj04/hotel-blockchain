// Leximi i TAR-it nga blockchain-i me ethers.js.
// ABI-ja vjen nga interfejsi ITAR i Compellio-s:
// https://github.com/compellio/tar-smart-contract/blob/main/contracts/ITAR.sol
import { ethers } from 'ethers'

export const TAR_ABI = [
  'function total() view returns (uint256)',
  'function exists(uint256 version) view returns (bool)',
  'function checksum(uint256 version) view returns (string)',
  'function dataUri(uint256 version) view returns (string)',
  'event Updated(uint256 indexed version, string checksum)',
]

// Rrjetet që i njohim. Leximi është falas, s'ka nevojë për wallet.
export const NETWORKS = {
  137: {
    name: 'Polygon mainnet',
    rpc: import.meta.env.VITE_POLYGON_RPC || 'https://polygon-bor-rpc.publicnode.com',
    explorer: 'https://polygonscan.com/address/',
  },
  80002: {
    name: 'Polygon Amoy (testnet)',
    rpc: import.meta.env.VITE_AMOY_RPC || 'https://polygon-amoy-bor-rpc.publicnode.com',
    explorer: 'https://amoy.polygonscan.com/address/',
  },
  // Ambienti dev i Compellio-s (profili ROOT: urn:tar:eip155.128123:...)
  128123: {
    name: 'Etherlink testnet',
    rpc: import.meta.env.VITE_ETHERLINK_RPC || 'https://node.ghostnet.etherlink.com',
    explorer: 'https://testnet.explorer.etherlink.com/address/',
  },
}

// Nëse TAR-i s'ka ID on-chain (p.sh. ambienti dev i Compellio-s kthen vetëm receipt),
// përdoret adresa nga .env: VITE_TAR_CONTRACT=0x... dhe VITE_TAR_CHAIN_ID=137
const FALLBACK_ADDRESS = import.meta.env.VITE_TAR_CONTRACT || ''
const FALLBACK_CHAIN = Number(import.meta.env.VITE_TAR_CHAIN_ID || 137)

// "urn:tar:eip155.137:88ae69d8..." (Compellio e shkruan adresën pa 0x)
//   -> { chainId: 137, address: '0x88Ae69D8...' }
export function parseTarId(tarId) {
  const m = /^urn:tar:eip155[.:](\d+):(?:0x)?([0-9a-fA-F]{40})/.exec(tarId || '')
  if (!m) return null
  return { chainId: Number(m[1]), address: ethers.getAddress('0x' + m[2].toLowerCase()) }
}

// Ku ndodhet kontrata për këtë rezervim (ose null nëse s'dihet ende)
export function resolveTar(tarId) {
  const parsed = parseTarId(tarId)
  if (parsed) return parsed
  if (FALLBACK_ADDRESS && ethers.isAddress(FALLBACK_ADDRESS)) {
    return { chainId: FALLBACK_CHAIN, address: ethers.getAddress(FALLBACK_ADDRESS) }
  }
  return null
}

// Linku i transaksionit në explorer (Polygonscan)
export function txUrl(tarId, txHash) {
  const net = NETWORKS[resolveTar(tarId)?.chainId]
  return net ? net.explorer.replace('/address/', '/tx/') + txHash : '#'
}

const providers = {}
function getProvider(chainId) {
  const net = NETWORKS[chainId]
  if (!net) throw new Error(`Rrjeti ${chainId} nuk mbështetet`)
  if (!providers[chainId]) {
    providers[chainId] = new ethers.JsonRpcProvider(net.rpc, chainId, { staticNetwork: true })
  }
  return providers[chainId]
}

// Lexon versionin e fundit të TAR-it nga kontrata
export async function readTar({ chainId, address }) {
  const contract = new ethers.Contract(address, TAR_ABI, getProvider(chainId))
  const total = Number(await contract.total())
  if (total === 0) return { total, version: null, checksum: null }
  const version = total - 1
  const checksum = await contract.checksum(version)
  return { total, version, checksum }
}

const normalize = (c) => String(c || '').trim().toLowerCase().replace(/^0x/, '')

// Krahason checksum-in nga Supabase me atë në blockchain.
// status: 'no-contract' | 'empty' | 'match' | 'mismatch' | 'error'
export async function verifyTar(tarId, expectedChecksum) {
  const target = resolveTar(tarId)
  if (!target) return { status: 'no-contract' }
  const net = NETWORKS[target.chainId]
  try {
    const onChain = await readTar(target)
    const base = { ...target, network: net?.name, explorer: net ? net.explorer + target.address : null, ...onChain }
    if (onChain.total === 0) return { status: 'empty', ...base }
    const match = normalize(onChain.checksum) === normalize(expectedChecksum)
    return { status: match ? 'match' : 'mismatch', ...base }
  } catch (e) {
    return { status: 'error', ...target, network: net?.name, error: e.shortMessage || e.message }
  }
}
