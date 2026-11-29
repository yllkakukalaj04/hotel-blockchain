# 🏨 Konak: rezervim hotelesh me verifikim në blockchain

Konak është një platformë për rezervimin e hoteleve në Kosovë. Çdo rezervim regjistrohet si **TAR** (Tokenized Asset Record) te **Compellio**, dhe recepsioni e verifikon rezervimin duke e krahasuar checksum-in me atë në **blockchain (Polygon)** përmes **ethers.js**.

## Teknologjitë

| Pjesa | Teknologjia |
|---|---|
| Frontend | React, Vite, Tailwind CSS, React Router, qrcode.react |
| Backend dhe databazë | Supabase (PostgreSQL, Auth, Row Level Security, Edge Functions) |
| TAR / DAR | Compellio API, thirret nga Edge Function `create-tar` |
| Blockchain | ethers.js v6, kontrata TAR e Compellio-s (Solidity), TAR ABI (`ITAR`), Polygon Amoy (mainnet me `CHAIN_ID=137`) |
| Version control | Git dhe GitHub |

## Si funksionon

```
Klienti rezervon (React)
   │
   ▼
Supabase: bookings  ── rregulli no_overlap s'lejon rezervime të dyfishta
   │
   ▼
Edge Function create-tar ──► Compellio API: krijon TAR me DAR-in e rezervimit
   │                          (pa email e telefon) dhe kthen checksum-in
   │
   ├──► ethers.js: deploy i kontratës TAR (Compellio) në Polygon Amoy
   │              + push(checksum)
   ▼
bookings.tar_id = urn:tar:eip155.80002:<adresa>, tar_checksum, tar_receipt, tx_hash
   │
   ▼
Faqja e rezervimit: QR code + TAR
   │
   ▼
Recepsioni skanon QR ──► verify_booking (Supabase)
                     └─► ethers.js lexon checksum(total() - 1) nga kontrata TAR në Polygon
                         dhe e krahason me tar_checksum:
                         ⛓️ Verifikuar  /  ⚠️ Nuk përputhet  /  ⏳ Në pritje
```

### Funksionalitetet
- Kërkim dhe filtrim hotelesh (qyteti, yjet, çmimi, të preferuarat)
- Rezervim me data nga-deri, me çmim sipas netëve
- Llogari përdoruesi (Supabase Auth). Çdo klient i sheh vetëm rezervimet e veta (RLS)
- Kod unik dhe QR code për çdo rezervim
- Recepsioni verifikon rezervimin me kod ose QR
- TAR te Compellio për çdo rezervim, dhe verifikim i checksum-it në blockchain

## Struktura e projektit

```
hotel-blockchain/
├── frontend/                      React + Vite + Tailwind
│   ├── src/App.jsx                faqet: hotelet, dhomat, rezervimi, recepsioni, llogaria
│   ├── src/tar.js                 TAR ABI + leximi nga Polygon me ethers.js
│   ├── src/supabase.js            klienti i Supabase
│   └── .env.example               variablat e nevojshme
├── supabase/functions/create-tar/ Edge Function: TAR te Compellio + deploy/push në Polygon
├── contracts/                     kontrata TAR e Compellio-s (GPL-3.0), compile + test lokal
│   ├── src/TAR.sol, src/ITAR.sol
│   ├── compile.mjs                solc 0.8.24 → build/TAR.json (abi + bytecode)
│   └── test.mjs                   deploy → push → lexim, në blockchain lokal
├── database.sql                   tabelat, rregullat, funksionet, RLS dhe të dhënat
└── backend/                       skriptet e provave të para me Compellio (Node.js)
```

`backend/registerProfile.js` është përdorur një herë për ta regjistruar profilin e hotelit te Compellio (`HOTEL_PROFILE_TAR`). Skriptet e tjera në `backend/` janë prova. Aplikacioni s'ka nevojë për to, sepse TAR-i krijohet nga Edge Function.

## Si ndizet

### 1. Databaza
Supabase → **SQL Editor** → ngjite përmbajtjen e `database.sql` → **Run**.

### 2. Edge Function
Supabase → **Edge Functions** → krijo `create-tar` me kodin nga `supabase/functions/create-tar/index.ts`.
Te **Secrets** vendos:

| Secret | Përshkrimi |
|---|---|
| `PUBLISHABLE_KEY` | çelësi publik i Supabase |
| `SECRET_KEY` | çelësi secret i Supabase (vetëm këtu, kurrë në frontend) |
| `COMPELLIO_BASE_URL` | URL-ja e API-së së Compellio |
| `COMPELLIO_KEY` | çelësi i sesionit të Compellio |
| `HOTEL_PROFILE_TAR` | ID-ja e profilit të hotelit te Compellio |
| `CHAIN_PRIVATE_KEY` | çelësi privat i wallet-it të platformës, **vetëm wallet testues** me POL nga faucet |
| `CHAIN_ID` | opsional: `80002` (Polygon Amoy, default) ose `137` (Polygon mainnet) |
| `CHAIN_RPC` | opsional: RPC tjetër (default `https://polygon-amoy-bor-rpc.publicnode.com`) |

Pa `CHAIN_PRIVATE_KEY` funksioni punon si ma parë (vetëm Compellio), dhe faqja shfaq "⏳ Në pritje".

### 3. Frontend
```bash
cd frontend
npm install
cp .env.example .env     # plotëso VITE_SUPABASE_URL dhe VITE_SUPABASE_KEY
npm run dev
```
Hape http://localhost:5173

## Blockchain: TAR ABI

`frontend/src/tar.js` përdor interfejsin `ITAR` të [Compellio TAR smart contract](https://github.com/compellio/tar-smart-contract):

```js
const TAR_ABI = [
  'function total() view returns (uint256)',
  'function exists(uint256 version) view returns (bool)',
  'function checksum(uint256 version) view returns (string)',
  'function dataUri(uint256 version) view returns (string)',
  'event Updated(uint256 indexed version, string checksum)',
]
```

- Çdo TAR e ka kontratën e vet. Adresa merret nga ID-ja `urn:tar:eip155.<chainId>:<adresa>` (p.sh. `urn:tar:eip155.80002:9454...2338`), ose nga `VITE_TAR_CONTRACT` te `.env`.
- Leximi nga Polygon është **falas**. S'ka nevojë për wallet, MetaMask apo POL.
- Versioni i fundit lexohet me `checksum(total() - 1)` dhe krahasohet me `bookings.tar_checksum`.

> **Pse e vendosim vetë kontratën?** Ambienti dev i Compellio-s kthen vetëm receipt (`id: ""`), dhe profili i tij është në Etherlink testnet (chain 128123), jo në Polygon. Prandaj Edge Function e vendos kontratën zyrtare TAR të Compellio-s në Polygon Amoy dhe bën `push(checksum)`. Nëse Compellio kthen vetë `urn:tar:...` (në prodhim), deploy-i ynë anashkalohet.

### Prova on-chain

Rezervimi testues (Hotel Ibri) është regjistruar në Polygon Amoy:

| | |
|---|---|
| Kontrata TAR | [`0x9454792254474D45284607BF40f3C71251B22338`](https://amoy.polygonscan.com/address/0x9454792254474D45284607BF40f3C71251B22338) |
| `total()` | 1 |
| `checksum(0)` | `0xB96EA16306395F5C4D30A9A1EF92B11EF47E1F715475F92FB0FE7B61205AFAC1`, i njëjtë me checksum-in e Compellio-s te Supabase |

Rezervimet e vjetra që kanë vetëm receipt regjistrohen me butonin **⛓️ Regjistro në blockchain** te faqja e rezervimit.

### Kontrata
```bash
cd contracts
npm install
npm run compile   # build/TAR.json
npm test          # deploy → push → lexim, në blockchain lokal (pa para)
```

## Siguria
- Çelësat ruhen vetëm në `.env` (s'shkon në GitHub) dhe te Supabase Secrets.
- Frontend-i përdor vetëm çelësin publik. RLS e mbron çdo rezervim.
- DAR-i që dërgohet te Compellio s'ka email as numër telefoni.
- Recepsioni e sheh rezervimin vetëm me kodin unik, përmes funksionit `verify_booking`.
