// Buluşma planı ayarları: tarih/saat ve yeri buradan değiştirebilirsin.
// Saat dilimi Türkiye (+03:00) baz alınır; telefonlarda yerel saate doğru çevrilir.
export const MEETING_TITLE = "Beril ile buluşma";
export const MEETING_START_ISO = "2027-01-02T19:30:00+03:00";
export const MEETING_END_ISO = "2027-01-02T21:30:00+03:00";
export const MEETING_LOCATION = ""; // Örn: "Moda, Kadıköy" yazabilirsin; boşsa yer alanı eklenmez.
export const MEETING_DESCRIPTION = "Buluşma sözü verildi. Yeri ve detayları birlikte konuşacağız.";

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

export function buildMeetingIcs(): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Beril//Bulusma Plani//TR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:beril-bulusma-${toIcsUtc(new Date(MEETING_START_ISO))}@local`,
    `DTSTAMP:${toIcsUtc(new Date())}`,
    `DTSTART:${toIcsUtc(new Date(MEETING_START_ISO))}`,
    `DTEND:${toIcsUtc(new Date(MEETING_END_ISO))}`,
    `SUMMARY:${escapeIcsText(MEETING_TITLE)}`,
    `DESCRIPTION:${escapeIcsText(MEETING_DESCRIPTION)}`,
  ];

  if (MEETING_LOCATION.trim()) {
    lines.push(`LOCATION:${escapeIcsText(MEETING_LOCATION)}`);
  }

  lines.push(
    "BEGIN:VALARM",
    "TRIGGER:-PT2H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(MEETING_TITLE)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR"
  );

  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}

export function getMeetingDateLabel(): string {
  const parts = new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "long",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(MEETING_START_ISO));

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("day")} ${get("month")} ${get("weekday")} · ${get("hour")}.${get("minute")}`;
}
