import { useEffect, useState } from "react";

export const MET_AT_ISO = "2026-12-24T21:32:00+03:00";
const MET_AT_MS = new Date(MET_AT_ISO).getTime();

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

type Elapsed = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

function getElapsed(nowMs: number): Elapsed {
  const diff = Math.max(0, nowMs - MET_AT_MS);
  return {
    days: Math.floor(diff / DAY_MS),
    hours: Math.floor(diff / HOUR_MS) % 24,
    minutes: Math.floor(diff / MINUTE_MS) % 60,
    seconds: Math.floor((diff % MINUTE_MS) / SECOND_MS),
  };
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

type MeetCounterProps = {
  variant?: "line" | "blocks";
  className?: string;
};

export default function MeetCounter({ variant = "line", className = "" }: MeetCounterProps) {
  const [elapsed, setElapsed] = useState<Elapsed>(() => getElapsed(Date.now()));

  useEffect(() => {
    setElapsed(getElapsed(Date.now()));
    const id = window.setInterval(() => {
      setElapsed(getElapsed(Date.now()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const ariaText = `24 Aralık 2026, 21.32'den beri ${elapsed.days} gün, ${elapsed.hours} saat, ${elapsed.minutes} dakika, ${elapsed.seconds} saniye geçti.`;

  if (variant === "line") {
    return (
      <div
        className={`meet-counter inline-flex flex-wrap items-baseline justify-center gap-x-2 gap-y-1 text-xs text-[#cfc3ba] sm:text-[13px] ${className}`}
        role="timer"
        aria-live="off"
        aria-label={ariaText}
      >
        <span className="text-[#a89990]">24 Aralık 21.32’den beri</span>
        <span className="inline-flex items-baseline gap-1.5 tabular-nums">
          <span className="meet-num">{elapsed.days}</span>
          <span className="text-[#b8aba1]">gün</span>
          <span className="meet-num">{pad2(elapsed.hours)}</span>
          <span className="text-[#b8aba1]">saat</span>
          <span className="meet-num">{pad2(elapsed.minutes)}</span>
          <span className="text-[#b8aba1]">dakika</span>
          <span className="meet-num text-[#efe6de]">{pad2(elapsed.seconds)}</span>
          <span className="text-[#b8aba1]">saniye</span>
        </span>
      </div>
    );
  }

  const items: { value: string; label: string }[] = [
    { value: String(elapsed.days), label: "gün" },
    { value: pad2(elapsed.hours), label: "saat" },
    { value: pad2(elapsed.minutes), label: "dakika" },
    { value: pad2(elapsed.seconds), label: "saniye" },
  ];

  return (
    <div
      className={`meet-counter inline-grid grid-cols-4 gap-2 sm:gap-3 ${className}`}
      role="timer"
      aria-live="off"
      aria-label={ariaText}
    >
      {items.map((item) => (
        <div
          key={item.label}
          className="min-w-[64px] rounded-xl border border-white/10 bg-white/[0.04] px-2 py-2.5 text-center sm:min-w-[76px] sm:px-3 sm:py-3"
        >
          <div className="text-xl font-semibold text-[#f4ede7] tabular-nums sm:text-2xl">
            <span className="meet-num">{item.value}</span>
          </div>
          <div className="mt-0.5 text-[11px] tracking-wide text-[#b5a89f] sm:text-xs">{item.label}</div>
        </div>
      ))}
    </div>
  );
}
