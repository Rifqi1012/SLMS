#include <WiFiManager.h>
#include <WebServer.h>
#include <HTTPClient.h>
#include <DHT.h>
#include <TFT_eSPI.h>
#include <MQUnifiedsensor.h> // Library baru untuk MQ135
#include <time.h>

// --- KONFIGURASI PIN & SENSOR ---
#define DHTPIN 27
#define DHTTYPE DHT22

// Konfigurasi MQ135 dengan MQUnifiedsensor
#define Board                   "ESP-32"
#define Pin                     34    // Pin analog MQ135
#define Type                    "MQ-135"
#define Voltage_Resolution      3.3   // ESP32 menggunakan tegangan referensi 3.3V
#define ADC_Bit_Resolution      12    // Resolusi bawaan ESP32 (0-4095)
#define RatioMQ135CleanAir      3.6   // Rasio Rs/R0 standar MQ135 di udara bersih

DHT dht(DHTPIN, DHTTYPE);
TFT_eSPI tft = TFT_eSPI();
MQUnifiedsensor MQ135(Board, Voltage_Resolution, ADC_Bit_Resolution, Pin, Type);

WebServer server(80);

// --- KONFIGURASI SERVER NEXT.JS ---
const char* NEXTJS_SERVER = "http://192.168.1.5:3000";
const char* API_KEY = "esp32-smkn5-pangalengan-kandang-sapi";
const long SEND_INTERVAL = 5000; // Kirim data ke server

// --- VARIABEL GLOBAL ---
String deviceId = "ESP32-01";
float t = 0.0;
float h = 0.0;
float ammonia = 0.0;

unsigned long previousMillis = 0;
const long interval = 1000;           // Baca sensor

unsigned long previousSendMillis = 0; // Timer untuk kirim ke server
bool serverConnected = false;         // Status koneksi ke server

// --- TIMER PEMANASAN (PRE-HEATING) ---
// Sensor MQ butuh pemanasan agar akurat. Tahan pengiriman data amonia selama 2 menit pertama.
const unsigned long WARMUP_TIME = 120000; // 120.000 ms = 2 menit
bool isWarmingUp = true;

// --- FUNGSI TIMESTAMP ---
String getTimestamp() {
  struct tm timeinfo;
  if (!getLocalTime(&timeinfo)) return "1970-01-01T00:00:00Z";
  char buffer[30];
  strftime(buffer, sizeof(buffer), "%Y-%m-%dT%H:%M:%SZ", &timeinfo);
  return String(buffer);
}

// --- LOCAL API ---
void handleData() {
  String json = "{\n  \"deviceId\": \"" + deviceId +
    "\",\n  \"temperature\": " + String(t, 1) +
    ",\n  \"humidity\": " + String(h, 1) +
    ",\n  \"ammonia\": " + String(ammonia, 1) +
    ",\n  \"isWarmingUp\": " + (isWarmingUp ? "true" : "false") +
    ",\n  \"timestamp\": \"" + getTimestamp() + "\"\n}";
  server.send(200, "application/json", json);
}

// --- FUNGSI KIRIM DATA KE SERVER NEXT.JS ---
void sendToServer() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("[ERROR] WiFi tidak terhubung, skip kirim data");
    serverConnected = false;
    return;
  }

  // Jika sensor masih pemanasan, jangan kirim data amonia yang kacau
  float sentAmmonia = isWarmingUp ? 0.0 : ammonia;

  HTTPClient http;
  String url = String(NEXTJS_SERVER) + "/api/sensor/ingest";

  http.begin(url);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-api-key", API_KEY);
  http.setTimeout(10000);

  String payload = "{";
  payload += "\"deviceId\":\"" + deviceId + "\",";
  payload += "\"temperature\":" + String(t, 1) + ",";
  payload += "\"humidity\":" + String(h, 1) + ",";
  payload += "\"ammonia\":" + String(sentAmmonia, 1);
  payload += "}";

  Serial.println("[SEND] Mengirim ke: " + url);
  Serial.println("[SEND] Payload: " + payload);

  int httpCode = http.POST(payload);

  if (httpCode == 200) {
    String response = http.getString();
    Serial.println("[OK] Server response: " + response);
    serverConnected = true;
  } else if (httpCode > 0) {
    String response = http.getString();
    Serial.println("[ERROR] HTTP Code: " + String(httpCode));
    Serial.println("[ERROR] Response: " + response);
    serverConnected = false;
  } else {
    Serial.println("[ERROR] Koneksi gagal: " + http.errorToString(httpCode));
    serverConnected = false;
  }

  http.end();
}

// --- UI TFT ---
void drawStaticUI() {
  tft.fillScreen(TFT_BLACK);
  tft.fillRect(0, 0, 320, 30, TFT_NAVY);
  tft.setTextColor(TFT_WHITE, TFT_NAVY);
  tft.setTextDatum(MC_DATUM);
  tft.drawString("SISTEM MONITORING KANDANG", 160, 15, 2);
  tft.setTextColor(TFT_LIGHTGREY, TFT_BLACK);
  tft.setTextDatum(TC_DATUM);
  tft.drawString("SUHU (C)", 53, 50, 2);
  tft.drawString("LEMBAP (%)", 160, 50, 2);
  tft.drawString("AMONIA (PPM)", 266, 50, 2);
  tft.drawFastVLine(106, 40, 80, TFT_DARKGREY);
  tft.drawFastVLine(213, 40, 80, TFT_DARKGREY);
  tft.drawFastHLine(0, 140, 320, TFT_DARKGREY);

  tft.setTextColor(TFT_CYAN, TFT_BLACK);
  tft.setTextDatum(ML_DATUM);
  tft.drawString("IP: " + WiFi.localIP().toString(), 10, 156, 2);

  updateServerStatus();
}

void updateServerStatus() {
  tft.fillRect(200, 145, 120, 25, TFT_BLACK);
  tft.setTextDatum(MR_DATUM);

  if (serverConnected) {
    tft.setTextColor(TFT_GREEN, TFT_BLACK);
    tft.drawString("SERVER: OK", 310, 156, 2);
  } else {
    tft.setTextColor(TFT_YELLOW, TFT_BLACK);
    tft.drawString("SERVER: --", 310, 156, 2);
  }
}

void tampilkanQRCode(String apName) {
  tft.fillScreen(TFT_BLACK);
  tft.fillRect(0, 0, 320, 30, TFT_NAVY);
  tft.setTextColor(TFT_WHITE, TFT_NAVY);
  tft.setTextDatum(MC_DATUM);
  tft.drawString("SETUP WIFI", 160, 15, 2);
  tft.setTextColor(TFT_WHITE, TFT_BLACK);
  tft.drawString("Hubungkan HP ke WiFi:", 160, 55, 2);
  tft.setTextColor(TFT_YELLOW, TFT_BLACK);
  tft.drawString(apName, 160, 80, 2);
  tft.setTextColor(TFT_LIGHTGREY, TFT_BLACK);
  tft.drawString("Lalu buka browser:", 160, 110, 2);
  tft.setTextColor(TFT_CYAN, TFT_BLACK);
  tft.drawString("192.168.4.1", 160, 135, 2);
  tft.setTextColor(TFT_DARKGREY, TFT_BLACK);
  tft.drawString("untuk konfigurasi jaringan", 160, 158, 1);
}

// === SETUP ===
void setup() {
  Serial.begin(115200);
  Serial.println("\n=== SLMS - Smart Livestock Monitoring System ===");

  dht.begin();
  tft.init();
  tft.setRotation(1);

  // -- SETUP MQ135 --
  MQ135.init();
  MQ135.setRegressionMethod(1); // Mode eksponensial (PPM = a * ratio^b)
  MQ135.setA(102.2);            // Konstanta A untuk Amonia (NH3)
  MQ135.setB(-2.473);           // Konstanta B untuk Amonia (NH3)

  // -- SETUP WIFI --
  String apName = "KandangSapi_SMK";
  tampilkanQRCode(apName);

  WiFiManager wm;
  // wm.resetSettings(); // Hapus komentar ini jika ingin reset WiFi yang tersimpan

  bool res = wm.autoConnect(apName.c_str());
  if (!res) {
    Serial.println("Gagal terhubung WiFi, restart...");
    ESP.restart();
  }

  Serial.println("WiFi terhubung! IP: " + WiFi.localIP().toString());
  configTime(7 * 3600, 0, "pool.ntp.org", "time.nist.gov");

  // -- KALIBRASI MQ135 (Mencari R0 otomatis di awal) --
  Serial.print("Kalibrasi MQ135 (Mencari R0)... ");
  tft.fillScreen(TFT_BLACK);
  tft.setTextColor(TFT_YELLOW, TFT_BLACK);
  tft.setTextDatum(MC_DATUM);
  tft.drawString("KALIBRASI SENSOR...", 160, 120, 2);
  
  float calcR0 = 0;
  for(int i = 1; i <= 10; i++) {
    MQ135.update(); 
    calcR0 += MQ135.calibrate(RatioMQ135CleanAir);
    delay(500); // Beri jeda agar pembacaan stabil
  }
  MQ135.setR0(calcR0/10);
  Serial.println("Selesai!");
  Serial.print("Nilai R0: "); Serial.println(calcR0/10);

  // -- FINALIZE SETUP --
  drawStaticUI();
  tft.setTextPadding(80);

  server.on("/api/data", handleData);
  server.begin();
  
  previousSendMillis = millis() - SEND_INTERVAL + 5000;
}

// === LOOP ===
void loop() {
  server.handleClient();
  unsigned long currentMillis = millis();

  // Cek apakah sensor sudah selesai pemanasan
  if (isWarmingUp && currentMillis >= WARMUP_TIME) {
    isWarmingUp = false;
    Serial.println("[INFO] Pemanasan sensor selesai. Memulai bacaan Amonia.");
  }

  // Baca sensor setiap 2 detik
  if (currentMillis - previousMillis >= interval) {
    previousMillis = currentMillis;

    h = dht.readHumidity();
    t = dht.readTemperature();
    
    if (isnan(h) || isnan(t)) {
      t = 0.0;
      h = 0.0;
    }

    // Baca Amonia via MQUnifiedsensor
    MQ135.update(); // Update tegangan dari ADC
    ammonia = MQ135.readSensor(); // Dapatkan PPM

    // Update tampilan TFT
    uint16_t colorSuhu = (t < 30.0) ? TFT_GREEN : TFT_RED;
    uint16_t colorLembap = (h >= 50.0 && h <= 70.0) ? TFT_GREEN : TFT_YELLOW;
    
    tft.setTextDatum(TC_DATUM);
    tft.setTextColor(colorSuhu, TFT_BLACK);
    tft.drawFloat(t, 1, 53, 80, 4);
    tft.setTextColor(colorLembap, TFT_BLACK);
    tft.drawFloat(h, 1, 160, 80, 4);

    // Tampilkan Amonia (atau tulisan 'WAIT' jika masih pemanasan)
    tft.setTextDatum(TC_DATUM);
    if (isWarmingUp) {
      tft.setTextColor(TFT_ORANGE, TFT_BLACK);
      tft.drawString("WAIT", 266, 80, 4);
    } else {
      uint16_t colorAmonia = TFT_GREEN;
      if (ammonia > 25.0) colorAmonia = TFT_RED;
      else if (ammonia >= 20.0) colorAmonia = TFT_YELLOW;
      
      tft.setTextColor(colorAmonia, TFT_BLACK);
      tft.drawFloat(ammonia, 1, 266, 80, 4);
    }
  }

  // Kirim data ke server Next.js setiap 30 detik
  if (currentMillis - previousSendMillis >= SEND_INTERVAL) {
    previousSendMillis = currentMillis;

    if (t != 0.0 || h != 0.0) {
      sendToServer();
      updateServerStatus();
    }
  }
}