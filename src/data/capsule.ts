// Zaman kapsülü ayarları: açılacağı tarih/saat ve içindeki mesaj buradan değişir.
export const CAPSULE_UNLOCK_ISO = "2027-01-01T00:00:00+03:00";
export const CAPSULE_LABEL = "Yılbaşına saklanan not";
export const CAPSULE_MESSAGE =
  "Bunu yılbaşında açman için saklamıştım. Söylemesi kolay ama gerçek: yanımda olduğun için mutluyum. Bu yıl bol bol görüşelim, Beril.";

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export function getCapsuleUnlockMs(): number {
  return new Date(CAPSULE_UNLOCK_ISO).getTime();
}

export function getCapsuleDateLabel(): string {
  const parts = new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(CAPSULE_UNLOCK_ISO));

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("day")} ${get("month")} ${get("year")} · ${get("hour")}.${get("minute")}`;
}

export function getCapsuleRemainingText(nowMs: number): string {
  const diff = getCapsuleUnlockMs() - nowMs;
  if (diff <= 0) return "";

  const days = Math.floor(diff / DAY_MS);
  const hours = Math.floor((diff % DAY_MS) / HOUR_MS);
  const minutes = Math.floor((diff % HOUR_MS) / MINUTE_MS);

  if (days > 0) return `${days} gün ${hours} saat kaldı`;
  if (hours > 0) return `${hours} saat ${minutes} dakika kaldı`;
  if (minutes >= 1) return `${minutes} dakika kaldı`;
  return "Açılmasına çok az kaldı";
}
