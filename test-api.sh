#!/usr/bin/env bash
# ============================================================================
#  SLMS — Skrip Testing Manual Endpoint API
# ============================================================================
#  Cara pakai:
#    1. Jalankan server: npm run dev
#    2. Beri izin eksekusi: chmod +x test-api.sh
#    3. Jalankan         : ./test-api.sh
#
#  Konfigurasi via env (opsional):
#    BASE_URL       — default http://localhost:3000
#    ESP32_API_KEY  — default dibaca dari .env, fallback ke nilai di bawah
# ============================================================================

set -u  # error kalau variabel belum di-set

# ─── Konfigurasi ────────────────────────────────────────────────────────────
BASE_URL="${BASE_URL:-http://localhost:3000}"

# Baca ESP32_API_KEY dari .env bila ada; kalau tidak, pakai default.
if [ -z "${ESP32_API_KEY:-}" ] && [ -f .env ]; then
  # shellcheck disable=SC2046
  export $(grep -E '^ESP32_API_KEY=' .env | xargs)
fi
API_KEY="${ESP32_API_KEY:-esp32-smkn5-pangalengan-kandang-sapi}"

# Cek dependency jq untuk pretty-print JSON
if command -v jq >/dev/null 2>&1; then
  PRETTY="jq ."
else
  PRETTY="cat"
  echo "⚠️  jq tidak ditemukan — output JSON tidak akan di-pretty-print."
fi

# ─── Helper tampilan ────────────────────────────────────────────────────────
HIJAU='\033[0;32m'
KUNING='\033[0;33m'
BIRU='\033[0;34m'
ABU='\033[0;90m'
RESET='\033[0m'

cetak_judul() {
  echo
  echo -e "${BIRU}════════════════════════════════════════════════════════════════${RESET}"
  echo -e "${BIRU}  $1${RESET}"
  echo -e "${BIRU}════════════════════════════════════════════════════════════════${RESET}"
}

cetak_subjudul() {
  echo
  echo -e "${KUNING}▶ $1${RESET}"
  echo -e "${ABU}$2${RESET}"
}

# ─── Pre-flight check ───────────────────────────────────────────────────────
cetak_judul "Pre-flight: cek server"
if ! curl -sf -o /dev/null "$BASE_URL"; then
  echo -e "${KUNING}⚠️  Server di $BASE_URL tidak merespons.${RESET}"
  echo "   Pastikan 'npm run dev' sudah berjalan, lalu jalankan ulang skrip."
  exit 1
fi
echo -e "${HIJAU}✓ Server merespons di $BASE_URL${RESET}"
echo -e "${ABU}  API key yang dipakai: $API_KEY${RESET}"

# ════════════════════════════════════════════════════════════════════════════
#  1. INGEST — Data NORMAL (THI < 72)
# ════════════════════════════════════════════════════════════════════════════
cetak_judul "TEST 1 — Ingest data NORMAL"
cetak_subjudul "POST /api/sensor/ingest" \
  "Suhu 22°C · Kelembapan 65% · Amonia 8 ppm (semua dalam batas aman)"

curl -sS -X POST "$BASE_URL/api/sensor/ingest" \
  -H "Content-Type: application/json" \
  -H "x-api-key: $API_KEY" \
  -d '{
    "temperature": 22,
    "humidity": 65,
    "ammonia": 8
  }' | $PRETTY

# ════════════════════════════════════════════════════════════════════════════
#  2. INGEST — Data STRES RINGAN (THI 72–79)
# ════════════════════════════════════════════════════════════════════════════
cetak_judul "TEST 2 — Ingest data STRES RINGAN"
cetak_subjudul "POST /api/sensor/ingest" \
  "Suhu 28°C · Kelembapan 75% · Amonia 12 ppm (THI naik, amonia Waspada)"

curl -sS -X POST "$BASE_URL/api/sensor/ingest" \
  -H "Content-Type: application/json" \
  -H "x-api-key: $API_KEY" \
  -d '{
    "temperature": 28,
    "humidity": 75,
    "ammonia": 12
  }' | $PRETTY

# ════════════════════════════════════════════════════════════════════════════
#  3. INGEST — Data BERBAHAYA (THI > 80, amonia > 25)
# ════════════════════════════════════════════════════════════════════════════
cetak_judul "TEST 3 — Ingest data BERBAHAYA"
cetak_subjudul "POST /api/sensor/ingest" \
  "Suhu 32°C · Kelembapan 85% · Amonia 28 ppm (Stres Sedang + Berbahaya)"

curl -sS -X POST "$BASE_URL/api/sensor/ingest" \
  -H "Content-Type: application/json" \
  -H "x-api-key: $API_KEY" \
  -d '{
    "temperature": 32,
    "humidity": 85,
    "ammonia": 28
  }' | $PRETTY

# ════════════════════════════════════════════════════════════════════════════
#  4. LATEST — Ambil pembacaan terbaru
# ════════════════════════════════════════════════════════════════════════════
cetak_judul "TEST 4 — Pembacaan terbaru"
cetak_subjudul "GET /api/sensor/latest" \
  "Mengambil baris paling baru dari tabel SensorReading"

curl -sS "$BASE_URL/api/sensor/latest" | $PRETTY

# ════════════════════════════════════════════════════════════════════════════
#  5. HISTORY — 10 pembacaan terakhir
# ════════════════════════════════════════════════════════════════════════════
cetak_judul "TEST 5 — Riwayat 10 data terakhir"
cetak_subjudul "GET /api/sensor/history?limit=10" \
  "Default rentang: 24 jam terakhir, dibatasi 10 baris"

curl -sS "$BASE_URL/api/sensor/history?limit=10" | $PRETTY

# ════════════════════════════════════════════════════════════════════════════
#  6. NOTIFICATIONS — Daftar notifikasi
# ════════════════════════════════════════════════════════════════════════════
cetak_judul "TEST 6 — Daftar notifikasi"
cetak_subjudul "GET /api/notifications" \
  "Daftar notifikasi terbaru (default page=1 limit=20)"

curl -sS "$BASE_URL/api/notifications" | $PRETTY

# ════════════════════════════════════════════════════════════════════════════
#  BONUS — Test keamanan: API key salah harus ditolak 401
# ════════════════════════════════════════════════════════════════════════════
cetak_judul "BONUS — Test keamanan (API key salah)"
cetak_subjudul "POST /api/sensor/ingest" \
  "Mengirim dengan API key bohong — harus dapat HTTP 401"

curl -sS -w "\n${ABU}HTTP Status: %{http_code}${RESET}\n" \
  -X POST "$BASE_URL/api/sensor/ingest" \
  -H "Content-Type: application/json" \
  -H "x-api-key: KUNCI-PALSU-INI-HARUS-DITOLAK" \
  -d '{"temperature":22,"humidity":65,"ammonia":8}' | $PRETTY

echo
echo -e "${HIJAU}════════════════════════════════════════════════════════════════${RESET}"
echo -e "${HIJAU}  ✓ Semua test selesai.${RESET}"
echo -e "${HIJAU}════════════════════════════════════════════════════════════════${RESET}"
echo
echo "Cek hasil di dashboard: $BASE_URL/dashboard"
echo "Cek riwayat alert    : $BASE_URL/alerts"
