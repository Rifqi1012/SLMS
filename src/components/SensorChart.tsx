// Grafik time-series untuk satu parameter sensor — AgroTactile Neomorphic style.
//
// Catatan teknis: kombinasi "garis + area fill di bawah" paling sederhana
// di Recharts adalah memakai <AreaChart> + <Area stroke fill fillOpacity>.
// Komponen ini secara visual identik dengan "LineChart yang diberi area
// fill" — Area otomatis menggambar garis dari prop stroke.

"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

// Tipe minimal untuk tooltip content function di Recharts 3.
// Recharts 3 tidak mengexpose payload/label di TooltipProps publik
// karena dibaca dari internal context — kita deklarasikan sendiri.
interface TooltipPayloadItem {
  value?: number | string;
  name?: string;
}
interface TooltipKustomProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
  unit: string;
  title: string;
}

export interface SensorChartProps {
  data: Array<{
    createdAt: string;
    temperature: number;
    humidity: number;
    ammonia: number;
    thiValue: number;
  }>;
  parameter: "temperature" | "humidity" | "ammonia" | "thiValue";
  title: string;
  color: string;
  unit: string;
  referenceLines?: Array<{ value: number; label: string; color: string }>;
}

// Format Date → "HH:mm" untuk tick sumbu X
function formatJam(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  });
}

// Format Date → "Kamis, 12 Juni 2026 14:30" untuk isi tooltip
function formatLengkap(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

/**
 * Tooltip kustom — neomorphic style card.
 */
function TooltipKustom({
  active,
  payload,
  label,
  unit,
  title,
}: TooltipKustomProps) {
  if (!active || !payload || payload.length === 0 || !label) return null;

  const item = payload[0];
  const nilai =
    typeof item.value === "number" ? item.value.toFixed(2) : item.value;

  return (
    <div className="rounded-xl border border-outline-variant/20 bg-white px-4 py-3 shadow-neu-raised">
      <p className="text-xs font-medium text-on-surface-variant">
        {formatLengkap(label)}
      </p>
      <p className="mt-1.5 text-on-surface">
        <span className="text-xs text-on-surface-variant">{title}: </span>
        <span className="sensor-value text-base text-on-surface">
          {nilai}
          {unit && ` ${unit}`}
        </span>
      </p>
    </div>
  );
}

export default function SensorChart({
  data,
  parameter,
  title,
  color,
  unit,
  referenceLines,
}: SensorChartProps) {
  // Pastikan data terurut secara kronologis (terlama → terbaru) agar grafik
  // bergerak dari kiri ke kanan secara natural. Endpoint history mengembalikan
  // urutan DESC, jadi kita reverse kalau urutan tampak descending.
  const dataTerurut = [...data].sort(
    (a, b) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  return (
    <div className="neu-card p-5">
      <div className="mb-4 flex items-baseline justify-between">
        <h3 className="text-sm font-bold text-on-surface">{title}</h3>
        {unit && (
          <span className="rounded-full bg-surface-dim/50 px-2.5 py-0.5 text-[10px] font-semibold text-on-surface-variant">
            {unit}
          </span>
        )}
      </div>

      {/* ResponsiveContainer menyesuaikan lebar parent. Tinggi 280px fix. */}
      <ResponsiveContainer width="100%" height={280}>
        <AreaChart
          data={dataTerurut}
          margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
        >
          {/* Gradient untuk area fill agar lebih halus di bagian bawah */}
          <defs>
            <linearGradient
              id={`gradient-${parameter}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor={color} stopOpacity={0.25} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>

          <CartesianGrid
            strokeDasharray="3 3"
            stroke="#BBCABF"
            strokeOpacity={0.3}
            vertical={false}
          />

          <XAxis
            dataKey="createdAt"
            tickFormatter={formatJam}
            tick={{ fontSize: 10, fill: "#6C7A71", fontFamily: "Plus Jakarta Sans" }}
            stroke="#BBCABF"
            strokeOpacity={0.5}
            minTickGap={24}
          />

          <YAxis
            tick={{ fontSize: 10, fill: "#6C7A71", fontFamily: "Plus Jakarta Sans" }}
            stroke="#BBCABF"
            strokeOpacity={0.5}
            tickFormatter={(v: number) => `${v}${unit ? ` ${unit}` : ""}`}
            width={70}
          />

          <Tooltip
            content={<TooltipKustom unit={unit} title={title} />}
            cursor={{ stroke: color, strokeDasharray: "3 3", strokeOpacity: 0.4 }}
          />

          {/* Garis referensi untuk threshold (mis. batas normal) */}
          {referenceLines?.map((ref) => (
            <ReferenceLine
              key={`${ref.label}-${ref.value}`}
              y={ref.value}
              stroke={ref.color}
              strokeDasharray="4 4"
              strokeWidth={1.5}
              strokeOpacity={0.6}
              label={{
                value: ref.label,
                position: "insideTopRight",
                fill: ref.color,
                fontSize: 9,
                fontWeight: 600,
              }}
            />
          ))}

          {/* Garis + area fill dalam satu komponen */}
          <Area
            type="monotone"
            dataKey={parameter}
            stroke={color}
            strokeWidth={2.5}
            fill={`url(#gradient-${parameter})`}
            fillOpacity={1}
            activeDot={{
              r: 5,
              strokeWidth: 2,
              stroke: "#F0F0F0",
              fill: color,
            }}
            dot={false}
            isAnimationActive
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
