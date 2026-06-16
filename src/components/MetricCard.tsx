// Kartu metrik sensor untuk dashboard — AgroTactile Neomorphic style.
// Menampilkan satu parameter (suhu/kelembapan/amonia/THI) dengan
// nilai LCD, satuan, status badge, dan indikator visual warna sesuai kondisi.

"use client";

import {
  Thermometer,
  Droplets,
  Wind,
  BarChart3,
  type LucideIcon,
} from "lucide-react";

export interface MetricCardProps {
  title: string; // mis. "Suhu", "Kelembapan", "Amonia", "THI"
  value: number | string;
  unit: string; // mis. "°C", "%", "ppm", "" (kosong untuk THI)
  status: string; // mis. "Normal", "Waspada", "Stres Ringan"
  color: "green" | "yellow" | "orange" | "red" | string;
  icon: string; // emoji key (akan di-map ke Lucide icon)
  description?: string;
  isLoading?: boolean;
}

// Map icon key/emoji → Lucide Icon
const ICON_MAP: Record<string, LucideIcon> = {
  "🌡️": Thermometer,
  "💧": Droplets,
  "☁️": Wind,
  "📊": BarChart3,
  suhu: Thermometer,
  kelembapan: Droplets,
  amonia: Wind,
  thi: BarChart3,
};

// Petakan nama warna → kelas Tailwind untuk badge, dot, dan icon background.
const PETA_WARNA: Record<
  string,
  {
    dotColor: string;
    badgeBg: string;
    badgeText: string;
    iconBg: string;
    iconColor: string;
  }
> = {
  green: {
    dotColor: "bg-primary",
    badgeBg: "bg-primary/10",
    badgeText: "text-primary",
    iconBg: "bg-primary/10",
    iconColor: "text-primary",
  },
  yellow: {
    dotColor: "bg-warning",
    badgeBg: "bg-warning/10",
    badgeText: "text-warning",
    iconBg: "bg-warning/10",
    iconColor: "text-warning",
  },
  orange: {
    dotColor: "bg-orange-500",
    badgeBg: "bg-orange-500/10",
    badgeText: "text-orange-600",
    iconBg: "bg-orange-500/10",
    iconColor: "text-orange-500",
  },
  red: {
    dotColor: "bg-danger",
    badgeBg: "bg-danger/10",
    badgeText: "text-danger",
    iconBg: "bg-danger/10",
    iconColor: "text-danger",
  },
};

// Format nilai numerik dengan 2 desimal. String dibiarkan apa adanya.
function formatNilai(value: number | string): string {
  if (typeof value === "number") {
    return Number.isInteger(value)
      ? value.toString()
      : value.toFixed(2);
  }
  return value;
}

export default function MetricCard({
  title,
  value,
  unit,
  status,
  color,
  icon,
  description,
  isLoading = false,
}: MetricCardProps) {
  // Skeleton: neomorphic card kosong dengan shimmer selama data dimuat
  if (isLoading) {
    return (
      <div className="neu-card p-5">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-3 w-20 animate-shimmer rounded-full" />
            <div className="h-10 w-10 animate-shimmer rounded-xl" />
          </div>
          <div className="h-10 w-32 animate-shimmer rounded-lg" />
          <div className="h-6 w-24 animate-shimmer rounded-full" />
        </div>
      </div>
    );
  }

  const styleWarna = PETA_WARNA[color] ?? PETA_WARNA.green;
  const IconComponent = ICON_MAP[icon] ?? BarChart3;

  // Pulse dot jika kondisi tidak normal (warna selain hijau).
  const abnormal = color !== "green";

  return (
    <div className="neu-card group relative overflow-hidden p-5 transition-all duration-300 hover:shadow-neu-raised-lg">
      {/* Status dot di kanan atas */}
      <div className="absolute right-4 top-4">
        <span className="relative flex h-2.5 w-2.5">
          {abnormal && (
            <span
              className={`absolute inline-flex h-full w-full animate-ping rounded-full ${styleWarna.dotColor} opacity-50`}
            />
          )}
          <span
            className={`relative inline-flex h-2.5 w-2.5 rounded-full ${styleWarna.dotColor}`}
          />
        </span>
      </div>

      {/* Icon di kiri atas */}
      <div
        className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${styleWarna.iconBg}`}
      >
        <IconComponent
          className={`h-5 w-5 ${styleWarna.iconColor}`}
          strokeWidth={1.5}
        />
      </div>

      {/* Label */}
      <p className="label-caps mt-3 text-on-surface-variant">{title}</p>

      {/* Nilai sensor — LCD style */}
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="sensor-value text-3xl text-on-surface">
          {formatNilai(value)}
        </span>
        {unit && (
          <span className="text-sm font-medium text-on-surface-variant">
            {unit}
          </span>
        )}
      </div>

      {/* Status badge — pill */}
      <span
        className={`mt-3 inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${styleWarna.badgeBg} ${styleWarna.badgeText}`}
      >
        {status}
      </span>

      {/* Deskripsi opsional */}
      {description && (
        <p className="mt-2 text-[11px] leading-relaxed text-on-surface-variant/70">
          {description}
        </p>
      )}
    </div>
  );
}
