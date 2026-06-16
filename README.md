<div align="center">

# 🐄 SLMS — Smart Livestock Monitoring System

**Sistem Pemantauan Kandang Sapi Perah Berbasis IoT**
Real-time monitoring kondisi lingkungan kandang menggunakan sensor DHT22 & MQ135

[![Next.js](https://img.shields.io/badge/Next.js-14.2.35-black?style=flat-square&logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=flat-square&logo=typescript)](https://typescriptlang.org)
[![Prisma](https://img.shields.io/badge/Prisma-6.19.3-2D3748?style=flat-square&logo=prisma)](https://prisma.io)
[![MySQL](https://img.shields.io/badge/MySQL-Database-4479A1?style=flat-square&logo=mysql&logoColor=white)](https://mysql.com)
[![TailwindCSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC?style=flat-square&logo=tailwind-css)](https://tailwindcss.com)

**SMKN 5 Pangalengan • 2026**

</div>

---

## 📋 Daftar Isi

- [Tentang Proyek](#-tentang-proyek)
- [Fitur Utama](#-fitur-utama)
- [Arsitektur Sistem](#-arsitektur-sistem)
- [Tech Stack](#-tech-stack)
- [Struktur Database](#-struktur-database)
- [API Endpoints](#-api-endpoints)
- [Instalasi & Setup](#-instalasi--setup)
- [Konfigurasi ESP32](#-konfigurasi-esp32)
- [Cara Penggunaan](#-cara-penggunaan)
- [Akun Default](#-akun-default)
- [Struktur Folder](#-struktur-folder)

---

## 🐮 Tentang Proyek

SLMS adalah sistem monitoring lingkungan kandang sapi perah Friesian Holstein (FH)
berbasis Internet of Things (IoT) yang dikembangkan untuk fasilitas kandang
di SMKN 5 Pangalengan.

Sistem ini memantau tiga parameter utama secara real-time:

| Parameter   | Sensor | Rentang Normal       | Status di luar rentang                              |
| ----------- | ------ | -------------------- | --------------------------------------------------- |
| Suhu        | DHT22  | **18 °C – 25 °C**    | Tidak Normal (merah)                                |
| Kelembapan  | DHT22  | **60 % – 70 %**      | Tidak Normal (merah)                                |
| Amonia (NH₃) | MQ135  | **< 10 ppm = Aman**  | 10 – 25 ppm = Waspada (kuning) · > 25 ppm = Berbahaya (merah) |

> Nilai di atas adalah **default** yang tersimpan di tabel `threshold_config`
> dan bisa diubah oleh Admin lewat halaman `/settings`.

Selain itu, sistem menghitung **Temperature Humidity Index (THI)** sebagai
indikator tingkat kenyamanan termal sapi:

| Rentang THI | Status         | Warna   | Keterangan                                                       |
| ----------- | -------------- | ------- | ---------------------------------------------------------------- |
| < 72        | Normal         | 🟢 Hijau | Kondisi nyaman, produksi susu optimal.                           |
| 72 – 79     | Stres Ringan   | 🟡 Kuning | Sapi mulai menyesuaikan diri; pastikan ventilasi & air cukup.    |
| 80 – 89     | Stres Sedang   | 🟠 Oranye | Produksi susu berpotensi turun; aktifkan kipas/sprinkler.        |
| ≥ 90        | Stres Berat    | 🔴 Merah  | Risiko kesehatan tinggi; lakukan pendinginan darurat segera.     |

**Rumus THI:**

```
THI = (1.8 × T) + 32 − (0.55 − 0.0055 × RH) × (1.8 × T − 26)
```

dengan **T** = suhu (°C) dan **RH** = kelembapan relatif (%).

---

## ✨ Fitur Utama

- **📊 Dashboard Real-time** — Data sensor update otomatis via Server-Sent Events (SSE)
- **📈 Monitoring Historis** — Grafik tren dan tabel data dengan filter waktu (Hari Ini / 7 Hari / 30 Hari) + export CSV
- **🔔 Notifikasi Otomatis** — Peringatan dini via Telegram Bot saat status kandang "Tidak Optimal"
- **🔐 Autentikasi** — Login dengan role Admin dan Petugas (NextAuth.js Credentials Provider)
- **⚙️ Pengaturan Threshold** — Admin dapat mengubah batas normal parameter secara dinamis
- **👥 Manajemen User** — Admin dapat menambah dan menghapus akun petugas
- **📱 Mobile-first** — Tampilan responsif (neomorphic) dioptimalkan untuk perangkat mobile

---

## 🏗️ Arsitektur Sistem

```
┌─────────────────────────────────────────────────┐
│           PERANGKAT IoT (ESP32)                  │
│   Sensor DHT22 (Suhu & RH) + MQ135 (Amonia)     │
└──────────────────────┬──────────────────────────┘
                       │ HTTP POST + x-api-key header
                       ▼
┌─────────────────────────────────────────────────┐
│              NEXT.JS 14 MONOLITH                 │
│                                                  │
│  ┌─────────────────┐  ┌────────────────────────┐│
│  │   API Routes    │  │    React Frontend       ││
│  │ /api/sensor     │  │ Dashboard • Monitoring  ││
│  │ /api/settings   │  │ Alerts • Settings       ││
│  │ /api/stream     │  │ Login                   ││
│  │ /api/notif..    │  └────────────────────────┘│
│  └────────┬────────┘                            │
│           │                                      │
│  ┌────────▼────────────────────────────────────┐│
│  │           Services Layer                     ││
│  │  thi.ts • classifier.ts • threshold.ts       ││
│  │  telegram.ts • auth.ts • prisma.ts           ││
│  └────────┬────────────────────────────────────┘│
│           │ Prisma ORM                           │
└───────────┼─────────────────────────────────────┘
            │
┌───────────▼──────────┐   ┌────────────────────┐
│    MySQL Database    │   │  Telegram Bot API  │
│  SensorReading       │   │ Notifikasi ke grup │
│  Notification        │   │ petugas kandang    │
│  User                │   └────────────────────┘
│  ThresholdConfig     │
└──────────────────────┘
```

---

## 🛠️ Tech Stack

| Kategori        | Teknologi                | Versi    |
| --------------- | ------------------------ | -------- |
| Framework       | Next.js (App Router)     | 14.2.35  |
| Bahasa          | TypeScript               | ^5       |
| UI Library      | React                    | ^18      |
| Styling         | Tailwind CSS             | ^3.4.1   |
| ORM             | Prisma + @prisma/client  | ^6.19.3  |
| Database        | MySQL                    | 8.x      |
| Autentikasi     | NextAuth.js              | ^4.24.14 |
| Hash Password   | bcryptjs                 | ^3.0.3   |
| Grafik          | Recharts                 | ^3.8.1   |
| Ikon            | lucide-react             | ^1.18.0  |
| Real-time       | Server-Sent Events (SSE) | —        |
| Notifikasi      | Telegram Bot API         | —        |
| Linter          | ESLint + eslint-config-next | ^8 / 14.2.35 |
| Seed script     | ts-node                  | ^10.9.2  |

---

## 🗃️ Struktur Database

Definisi lengkap di `prisma/schema.prisma`.

| Model               | Tabel              | Fungsi                                                                                   |
| ------------------- | ------------------ | ---------------------------------------------------------------------------------------- |
| `SensorReading`     | `SensorReading`    | Pembacaan sensor dari ESP32 — `temperature`, `humidity`, `ammonia`, `thiValue`, status tiap parameter, `overallStatus`, `deviceId`, `createdAt`. |
| `Notification`      | `Notification`     | Riwayat notifikasi Telegram (relasi ke `SensorReading`) — `type`, `message`, `isSent`, `sentAt`. |
| `User`              | `User`             | Akun pengguna dashboard — `username` (unik), hash `password`, `name`, `role` (`ADMIN`/`PETUGAS`). |
| `ThresholdConfig`   | `threshold_config` | Konfigurasi batas sensor (dinamis, diubah Admin) — `tempMin/Max`, `humidityMin/Max`, `ammoniaSafe/Warning`, `updatedAt`, `updatedBy`. |

Enum `Role`: `ADMIN`, `PETUGAS`.

---

## 🔌 API Endpoints

Semua endpoint berada di bawah `/api/`. Route protected dicek di middleware
dengan session NextAuth.js (JWT).

### Sensor

| Method | Endpoint                            | Akses                   | Deskripsi                                                              |
| ------ | ----------------------------------- | ----------------------- | ---------------------------------------------------------------------- |
| POST   | `/api/sensor/ingest`                | ESP32 (`x-api-key`)     | Terima pembacaan dari ESP32, hitung THI, klasifikasi, simpan ke DB, broadcast SSE & kirim Telegram bila status `Tidak Optimal`. |
| GET    | `/api/sensor/latest`                | User login              | Ambil pembacaan terbaru.                                               |
| GET    | `/api/sensor/history?from&to&limit` | User login              | Ambil data historis (maks. 1000 baris).                                |
| GET    | `/api/sensor/stats`                 | User login              | Statistik 24 jam: rata-rata, min, max, jumlah alert, persentase status. |

### Notifikasi

| Method | Endpoint                          | Akses        | Deskripsi                                                |
| ------ | --------------------------------- | ------------ | -------------------------------------------------------- |
| GET    | `/api/notifications?page&limit`   | User login   | Daftar notifikasi Telegram beserta reading terkait (paginated). |

### Real-time

| Method | Endpoint        | Akses      | Deskripsi                                                                              |
| ------ | --------------- | ---------- | -------------------------------------------------------------------------------------- |
| GET    | `/api/stream`   | User login | Server-Sent Events — push reading baru ke dashboard. Event `message` & `waiting`.      |

### Auth

| Method   | Endpoint                       | Akses  | Deskripsi                                              |
| -------- | ------------------------------ | ------ | ------------------------------------------------------ |
| GET/POST | `/api/auth/[...nextauth]`      | Public | Handler NextAuth.js (signIn, signOut, session, dll.).  |

### Settings *(Admin Only)*

| Method | Endpoint                                | Akses        | Deskripsi                                              |
| ------ | --------------------------------------- | ------------ | ------------------------------------------------------ |
| GET    | `/api/settings/threshold`               | User login   | Ambil konfigurasi threshold aktif.                     |
| PUT    | `/api/settings/threshold`               | Admin        | Update threshold (validasi `min < max`, semua positif). |
| GET    | `/api/settings/users`                   | Admin        | Daftar semua user (tanpa hash password).               |
| POST   | `/api/settings/users`                   | Admin        | Buat user baru (`username` unik, password ≥ 6 char).   |
| DELETE | `/api/settings/users?id=<id>`           | Admin        | Hapus user. Tidak bisa hapus diri sendiri atau admin terakhir. |

---

## 🚀 Instalasi & Setup

### Prasyarat

- Node.js >= 18
- MySQL 8
- npm

### 1. Clone Repository

```bash
git clone https://github.com/USERNAME/sistem-monitoring-kandang-sapi.git
cd sistem-monitoring-kandang-sapi
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Konfigurasi Environment Variables

Salin file contoh dan isi dengan data Anda:

```bash
cp .env.example .env
```

Isi file `.env`:

```env
# Database MySQL
DATABASE_URL="mysql://root:password@localhost:3306/slms_db"

# NextAuth
NEXTAUTH_SECRET="ganti-dengan-random-string-panjang"
NEXTAUTH_URL="http://localhost:3000"

# Telegram Bot
TELEGRAM_BOT_TOKEN="token-dari-botfather"
TELEGRAM_CHAT_ID="chat-id-grup-atau-personal"

# API Key untuk ESP32
ESP32_API_KEY="api-key-rahasia-untuk-esp32"
```

### 4. Setup Database

```bash
# Buat database
mysql -u root -p -e "CREATE DATABASE slms_db;"

# Jalankan migrasi
npx prisma migrate dev

# Generate Prisma Client
npx prisma generate

# Isi data awal (akun default + threshold)
npx prisma db seed
```

### 5. Jalankan Development Server

```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

### 6. Build Production

```bash
npm run build
npm start
```

---

## 📟 Konfigurasi ESP32

Firmware ada di `arduino/esp32_smart_barn.ino`.

### Library Arduino yang Dibutuhkan

Install via Arduino IDE → Library Manager:

| Library                 | Catatan                                        |
| ----------------------- | ---------------------------------------------- |
| DHT sensor library      | Adafruit                                       |
| Adafruit Unified Sensor | Adafruit                                       |
| MQUnifiedsensor         | Untuk sensor MQ135 (mode regresi eksponensial) |
| TFT_eSPI                | Bodmer — display SPI                           |
| WiFiManager             | tzapu — hotspot konfigurasi WiFi               |

> Firmware ini memakai header `<MQUnifiedsensor.h>` (bukan library "MQ135"
> karya Georg Krocker).

### Wiring

Pin yang terdefinisi di `esp32_smart_barn.ino`:

| No | Komponen            | Pin Komponen         | ESP32                | Keterangan                                                                            |
| -- | ------------------- | -------------------- | -------------------- | ------------------------------------------------------------------------------------- |
| 1  | DHT22               | DATA                 | GPIO 27              | `#define DHTPIN 27` — sensor suhu & kelembapan.                                       |
| 2  | DHT22               | VCC                  | 3V3                  | Catu daya 3.3 V.                                                                      |
| 3  | DHT22               | GND                  | GND                  | Ground.                                                                               |
| 4  | MQ135               | AOUT                 | GPIO 34              | `#define Pin 34` — output analog (ADC, input-only).                                   |
| 5  | MQ135               | VCC                  | 5V                   | Heater MQ135 butuh 5 V.                                                               |
| 6  | MQ135               | GND                  | GND                  | Ground.                                                                               |
| 7  | TFT (ILI9341 SPI)   | sesuai `User_Setup.h` | sesuai `User_Setup.h` | TFT_eSPI memakai pin dari konfigurasi library (`User_Setup.h`). Sesuaikan dengan modul TFT yang dipakai. |

> **ADC ESP32**: GPIO 34 adalah input-only — cocok untuk membaca tegangan
> analog MQ135 (0 – 3.3 V).
>
> **Tegangan referensi**: `Voltage_Resolution = 3.3` dan `ADC_Bit_Resolution = 12`
> (0 – 4095).
>
> **Konstanta MQ135 → NH3**: `A = 102.2`, `B = -2.473` (mode eksponensial
> `PPM = A · ratio^B`); `RatioMQ135CleanAir = 3.6`. R0 dikalibrasi otomatis
> di `setup()` (10× sampling).

### Konfigurasi Kode ESP32

Sesuaikan variabel berikut di file `esp32_smart_barn.ino`:

```cpp
// IP komputer yang menjalankan Next.js
// Cek IP Mac: ipconfig getifaddr en0
const char* NEXTJS_SERVER = "http://192.168.1.5:3000";

// Harus sama dengan ESP32_API_KEY di file .env
const char* API_KEY = "esp32-smkn5-pangalengan-kandang-sapi";

// ID perangkat (tampil di dashboard)
String deviceId = "ESP32-01";

// Interval pengiriman ke server (ms)
const long SEND_INTERVAL = 5000;
```

> Sensor MQ135 punya periode pemanasan ±2 menit setelah power-on
> (`WARMUP_TIME = 120000`). Selama pemanasan, ESP32 mengirim `ammonia = 0.0`
> dan menandai `isWarmingUp = true`.

### Setup WiFi ESP32 (via WiFiManager)

1. Upload kode ke ESP32.
2. Pertama kali boot, ESP32 membuat hotspot konfigurasi.
3. Hubungkan HP ke hotspot tersebut.
4. Buka browser → `192.168.4.1`.
5. Pilih jaringan WiFi dan masukkan password.
6. ESP32 restart dan terhubung otomatis.

---

## 📱 Cara Penggunaan

### Dashboard
Menampilkan pembacaan sensor real-time dengan update otomatis.
Status kandang ditampilkan dengan indikator warna sesuai kondisi
(Normal hijau / Tidak Optimal merah) + 4 kartu metrik dan tren 1 jam terakhir.

### Monitoring
Grafik historis dan tabel data lengkap.
Filter waktu: Hari Ini / 7 Hari / 30 Hari / Custom. Export ke CSV.

### Alert
Riwayat semua notifikasi peringatan yang dikirim ke Telegram.
Filter berdasarkan jenis alert (THI / Amonia / Suhu / Kelembapan / Gabungan) dan tanggal.

### Pengaturan *(khusus Admin)*
- **Threshold** — Ubah batas normal suhu, kelembapan, dan amonia.
- **Kelola User** — Tambah atau hapus akun petugas kandang.

---

## 🔑 Akun Default

Tersedia setelah menjalankan `npx prisma db seed`:

| Role     | Username   | Password     |
| -------- | ---------- | ------------ |
| Admin    | `admin`    | `admin123`   |
| Petugas  | `petugas`  | `petugas123` |

> ⚠️ **Segera ganti password default setelah pertama kali login.**

---

## 📁 Struktur Folder

```
sistem-monitoring-kandang-sapi/
├── prisma/
│   ├── migrations/           # Riwayat migrasi database
│   ├── schema.prisma         # Definisi model database
│   └── seed.ts               # Data awal database
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   └── login/        # Halaman login
│   │   ├── (dashboard)/      # Halaman utama (protected)
│   │   │   ├── dashboard/
│   │   │   ├── monitoring/
│   │   │   ├── alerts/
│   │   │   ├── settings/
│   │   │   └── layout.tsx    # Layout dengan bottom navigation
│   │   └── api/              # API Routes
│   │       ├── sensor/       # ingest, latest, history, stats
│   │       ├── notifications/
│   │       ├── settings/     # threshold, users
│   │       ├── stream/       # SSE real-time
│   │       └── auth/         # NextAuth handler
│   ├── components/           # Komponen React reusable
│   │   ├── MetricCard.tsx
│   │   ├── SensorChart.tsx
│   │   ├── AlertTable.tsx
│   │   ├── Header.tsx
│   │   ├── Sidebar.tsx
│   │   ├── SessionProviderWrapper.tsx
│   │   └── Modal.tsx
│   ├── hooks/
│   │   └── useModal.ts       # Hook untuk Modal alert/konfirmasi
│   ├── lib/                  # Utilitas & services
│   │   ├── prisma.ts
│   │   ├── thi.ts
│   │   ├── classifier.ts
│   │   ├── threshold.ts
│   │   ├── telegram.ts
│   │   ├── sensorBus.ts      # Event bus internal untuk SSE
│   │   └── auth.ts
│   └── middleware.ts         # Proteksi route + redirect
└── arduino/
    └── esp32_smart_barn.ino  # Firmware ESP32
```

---

<div align="center">

Dibuat sebagai proyek skripsi • SMKN 5 Pangalengan • 2026

</div>
