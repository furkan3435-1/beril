// Buluşma planı: günü, saati ve yeri sayfada Beril seçer.
// Buradaki varsayılan değer yalnızca kutucukta önceden dolu görünecek öneridir; o değiştirebilir.
export const DEFAULT_MEETING_LOCAL = "2027-01-02T19:30"; // datetime-local biçimi (YYYY-AA-GGTHH:dd)
export const MEETING_DURATION_MINUTES = 120; // Buluşma kaç saat sürecek (takvimdeki bitiş saati)
export const MEETING_TITLE = "Beril ile buluşma";
export const MEETING_DESCRIPTION = "Yeni yılın ilk buluşması. Günü ve saati Beril seçti.";

export function parseMeetingLocal(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  // 31 Şubat gibi taşan tarihleri de ele (datetime-local normalde engeller ama elle girilme ihtimaline karşı).
  const [datePart, timePart] = value.split("T");
  const [y, m, d] = datePart.split("-").map(Number);
  const [hh, mm] = timePart.slice(0, 5).split(":").map(Number);
  if (
    date.getFullYear() !== y ||
    date.getMonth() + 1 !== m ||
    date.getDate() !== d ||
    date.getHours() !== hh ||
    date.getMinutes() !== mm
  ) {
    return null;
  }
  return date;
}

function toIcsUtc(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function charByteLength(codePoint: number): number {
  if (codePoint < 0x80) return 1;
  if (codePoint < 0x800) return 2;
  if (codePoint < 0x10000) return 3;
  return 4;
}

// RFC 5545: satırlar en fazla 75 oktet; Türkçe karakterleri bölmeden katlanır.
function foldLine(line: string): string {
  const chars = Array.from(line);
  const out: string[] = [];
  let current = "";
  let bytes = 0;

  for (const ch of chars) {
    const w = charByteLength(ch.codePointAt(0) ?? 0);
    if (bytes + w > 72 && current.length > 0) {
      out.push(current);
      current = ch;
      bytes = w;
    } else {
      current += ch;
      bytes += w;
    }
  }
  if (current) out.push(current);
  return out.join("\r\n ");
}

export function buildMeetingIcs(start: Date, place: string): string {
  const end = new Date(start.getTime() + MEETING_DURATION_MINUTES * 60_000);
  const location = place.trim();

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Beril//Bulusma Plani//TR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:beril-bulusma-${toIcsUtc(start)}@beril`,
    `DTSTAMP:${toIcsUtc(new Date())}`,
    `DTSTART:${toIcsUtc(start)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:${escapeIcsText(MEETING_TITLE)}`,
    `DESCRIPTION:${escapeIcsText(MEETING_DESCRIPTION)}`,
  ];

  if (location) {
    lines.push(`LOCATION:${escapeIcsText(location)}`);
  }

  lines.push(
    "BEGIN:VALARM",
    "TRIGGER:-PT1H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(MEETING_TITLE)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR"
  );

  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}

export function formatMeetingLabel(date: Date): string {
  const parts = new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "long",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("day")} ${get("month")} ${get("weekday")} · ${get("hour")}.${get("minute")}`;
}
