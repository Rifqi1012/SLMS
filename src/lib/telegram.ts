// Layanan pengiriman notifikasi ke Telegram via Bot API.
//
// Dipakai oleh endpoint ingest sensor: jika status kandang
// "Tidak Optimal", panggil kirimNotifikasiTelegram() agar petugas
// segera mendapat peringatan di grup/chat Telegram.

/**
 * Bentuk payload internal — saat ini hanya dipakai untuk
 * dokumentasi & kemungkinan ekspansi (mis. kirim ke chat lain
 * di luar default).
 */
export interface TelegramPayload {
  chatId: string;
  message: string;
}

/**
 * Kirim pesan teks ke chat Telegram yang sudah dikonfigurasi.
 *
 * Mengambil kredensial dari environment variable:
 *   - TELEGRAM_BOT_TOKEN  : token bot dari @BotFather
 *   - TELEGRAM_CHAT_ID    : id chat/grup tujuan
 *
 * @param message - Pesan yang akan dikirim (mendukung tag HTML
 *                  seperti <b>, <i>, <code>, dst).
 * @returns true jika request sukses (HTTP 200 + ok:true dari Telegram),
 *          false jika gagal karena alasan apa pun.
 *
 * Catatan: fungsi ini sengaja tidak melempar error. Kegagalan
 * mengirim notifikasi tidak boleh menghentikan alur ingest sensor.
 */
export async function kirimNotifikasiTelegram(
  message: string,
): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  // Validasi konfigurasi: kalau env belum di-set, jangan crash.
  // Misal saat menjalankan test atau pertama kali clone repo.
  if (!token || !chatId) {
    console.warn(
      "[telegram] TELEGRAM_BOT_TOKEN atau TELEGRAM_CHAT_ID belum di-set. Notifikasi dilewati.",
    );
    return false;
  }

  const url = `https://api.telegram.org/bot${token}/sendMessage`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: "HTML",
      }),
    });

    // Telegram selalu kirim status 200 untuk request valid,
    // hasil sebenarnya ada di field `ok` body JSON.
    if (!response.ok) {
      console.error(
        `[telegram] Request gagal: HTTP ${response.status} ${response.statusText}`,
      );
      return false;
    }

    const data: { ok: boolean; description?: string } = await response.json();
    if (!data.ok) {
      console.error(
        `[telegram] API menolak pesan: ${data.description ?? "alasan tidak diketahui"}`,
      );
      return false;
    }

    return true;
  } catch (error) {
    // Tangkap semua jenis error (network, JSON parse, dsb)
    // agar tidak menjatuhkan proses ingest.
    console.error("[telegram] Error tak terduga saat kirim notifikasi:", error);
    return false;
  }
}
