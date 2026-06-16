// Modul kalkulasi & klasifikasi Temperature-Humidity Index (THI)
// untuk sapi perah Friesian Holstein.
//
// THI dipakai sebagai indikator tingkat heat stress (cekaman panas) sapi.
// Semakin tinggi nilai THI, semakin besar potensi penurunan produksi susu
// dan gangguan reproduksi.

/**
 * Hitung nilai THI berdasarkan suhu dan kelembapan.
 *
 * Rumus (sesuai CLAUDE.md):
 *   THI = (1.8 × T) + 32 - (0.55 - 0.0055 × RH) × (1.8 × T - 26)
 *
 * @param temperature - Suhu udara dalam derajat Celsius (°C).
 * @param humidity    - Kelembapan relatif dalam persen (%).
 * @returns Nilai THI dibulatkan 2 desimal.
 */
export function hitungTHI(temperature: number, humidity: number): number {
  const thi =
    1.8 * temperature +
    32 -
    (0.55 - 0.0055 * humidity) * (1.8 * temperature - 26);

  // Bulatkan ke 2 desimal agar konsisten saat disimpan & ditampilkan
  return Math.round(thi * 100) / 100;
}

/**
 * Hasil klasifikasi THI yang siap dipakai oleh komponen UI maupun
 * layanan notifikasi.
 *
 * - value       : Nilai THI numerik (input asli).
 * - status      : Label kondisi dalam Bahasa Indonesia (mis. "Normal").
 * - level       : Tingkat keparahan (0=aman, 3=paling berbahaya). Berguna
 *                 untuk perbandingan numerik / sorting.
 * - color       : Warna semantik (green/yellow/orange/red). Dipakai
 *                 langsung sebagai key Tailwind atau badge.
 * - description : Penjelasan singkat kondisi untuk ditampilkan ke pengguna.
 */
export interface THIResult {
  value: number;
  status: string;
  level: number;
  color: string;
  description: string;
}

/**
 * Klasifikasi nilai THI menjadi kategori cekaman panas.
 *
 * Ambang batas (sesuai CLAUDE.md):
 *   - THI < 72        → Normal        (hijau)
 *   - THI 72 – 79     → Stres Ringan  (kuning)
 *   - THI 80 – 89     → Stres Sedang  (oranye)
 *   - THI > 90        → Stres Berat   (merah)
 *
 * Catatan: rentang sengaja dibuat kontigu (tanpa celah) agar nilai
 * desimal di antara batas (mis. 79.5 atau 89.7) tetap mendapat klasifikasi.
 *
 * @param thi - Nilai THI hasil dari hitungTHI().
 * @returns Objek {@link THIResult} berisi status, level, warna, deskripsi.
 */
export function klasifikasiTHI(thi: number): THIResult {
  // Level 0 — kondisi nyaman, produksi susu optimal
  if (thi < 72) {
    return {
      value: thi,
      status: "Normal",
      level: 0,
      color: "green",
      description:
        "Kondisi kandang nyaman. Sapi tidak mengalami cekaman panas.",
    };
  }

  // Level 1 — mulai terasa panas, sapi mulai menyesuaikan diri
  if (thi < 80) {
    return {
      value: thi,
      status: "Stres Ringan",
      level: 1,
      color: "yellow",
      description:
        "Sapi mulai mengalami cekaman panas ringan. Pastikan ventilasi & ketersediaan air minum cukup.",
    };
  }

  // Level 2 — cekaman cukup berat, produksi susu mulai turun
  if (thi < 90) {
    return {
      value: thi,
      status: "Stres Sedang",
      level: 2,
      color: "orange",
      description:
        "Cekaman panas sedang. Produksi susu berpotensi menurun. Aktifkan kipas/sprinkler dan kurangi aktivitas sapi di siang hari.",
    };
  }

  // Level 3 — kondisi kritis, risiko kesehatan tinggi
  return {
    value: thi,
    status: "Stres Berat",
    level: 3,
    color: "red",
    description:
      "Cekaman panas berat. Sapi berisiko mengalami penurunan produksi drastis hingga gangguan kesehatan. Lakukan pendinginan darurat segera.",
  };
}
