# SATUSEHAT Frontend — Next.js

Antarmuka web untuk simulasi pendaftaran pasien ke SATUSEHAT Platform.
Berkomunikasi dengan backend FastAPI yang berjalan di `localhost:8000`.

## Cara Menjalankan

### 1. Install dependencies
```bash
npm install
```

### 2. Buat file `.env.local`
```bash
cp .env.local.example .env.local
```
Isi dengan URL backend FastAPI Anda (default sudah `http://localhost:8000`).

### 3. Pastikan backend FastAPI sudah berjalan
```bash
# Di folder satusehat-fastapi
uvicorn app.main:app --reload
```

### 4. Jalankan frontend
```bash
npm run dev
```

Buka `http://localhost:3000` di browser.

## Alur Penggunaan

Klik tombol di setiap langkah secara berurutan:
1. **Step 1** — Ambil Token
2. **Step 2A** — Cari Pasien (isi NIK, default sudah terisi)
3. **Step 2B** — Cari Dokter (isi IHS Number, default sudah terisi)
4. **Step 3** — Buat Location (ganti nama jika dapat error duplicate)
5. **Step 4** — Daftarkan Encounter → dapat `Encounter ID` 🎉

Tombol langkah berikutnya baru aktif setelah langkah sebelumnya berhasil.
