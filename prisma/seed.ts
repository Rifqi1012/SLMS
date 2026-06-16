import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// Rumus THI sesuai CLAUDE.md
function hitungTHI(suhu: number, rh: number): number {
  return (1.8 * suhu) + 32 - (0.55 - 0.0055 * rh) * (1.8 * suhu - 26);
}

function klasifikasiTHI(thi: number): string {
  if (thi < 72) return "Normal";
  if (thi <= 79) return "Stres Ringan";
  if (thi <= 89) return "Stres Sedang";
  return "Stres Berat";
}

function klasifikasiSuhu(suhu: number): string {
  return suhu >= 18 && suhu <= 25 ? "Normal" : "Tidak Normal";
}

function klasifikasiKelembapan(rh: number): string {
  return rh >= 60 && rh <= 70 ? "Normal" : "Tidak Normal";
}

function klasifikasiAmonia(ppm: number): string {
  if (ppm < 10) return "Aman";
  if (ppm <= 25) return "Waspada";
  return "Berbahaya";
}

function statusKeseluruhan(
  tempStatus: string,
  humidityStatus: string,
  ammoniaStatus: string,
  thiValue: number,
): string {
  const semuaAman =
    tempStatus === "Normal" &&
    humidityStatus === "Normal" &&
    ammoniaStatus === "Aman" &&
    thiValue < 72;
  return semuaAman ? "Normal" : "Tidak Optimal";
}

function acak(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

async function main() {
  console.log("Mulai seeding database...");

  // Hapus data lama agar seed idempotent
  await prisma.notification.deleteMany();
  await prisma.sensorReading.deleteMany();
  await prisma.user.deleteMany();

  // Seed threshold config default (upsert — aman kalau sudah ada)
  await prisma.thresholdConfig.upsert({
    where: { id: 1 },
    update: {},
    create: {
      tempMin: 18,
      tempMax: 25,
      humidityMin: 60,
      humidityMax: 70,
      ammoniaSafe: 10,
      ammoniaWarning: 25,
    },
  });
  console.log("ThresholdConfig default berhasil dibuat");

  // Seed users
  const passwordAdmin = await bcrypt.hash("admin123", 10);
  const passwordPetugas = await bcrypt.hash("petugas123", 10);

  await prisma.user.createMany({
    data: [
      {
        username: "admin",
        password: passwordAdmin,
        name: "Administrator",
        role: Role.ADMIN,
      },
      {
        username: "petugas",
        password: passwordPetugas,
        name: "Petugas Kandang",
        role: Role.PETUGAS,
      },
    ],
  });
  console.log("2 user berhasil dibuat (admin, petugas)");

  // Seed 20 sensor reading dummy dalam 24 jam terakhir
  const sekarang = Date.now();
  const duaPuluhEmpatJam = 24 * 60 * 60 * 1000;

  const readings = Array.from({ length: 20 }).map((_, i) => {
    const temperature = parseFloat(acak(20, 32).toFixed(2));
    const humidity = parseFloat(acak(55, 85).toFixed(2));
    const ammonia = parseFloat(acak(5, 30).toFixed(2));
    const thiValue = parseFloat(hitungTHI(temperature, humidity).toFixed(2));

    const tempStatus = klasifikasiSuhu(temperature);
    const humidityStatus = klasifikasiKelembapan(humidity);
    const ammoniaStatus = klasifikasiAmonia(ammonia);
    const thiStatus = klasifikasiTHI(thiValue);
    const overallStatus = statusKeseluruhan(
      tempStatus,
      humidityStatus,
      ammoniaStatus,
      thiValue,
    );

    // Sebar createdAt merata mundur dari sekarang ke 24 jam lalu
    const createdAt = new Date(sekarang - (duaPuluhEmpatJam * (i + 1)) / 20);

    return {
      temperature,
      humidity,
      ammonia,
      thiValue,
      thiStatus,
      tempStatus,
      humidityStatus,
      ammoniaStatus,
      overallStatus,
      deviceId: "ESP32-01",
      createdAt,
    };
  });

  await prisma.sensorReading.createMany({ data: readings });
  console.log(`${readings.length} data SensorReading berhasil dibuat`);

  console.log("Seeding selesai.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
