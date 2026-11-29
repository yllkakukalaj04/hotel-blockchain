# Frontend: Konak

React + Vite + Tailwind CSS. Shiko [README-n kryesor](../README.md) për përshkrimin e plotë të projektit.

```bash
npm install
cp .env.example .env     # plotëso VITE_SUPABASE_URL dhe VITE_SUPABASE_KEY
npm run dev              # http://localhost:5173
npm run build            # build për prodhim (dist/)
```

- `src/App.jsx`: faqet (hotelet, dhomat, rezervimi, recepsioni, llogaria)
- `src/tar.js`: TAR ABI dhe leximi i checksum-it nga Polygon me ethers.js
- `src/supabase.js`: klienti i Supabase
