import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import EyesBackground from "./components/EyesBackground";
import MeetCounter from "./components/MeetCounter";
import {
  NO_FINAL_NOTE,
  NO_FINAL_SUBNOTE,
  NO_FINAL_THRESHOLD,
  getNoLabel,
  getNoNote,
} from "./data/noNotes";
import {
  DEFAULT_MEETING_LOCAL,
  buildMeetingIcs,
  formatMeetingLabel,
  parseMeetingLocal,
} from "./data/calendarPlan";
import {
  CAPSULE_LABEL,
  CAPSULE_MESSAGE,
  getCapsuleDateLabel,
  getCapsuleRemainingText,
  getCapsuleUnlockMs,
} from "./data/capsule";

type SparkPiece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  spin: number;
  heart: boolean;
};

type CopyStatus = "idle" | "ok" | "fail";
type CalendarStatus = "idle" | "ok" | "fail" | "invalid" | "past";

const DEFAULT_VOLUME = 0.45;
const ARENA_PAD = 6;
const SPARK_COLORS = ["#e8b4a6", "#d4847c", "#f0d9c8", "#c98a8a", "#e6c79c"];
const CAPSULE_DATE_LABEL = getCapsuleDateLabel();
const CAPSULE_UNLOCK_MS = getCapsuleUnlockMs();
const STORAGE_MEETING_WHEN = "beril_meeting_when_v1";
const STORAGE_MEETING_PLACE = "beril_meeting_place_v1";

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Gizli sekme gibi depolama kapalıysa sessizce geç.
  }
}

export default function App() {
  const [noCount, setNoCount] = useState(0);
  const [yesPressed, setYesPressed] = useState(false);
  const [sceneOnly, setSceneOnly] = useState(false);
  const [isMusicOn, setIsMusicOn] = useState(false);
  const [musicAvailable, setMusicAvailable] = useState(true);
  const [volume, setVolume] = useState(DEFAULT_VOLUME);
  const [noPosition, setNoPosition] = useState({ x: 12, y: 12 });
  const [copyStatus, setCopyStatus] = useState<CopyStatus>("idle");
  const [capsuleNowMs, setCapsuleNowMs] = useState(() => Date.now());
  const [capsuleOpen, setCapsuleOpen] = useState(false);
  const [capsuleNudge, setCapsuleNudge] = useState(false);
  const [calendarStatus, setCalendarStatus] = useState<CalendarStatus>("idle");
  const [meetingWhen, setMeetingWhen] = useState<string>(() => {
    const saved = readStorage(STORAGE_MEETING_WHEN);
    return saved && parseMeetingLocal(saved) ? saved : DEFAULT_MEETING_LOCAL;
  });
  const [meetingPlace, setMeetingPlace] = useState<string>(
    () => readStorage(STORAGE_MEETING_PLACE) ?? ""
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const shouldAutoPlayRef = useRef(true);
  const actionAreaRef = useRef<HTMLDivElement | null>(null);
  const noButtonRef = useRef<HTMLButtonElement | null>(null);
  const manualUrlRef = useRef<HTMLInputElement | null>(null);
  const sparkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparkFrameRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const calendarTimerRef = useRef<number | null>(null);
  const calendarUrlRef = useRef<string | null>(null);

  const capsuleUnlocked = capsuleNowMs >= CAPSULE_UNLOCK_MS;

  const isFinalStage = noCount >= NO_FINAL_THRESHOLD;
  const noLabel = getNoLabel(noCount, isFinalStage);
  const noNote = isFinalStage ? NO_FINAL_NOTE : getNoNote(noCount);
  const yesScale = Math.min(1 + noCount * 0.012, 1.12);
  const yesFontSize = Math.min(19 + noCount * 0.25, 23);

  const getBounds = useCallback(() => {
    const area = actionAreaRef.current;
    const btn = noButtonRef.current;
    if (!area || !btn) return null;

    const areaRect = area.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    const maxX = Math.max(ARENA_PAD, areaRect.width - btnRect.width - ARENA_PAD);
    const maxY = Math.max(ARENA_PAD, areaRect.height - btnRect.height - ARENA_PAD);
    return { minX: ARENA_PAD, minY: ARENA_PAD, maxX, maxY, btnWidth: btnRect.width };
  }, []);

  const centerNoButton = useCallback(() => {
    const bounds = getBounds();
    if (!bounds) return;
    setNoPosition({
      x: (bounds.minX + bounds.maxX) / 2,
      y: clamp(12, bounds.minY, bounds.maxY),
    });
  }, [getBounds]);

  const moveNoButton = useCallback(() => {
    const bounds = getBounds();
    if (!bounds) return;

    setNoPosition((prev) => {
      let nextX = prev.x;
      let nextY = prev.y;

      for (let attempt = 0; attempt < 10; attempt++) {
        const candidateX = bounds.minX + Math.random() * (bounds.maxX - bounds.minX);
        const candidateY = bounds.minY + Math.random() * (bounds.maxY - bounds.minY);
        const distance = Math.hypot(candidateX - prev.x, candidateY - prev.y);
        nextX = candidateX;
        nextY = candidateY;
        if (distance >= Math.min(56, (bounds.maxX - bounds.minX) / 3)) break;
      }

      return {
        x: clamp(nextX, bounds.minX, bounds.maxX),
        y: clamp(nextY, bounds.minY, bounds.maxY),
      };
    });
  }, [getBounds]);

  // İlk konum: "Hayır" alanının üst ortası (taşmadan, sabit DOM düğümü).
  useLayoutEffect(() => {
    centerNoButton();
  }, [centerNoButton]);

  // Tıklamada kaçış ve etiket genişliği değişiminde sınırlar içinde kalma.
  useEffect(() => {
    if (yesPressed) return;
    const id = window.requestAnimationFrame(() => {
      const bounds = getBounds();
      if (!bounds) return;

      if (noCount === 0) {
        centerNoButton();
        return;
      }

      if (noCount < NO_FINAL_THRESHOLD) {
        moveNoButton();
      } else {
        setNoPosition((prev) => ({
          x: clamp(prev.x, bounds.minX, bounds.maxX),
          y: clamp(prev.y, bounds.minY, bounds.maxY),
        }));
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, [centerNoButton, getBounds, moveNoButton, noCount, noLabel, yesPressed]);

  // Ekran boyutu değişse bile düğme ekran/alan dışına çıkmasın.
  useEffect(() => {
    if (yesPressed) return;
    const keepInside = () => {
      if (noCount === 0) {
        centerNoButton();
        return;
      }
      const bounds = getBounds();
      if (!bounds) return;
      setNoPosition((prev) => ({
        x: clamp(prev.x, bounds.minX, bounds.maxX),
        y: clamp(prev.y, bounds.minY, bounds.maxY),
      }));
    };

    window.addEventListener("resize", keepInside);
    window.addEventListener("orientationchange", keepInside);
    return () => {
      window.removeEventListener("resize", keepInside);
      window.removeEventListener("orientationchange", keepInside);
    };
  }, [centerNoButton, getBounds, noCount, yesPressed]);

  const setupAudio = useCallback(() => {
    if (audioRef.current) return audioRef.current;
    const base = import.meta.env.BASE_URL || "/";
    const src = `${base.endsWith("/") ? base : `${base}/`}music.mp3`;
    const audio = new Audio(src);
    audio.loop = true;
    audio.volume = DEFAULT_VOLUME;
    audio.preload = "auto";
    audio.load();
    audioRef.current = audio;
    return audio;
  }, []);

  useEffect(() => {
    const audio = setupAudio();

    const onPlay = () => setIsMusicOn(true);
    const onPause = () => setIsMusicOn(false);
    const onError = () => {
      setIsMusicOn(false);
      setMusicAvailable(false);
      shouldAutoPlayRef.current = false;
    };

    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("error", onError);

    return () => {
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("error", onError);
      try {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      } catch {
        // Tarayıcı temizlik hatasını yoksay.
      }
      audioRef.current = null;
    };
  }, [setupAudio]);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.volume = volume;
  }, [volume]);

  const playMusic = useCallback(async () => {
    const audio = setupAudio();
    try {
      await audio.play();
      setIsMusicOn(true);
    } catch {
      // Otomatik oynatma engellenirse bir sonraki kullanıcı etkileşiminde tekrar denenir.
      setIsMusicOn(false);
    }
  }, [setupAudio]);

  // İlk etkileşimde müziği başlat (müzik paneline yapılan tıklamalar ve bilerek kapatma hariç).
  useEffect(() => {
    const tryStart = (event: Event) => {
      if (!shouldAutoPlayRef.current) return;
      const target = event.target as Element | null;
      if (target && typeof target.closest === "function" && target.closest("[data-music-control]")) {
        return;
      }
      const audio = audioRef.current;
      if (audio && audio.paused) {
        void playMusic();
      }
    };

    window.addEventListener("pointerdown", tryStart, { passive: true });
    window.addEventListener("keydown", tryStart);
    return () => {
      window.removeEventListener("pointerdown", tryStart);
      window.removeEventListener("keydown", tryStart);
    };
  }, [playMusic]);

  // "Sadece gözleri izle" modunda Esc ile karta dönüş.
  useEffect(() => {
    if (!sceneOnly) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSceneOnly(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sceneOnly]);

  useEffect(() => {
    if (copyStatus === "fail" && manualUrlRef.current) {
      manualUrlRef.current.focus();
      manualUrlRef.current.select();
    }
  }, [copyStatus]);

  // Zaman kapsülü açıkken sayfa açıksa saati geldiğinde kendiliğinden açılsın.
  useEffect(() => {
    if (capsuleUnlocked) return;
    const id = window.setInterval(() => {
      setCapsuleNowMs(Date.now());
    }, 30000);
    return () => window.clearInterval(id);
  }, [capsuleUnlocked]);

  useEffect(() => {
    return () => {
      if (sparkFrameRef.current !== null) {
        window.cancelAnimationFrame(sparkFrameRef.current);
      }
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (calendarTimerRef.current !== null) {
        window.clearTimeout(calendarTimerRef.current);
      }
      if (calendarUrlRef.current !== null) {
        URL.revokeObjectURL(calendarUrlRef.current);
      }
    };
  }, []);

  const launchSoftCelebration = useCallback(() => {
    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return;

    const canvas = sparkCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pieces: SparkPiece[] = Array.from({ length: 44 }, (_, i) => ({
      x: width * 0.5 + (Math.random() - 0.5) * width * 0.5,
      y: height * 0.56 + (Math.random() - 0.5) * 80,
      vx: (Math.random() - 0.5) * 1.6,
      vy: -0.9 - Math.random() * 1.5,
      size: 3 + Math.random() * 5,
      color: SPARK_COLORS[i % SPARK_COLORS.length],
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.03,
      heart: i % 3 === 0,
    }));

    const start = performance.now();
    const duration = 4400;

    const drawHeart = (
      x: number,
      y: number,
      size: number,
      rotation: number,
      color: string,
      alpha: number
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotation);
      ctx.scale(size / 14, size / 14);
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(0, 3);
      ctx.bezierCurveTo(0, -2, -8, -2, -8, 3);
      ctx.bezierCurveTo(-8, 7, -3, 10, 0, 13);
      ctx.bezierCurveTo(3, 10, 8, 7, 8, 3);
      ctx.bezierCurveTo(8, -2, 0, -2, 0, 3);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();
    };

    const tick = (now: number) => {
      const progress = (now - start) / duration;
      ctx.clearRect(0, 0, width, height);

      if (progress >= 1) {
        sparkFrameRef.current = null;
        return;
      }

      const fade = progress < 0.2 ? progress / 0.2 : 1 - (progress - 0.2) / 0.8;

      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.002;
        p.rotation += p.spin;
        const alpha = Math.max(0, Math.min(1, fade)) * 0.55;

        if (p.heart) {
          drawHeart(p.x, p.y, p.size * 1.8, p.rotation, p.color, alpha);
        } else {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.65, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.fill();
          ctx.restore();
        }
      }

      sparkFrameRef.current = window.requestAnimationFrame(tick);
    };

    if (sparkFrameRef.current !== null) {
      window.cancelAnimationFrame(sparkFrameRef.current);
    }
    sparkFrameRef.current = window.requestAnimationFrame(tick);
  }, []);

  const handleNoClick = useCallback(() => {
    if (isFinalStage) return;
    setNoCount((prev) => prev + 1);
  }, [isFinalStage]);

  const handleYesClick = useCallback(() => {
    setYesPressed(true);
    setSceneOnly(false);
    setCapsuleNowMs(Date.now());
    launchSoftCelebration();
  }, [launchSoftCelebration]);

  const handleBackToQuestion = useCallback(() => {
    setYesPressed(false);
    setSceneOnly(false);
    setNoCount(0);
    setCopyStatus("idle");
    setCapsuleOpen(false);
    setCapsuleNudge(false);
    setCalendarStatus("idle");
  }, []);

  const handleCopyLink = useCallback(async () => {
    const url = window.location.href;
    let success = false;

    if (navigator.clipboard && window.isSecureContext) {
      try {
        await Promise.race([
          navigator.clipboard.writeText(url),
          new Promise<never>((_, reject) =>
            window.setTimeout(() => reject(new Error("timeout")), 1500)
          ),
        ]);
        success = true;
      } catch {
        success = false;
      }
    }

    if (!success) {
      try {
        const input = document.createElement("textarea");
        input.value = url;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.top = "0";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        success = document.execCommand("copy");
        document.body.removeChild(input);
      } catch {
        success = false;
      }
    }

    setCopyStatus(success ? "ok" : "fail");
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    if (success) {
      copyTimerRef.current = window.setTimeout(() => setCopyStatus("idle"), 2600);
    }
  }, []);

  // Seçtiği tarih ve yeri cihazında hatırla.
  useEffect(() => {
    writeStorage(STORAGE_MEETING_WHEN, meetingWhen);
  }, [meetingWhen]);

  useEffect(() => {
    writeStorage(STORAGE_MEETING_PLACE, meetingPlace);
  }, [meetingPlace]);

  const handleDownloadCalendar = useCallback(() => {
    const start = parseMeetingLocal(meetingWhen);

    if (!start) {
      setCalendarStatus("invalid");
    } else if (start.getTime() <= Date.now()) {
      setCalendarStatus("past");
    } else {
      try {
        const ics = buildMeetingIcs(start, meetingPlace);
        const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });

        if (calendarUrlRef.current !== null) {
          URL.revokeObjectURL(calendarUrlRef.current);
        }
        const url = URL.createObjectURL(blob);
        calendarUrlRef.current = url;

        const link = document.createElement("a");
        link.href = url;
        link.download = "beril-bulusma.ics";
        link.style.position = "fixed";
        link.style.left = "-9999px";
        document.body.appendChild(link);
        link.click();
        window.setTimeout(() => link.remove(), 1500);

        setCalendarStatus("ok");
      } catch {
        setCalendarStatus("fail");
      }
    }

    if (calendarTimerRef.current !== null) window.clearTimeout(calendarTimerRef.current);
    calendarTimerRef.current = window.setTimeout(() => setCalendarStatus("idle"), 5000);
  }, [meetingPlace, meetingWhen]);

  const toggleMusic = useCallback(async () => {
    const audio = setupAudio();
    if (audio.paused) {
      shouldAutoPlayRef.current = true;
      setMusicAvailable(true);
      await playMusic();
    } else {
      shouldAutoPlayRef.current = false;
      audio.pause();
      setIsMusicOn(false);
    }
  }, [playMusic, setupAudio]);

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden">
      <EyesBackground noCount={noCount} calm={yesPressed} />

      {/* Üst kontroller */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between gap-2 p-3 sm:p-4">
        <div className="pointer-events-auto rounded-full border border-white/10 bg-[#141018]/60 px-2.5 py-1.5 text-[11px] text-[#cbbdb3] backdrop-blur-md sm:px-3 sm:text-xs">
          24.12.2026
        </div>

        <div
          data-music-control
          className="control-panel pointer-events-auto w-[164px] rounded-2xl p-2 shadow-lg sm:w-[192px] sm:p-2.5"
        >
          <button
            type="button"
            onClick={toggleMusic}
            className="flex w-full items-center justify-between gap-2 rounded-xl px-1 py-0.5 text-left text-xs font-medium text-[#efe6de] transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4847c] sm:text-[13px]"
            aria-label={isMusicOn ? "Müziği kapat" : "Müziği aç"}
            aria-pressed={isMusicOn}
            title={isMusicOn ? "Müziği kapat" : "Müziği aç"}
          >
            <span className="flex items-center gap-2">
              <span
                className="flex h-3.5 w-3 items-end justify-center gap-[2px]"
                aria-hidden="true"
              >
                {isMusicOn ? (
                  <>
                    <span className="eq-bar" />
                    <span className="eq-bar" />
                    <span className="eq-bar" />
                  </>
                ) : (
                  <span className="text-xs leading-none text-[#b9aca2]">♪</span>
                )}
              </span>
              <span>
                {isMusicOn
                  ? volume === 0
                    ? "Sessizde"
                    : "Müzik açık"
                  : musicAvailable
                    ? "Müziği aç"
                    : "Tekrar dene"}
              </span>
            </span>
            <svg
              viewBox="0 0 24 24"
              className="h-3.5 w-3.5 shrink-0 text-[#b9aca2]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M11 5 6 9H2v6h4l5 4V5z" />
              {isMusicOn ? (
                <>
                  <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                  <path d="M18.5 5.5a9 9 0 0 1 0 13" />
                </>
              ) : (
                <path d="m16 9 5 6m0-6-5 6" />
              )}
            </svg>
          </button>

          <label className="mt-1.5 flex items-center gap-2 px-1 text-[10px] text-[#b9aca2]">
            <span>Ses</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(event) => {
                const next = clamp(Number(event.target.value), 0, 1);
                setVolume(next);
              }}
              className="volume-slider w-full"
              aria-label="Ses seviyesi"
            />
            <span className="w-7 text-right tabular-nums">{Math.round(volume * 100)}</span>
          </label>

          {!musicAvailable && (
            <p className="mt-1 px-1 text-[10px] leading-tight text-[#e2a49c]">
              Dosya şu an açılamadı.
            </p>
          )}
        </div>
      </header>

      {/* Sahne modu: kartı kaldırıp arka planı izleme */}
      {sceneOnly && (
        <div className="fixed inset-0 z-20 flex items-end justify-center p-5">
          <button
            type="button"
            autoFocus
            onClick={() => setSceneOnly(false)}
            className="btn-quiet rounded-full px-5 py-2.5 text-sm shadow-lg backdrop-blur-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4847c]"
          >
            Karta dön
          </button>
        </div>
      )}

      {/* Ana içerik */}
      {!sceneOnly && (
        <main className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-[620px] flex-col items-center justify-center px-3 pb-8 pt-28 sm:px-6 sm:pb-10 sm:pt-32">
          <section className="glass-card fade-up w-full max-w-[540px] rounded-[26px] px-5 py-6 text-center sm:px-9 sm:py-9">
            {yesPressed ? (
              <div className="flex flex-col items-center">
                <p className="mb-3 text-xs font-medium tracking-[0.18em] text-[#d8a39b] uppercase">
                  Cevabın: Evet
                </p>
                <h1 className="mb-3 text-[1.65rem] font-semibold leading-snug text-[#f6efe9] sm:text-4xl">
                  Ben de seni seviyorum, Beril.
                </h1>
                <p className="mb-6 max-w-md text-sm leading-relaxed text-[#d3c6bc] sm:text-base">
                  24 Aralık gecesi aklıma düşüp çıkmayan cevaptı. Bunu söylemen iyi geldi.
                </p>

                <p className="mb-3 text-xs text-[#b5a89f]">Tanışalı şu kadar oldu:</p>
                <MeetCounter variant="blocks" className="mb-5" />

                {/* Zaman kapsülü */}
                <div className="mb-3 w-full rounded-2xl border border-white/[0.09] bg-white/[0.03] px-4 py-3 text-left">
                  {capsuleUnlocked ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setCapsuleOpen((prev) => !prev)}
                        aria-expanded={capsuleOpen}
                        className="flex w-full items-center justify-between gap-3 rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4847c]"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <svg
                            viewBox="0 0 24 24"
                            className="h-4 w-4 shrink-0 text-[#e0a097]"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <rect x="3" y="5" width="18" height="14" rx="2" />
                            <path d="m3 7 9 6 9-6" />
                          </svg>
                          <span className="min-w-0">
                            <span className="block text-xs font-medium text-[#efe6de]">{CAPSULE_LABEL}</span>
                            <span className="block text-[11px] text-[#bfb1a7]">
                              {capsuleOpen ? "Kapatmak için dokun" : "Açmak için dokun"}
                            </span>
                          </span>
                        </span>
                        <span className="shrink-0 rounded-full bg-[#d4847c]/15 px-2.5 py-0.5 text-[10px] text-[#e8b4a6]">
                          {capsuleOpen ? "Açık" : "Hazır"}
                        </span>
                      </button>
                      {capsuleOpen && (
                        <div className="fade-up mt-3 space-y-3 border-t border-white/[0.08] pt-3.5 text-[13.5px] leading-relaxed text-[#ece3dc]">
                          {CAPSULE_MESSAGE.split("\n\n").map((paragraph, index) => (
                            <p key={index}>{paragraph}</p>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setCapsuleNudge(true)}
                        aria-expanded={capsuleNudge}
                        className="flex w-full items-center justify-between gap-3 rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4847c]"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <svg
                            viewBox="0 0 24 24"
                            className="h-4 w-4 shrink-0 text-[#b9aca2]"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <rect x="5" y="11" width="14" height="10" rx="2" />
                            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                          </svg>
                          <span className="min-w-0">
                            <span className="block text-xs font-medium text-[#d8cec6]">{CAPSULE_LABEL}</span>
                            <span className="block text-[11px] text-[#bfb1a7]">
                              {getCapsuleRemainingText(capsuleNowMs)}
                            </span>
                          </span>
                        </span>
                        <span className="shrink-0 rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[10px] text-[#b5a89f]">
                          Kapalı
                        </span>
                      </button>
                      {capsuleNudge && (
                        <p className="mt-2.5 text-[11px] leading-snug text-[#d8a39b]" role="status">
                          Saati gelmeden açılmıyor. Açılacağı zaman: {CAPSULE_DATE_LABEL}
                        </p>
                      )}
                    </>
                  )}
                </div>

                {/* Buluşma tarihini Beril seçer + Takvime ekle */}
                <div className="mb-5 w-full rounded-2xl border border-white/[0.09] bg-white/[0.03] px-4 py-3.5 text-left">
                  <p className="text-xs font-medium text-[#efe6de]">Buluşma zamanını sen seç</p>
                  <p className="mt-0.5 text-[11px] text-[#bfb1a7]">
                    Günü ve saati sen belirle, takvimine ekleyelim.
                  </p>

                  <label htmlFor="meeting-datetime" className="mt-3 block text-[11px] text-[#cfc3b9]">
                    Gün ve saat
                  </label>
                  <input
                    id="meeting-datetime"
                    type="datetime-local"
                    value={meetingWhen}
                    onChange={(event) => {
                      setMeetingWhen(event.target.value);
                      setCalendarStatus("idle");
                    }}
                    style={{ colorScheme: "dark" }}
                    className="mt-1.5 w-full min-w-0 rounded-xl border border-white/10 bg-[#141018]/90 px-3 py-2.5 text-sm text-[#f6efe9] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4847c]"
                  />

                  <label htmlFor="meeting-place" className="mt-2.5 block text-[11px] text-[#cfc3b9]">
                    Nerede? (isteğe bağlı)
                  </label>
                  <input
                    id="meeting-place"
                    type="text"
                    maxLength={80}
                    value={meetingPlace}
                    onChange={(event) => {
                      setMeetingPlace(event.target.value);
                      setCalendarStatus("idle");
                    }}
                    placeholder="Örn: Moda’da kahve"
                    className="mt-1.5 w-full min-w-0 rounded-xl border border-white/10 bg-[#141018]/90 px-3 py-2.5 text-sm text-[#f6efe9] placeholder:text-[#8e8179] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4847c]"
                  />

                  <button
                    type="button"
                    onClick={handleDownloadCalendar}
                    className="btn-quiet mt-3 flex w-full items-center justify-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4847c] active:scale-[0.99]"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="h-4 w-4 shrink-0 text-[#e0a097]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="3" y="5" width="18" height="16" rx="2" />
                      <path d="M16 3v4M8 3v4M3 11h18" />
                    </svg>
                    <span>Buluşmayı takvime ekle</span>
                  </button>

                  <div
                    className={`mt-2 text-center text-[11px] leading-snug ${
                      calendarStatus === "invalid" ||
                      calendarStatus === "past" ||
                      calendarStatus === "fail"
                        ? "text-[#e8b4a6]"
                        : calendarStatus === "ok"
                          ? "text-[#cde3c5]"
                          : "text-[#c2b4aa]"
                    }`}
                    aria-live="polite"
                  >
                    {calendarStatus === "ok"
                      ? "Takvim dosyası indirildi. Takvim uygulamasında açabilirsin."
                      : calendarStatus === "invalid"
                        ? "Önce geçerli bir gün ve saat seç."
                        : calendarStatus === "past"
                          ? "Seçtiğin saat geçmişte kaldı. İleride bir zaman seçelim."
                          : calendarStatus === "fail"
                            ? "Dosya indirilemedi. Tarayıcı indirmelere izin vermiyor olabilir."
                            : (() => {
                                const parsed = parseMeetingLocal(meetingWhen);
                                return parsed
                                  ? `Seçtiğin zaman: ${formatMeetingLabel(parsed)}`
                                  : "Gün ve saat seçmeyi unutma.";
                              })()}
                  </div>
                </div>

                <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="btn-yes w-full rounded-2xl px-4 py-3 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e8b4a6] active:scale-[0.99]"
                  >
                    {copyStatus === "ok" ? "Bağlantı kopyalandı" : "Bağlantıyı kopyala"}
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToQuestion}
                    className="btn-quiet w-full rounded-2xl px-4 py-3 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4847c] active:scale-[0.99]"
                  >
                    Soruyu tekrar göster
                  </button>
                </div>

                {copyStatus === "fail" && (
                  <div className="mt-3 w-full text-left" role="status">
                    <p className="mb-1.5 text-xs text-[#e2a49c]">
                      Tarayıcı otomatik kopyalamaya izin vermedi. Bağlantı hazır, kopyalayabilirsin:
                    </p>
                    <input
                      ref={manualUrlRef}
                      type="text"
                      readOnly
                      value={typeof window !== "undefined" ? window.location.href : ""}
                      onFocus={(event) => event.currentTarget.select()}
                      className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-[#efe6de] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4847c]"
                      aria-label="Sayfa bağlantısı"
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setSceneOnly(true)}
                  className="mt-5 text-xs text-[#bfb1a7] underline decoration-white/20 underline-offset-4 transition hover:text-[#f3ece6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4847c]"
                >
                  Sadece gözleri izle
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <p className="mb-2.5 text-xs font-medium tracking-[0.18em] text-[#d8a39b] uppercase">
                  Beril’e
                </p>
                <h1 className="mb-3 text-[1.65rem] font-semibold leading-snug text-[#f6efe9] sm:text-[2.3rem]">
                  Beril, beni seviyor musun?
                </h1>
                <p className="mb-5 max-w-sm text-sm leading-relaxed text-[#cfc2b8] sm:text-[15px]">
                  Uzun bir giriş yapmayacağım. Aklımdan çıkmıyor, sormak istedim.
                </p>

                <div className="mb-5 w-full border-y border-white/[0.08] py-2.5">
                  <MeetCounter variant="line" />
                </div>

                <div className="flex w-full flex-col items-center">
                  <button
                    type="button"
                    onClick={handleYesClick}
                    className="btn-yes max-w-full rounded-2xl px-8 py-3 font-semibold transition-transform duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e8b4a6] active:scale-[0.98]"
                    style={{
                      fontSize: `${yesFontSize}px`,
                      transform: `scale(${yesScale})`,
                    }}
                  >
                    Evet
                  </button>

                  <div
                    ref={actionAreaRef}
                    className="relative mt-3 h-[108px] w-full overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.02]"
                  >
                    <button
                      ref={noButtonRef}
                      type="button"
                      onClick={handleNoClick}
                      onPointerEnter={(event) => {
                        if (
                          event.pointerType === "mouse" &&
                          noCount >= 1 &&
                          !isFinalStage
                        ) {
                          moveNoButton();
                        }
                      }}
                      className="btn-no absolute max-w-full whitespace-nowrap rounded-2xl px-5 py-2.5 text-sm font-medium transition-[left,top,background-color] duration-200 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4847c]"
                      style={{
                        left: `${noPosition.x}px`,
                        top: `${noPosition.y}px`,
                        maxWidth: "calc(100% - 12px)",
                      }}
                      aria-label={`Hayır: ${noLabel}`}
                    >
                      {noLabel}
                    </button>
                  </div>
                </div>

                <div className="mt-3 min-h-[3.2rem] w-full px-1" aria-live="polite">
                  {noNote && <p className="text-sm leading-snug text-[#d3c6bc]">{noNote}</p>}
                  {isFinalStage && (
                    <p className="mt-1 text-xs text-[#a99c92]">{NO_FINAL_SUBNOTE}</p>
                  )}
                </div>
              </div>
            )}
          </section>

          <footer className="mt-4 text-center text-[11px] text-[#d6cbc2] drop-shadow">
            Beril için hazırlandı.
          </footer>
        </main>
      )}

      <canvas
        ref={sparkCanvasRef}
        className="pointer-events-none fixed inset-0 z-20"
        aria-hidden="true"
      />
    </div>
  );
}
