# 🏨 Konak: rezervim hotelesh me verifikim në blockchain

Konak është një platformë për rezervimin e hoteleve në Kosovë. Çdo rezervim regjistrohet si **TAR** (Tokenized Asset Record) te **Compellio**, dhe recepsioni e verifikon rezervimin duke e krahasuar checksum-in me atë në **blockchain (Polygon)** përmes **ethers.js**.

## Teknologjitë

| Pjesa | Teknologjia |
|---|---|
| Frontend | React, Vite, Tailwind CSS, React Router, qrcode.react |
| Backend dhe databazë | Supabase (PostgreSQL, Auth, Row Level Security, Edge Functions) |
| TAR / DAR | Compellio API, thirret nga Edge Function `create-tar` |
| Blockchain | ethers.js v6, TAR ABI (Compellio `ITAR`), Polygon mainnet |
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
   │                                       (pa email e telefon)
   ▼
bookings.tar_id + tar_checksum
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
├── supabase/functions/create-tar/ Edge Function që krijon TAR-in te Compellio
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

- Çdo TAR e ka kontratën e vet. Adresa merret nga ID-ja `urn:tar:eip155.137:0x...`, ose nga `VITE_TAR_CONTRACT` te `.env`.
- Leximi nga Polygon është **falas**. S'ka nevojë për wallet, MetaMask apo POL.
- Versioni i fundit lexohet me `checksum(total() - 1)` dhe krahasohet me `bookings.tar_checksum`.

> **Shënim:** ambienti dev i Compellio-s kthen vetëm receipt, jo adresë on-chain. Prandaj faqja shfaq "⏳ Në pritje të regjistrimit në blockchain" derisa të ketë adresë kontrate.

## Siguria
- Çelësat ruhen vetëm në `.env` (s'shkon në GitHub) dhe te Supabase Secrets.
- Frontend-i përdor vetëm çelësin publik. RLS e mbron çdo rezervim.
- DAR-i që dërgohet te Compellio s'ka email as numër telefoni.
- Recepsioni e sheh rezervimin vetëm me kodin unik, përmes funksionit `verify_booking`.
