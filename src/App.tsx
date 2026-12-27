import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import "./App.css";

const NO_PHRASES = [
  "Hayır",
  "Emin misin, Beril?",
  "Gerçekten mi? Kalbim buna inanmadı.",
  "Bir daha düşün... beni birazcık seviyorsundur.",
  "Bak kalbim tam burada, duyuyor musun?",
  "Ya şaka yapıyorsan?",
  "Lütfen Beril, minik bir 'evet' çıksa?",
  "Bu cevabı kabul etmekte zorlanıyorum.",
  "Şu 'Evet' butonu çok masum duruyor bence.",
  "Bence kalbin 'evet' diyor.",
  "Bir şans daha? :)",
  "İnat ediyorsun ama ben umutluyum.",
  "Kalbim ısrarcı, biliyorsun.",
  "Hâlâ mı hayır? Ben yine soracağım.",
  "Son kararın mı? (Evet demek çok yakışır.)",
];

const NAME_ITEMS = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: (i * 13) % 100,
  size: 18 + (i % 5) * 8,
  duration: 18 + (i % 6) * 4,
  delay: -(i % 10) * 1.7,
}));

const HEART_ITEMS = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  left: (i * 9 + 5) % 100,
  size: 14 + (i % 4) * 8,
  duration: 10 + (i % 5) * 3,
  delay: -(i % 7) * 1.6,
}));

type Theme = "pembe" | "gece" | "altin";

const THEMES: { id: Theme; label: string; swatch: string }[] = [
  { id: "pembe", label: "Pembe Rüya", swatch: "linear-gradient(135deg, #fbcfe8, #ddd6fe)" },
  { id: "gece", label: "Yıldızlı Gece", swatch: "linear-gradient(135deg, #1e1b4b, #be185d)" },
  { id: "altin", label: "Altın Şafak", swatch: "linear-gradient(135deg, #fde68a, #fb923c)" },
];

const AURORA_ITEMS = [
  { id: 0, blob: "--blob-1", left: "-12%", top: "-8%", size: 420, duration: 24, delay: -4 },
  { id: 1, blob: "--blob-2", left: "62%", top: "4%", size: 380, duration: 28, delay: -11 },
  { id: 2, blob: "--blob-3", left: "18%", top: "62%", size: 440, duration: 26, delay: -17 },
  { id: 3, blob: "--blob-4", left: "72%", top: "68%", size: 340, duration: 30, delay: -8 },
];

const BOKEH_ITEMS = Array.from({ length: 12 }, (_, i) => ({
  id: i,
  left: (i * 17 + 7) % 96,
  top: (i * 23 + 9) % 92,
  size: 24 + (i % 4) * 22,
  duration: 12 + (i % 5) * 4,
  delay: -(i % 6) * 2.3,
}));

const SPARKLE_ITEMS = Array.from({ length: 16 }, (_, i) => ({
  id: i,
  left: (i * 11 + 3) % 98,
  top: (i * 19 + 6) % 94,
  size: 10 + (i % 4) * 6,
  duration: 5 + (i % 5) * 1.6,
  delay: -(i % 8) * 1.1,
  symbol: i % 3 === 0 ? "✧" : "✦",
}));

type ConfettiPiece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  shape: "rect" | "heart";
  life: number;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export default function App() {
  const [noCount, setNoCount] = useState(0);
  const [yesPressed, setYesPressed] = useState(false);
  const [isMusicOn, setIsMusicOn] = useState(false);
  const [musicReady, setMusicReady] = useState(true);
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const saved = localStorage.getItem("beril-tema");
      if (saved === "pembe" || saved === "gece" || saved === "altin") return saved;
    } catch {
      // Depolama erişilemezse varsayılan tema kullanılır.
    }
    return "pembe";
  });
  const [noPosition, setNoPosition] = useState({ x: 12, y: 24 });
  const [noIsDodging, setNoIsDodging] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const musicIntentRef = useRef(false);
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const confettiFrameRef = useRef<number | null>(null);
  const confettiPiecesRef = useRef<ConfettiPiece[]>([]);
  const actionAreaRef = useRef<HTMLDivElement | null>(null);
  const noButtonRef = useRef<HTMLButtonElement | null>(null);

  const yesScale = useMemo(() => Math.min(1 + noCount * 0.06, 1.45), [noCount]);
  const yesFontSize = useMemo(() => Math.min(17 + noCount * 2, 32), [noCount]);
  const noLabel = NO_PHRASES[Math.min(noCount, NO_PHRASES.length - 1)];

  const setupAudio = useCallback(() => {
    if (audioRef.current) return audioRef.current;
    const audio = new Audio();
    audio.loop = true;
    audio.volume = 0.45;
    audio.preload = "metadata";
    const base = import.meta.env.BASE_URL || "/";
    audio.src = `${base.endsWith("/") ? base : `${base}/`}music.mp3`;
    audio.addEventListener("error", () => {
      // Müzik dosyası yoksa uygulama sessizce devam etsin.
      setMusicReady(false);
      setIsMusicOn(false);
    });
    audioRef.current = audio;
    return audio;
  }, []);

  const playMusic = useCallback(async () => {
    const audio = setupAudio();
    if (!audio) return;
    try {
      await audio.play();
      setIsMusicOn(true);
      setMusicReady(true);
      musicIntentRef.current = true;
    } catch {
      // Otomatik oynatma engeli veya başka bir sorun olursa sessizce geç.
      setIsMusicOn(false);
    }
  }, [setupAudio]);

  const pauseMusic = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    setIsMusicOn(false);
  }, []);

  const toggleMusic = useCallback(async () => {
    const audio = setupAudio();
    if (!audio) return;
    if (audio.paused) {
      musicIntentRef.current = true;
      await playMusic();
    } else {
      musicIntentRef.current = false;
      pauseMusic();
    }
  }, [pauseMusic, playMusic, setupAudio]);

  const handleFirstInteraction = useCallback(() => {
    // İlk kullanıcı etkileşiminde müziği başlatmayı dene (varsa).
    if (!musicIntentRef.current) {
      musicIntentRef.current = true;
      void playMusic();
    }
  }, [playMusic]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("beril-tema", theme);
    } catch {
      // Depolama erişilemezse tema yalnızca bu oturumda geçerli olur.
    }
  }, [theme]);

  const moveNoButton = useCallback(() => {
    const area = actionAreaRef.current;
    const btn = noButtonRef.current;
    if (!area || !btn) return;

    const areaRect = area.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    const padding = 8;

    const maxX = Math.max(padding, areaRect.width - btnRect.width - padding);
    const maxY = Math.max(padding, areaRect.height - btnRect.height - padding);
    const minX = padding;
    const minY = padding;

    // Rastgele konum seç (buton alanı içinde kalacak şekilde).
    const nextX = minX + Math.random() * Math.max(0, maxX - minX);
    const nextY = minY + Math.random() * Math.max(0, maxY - minY);

    setNoPosition({
      x: clamp(nextX, minX, maxX),
      y: clamp(nextY, minY, maxY),
    });
  }, []);

  useEffect(() => {
    if (!noIsDodging) return;
    // Kaçma moduna geçince ölçüm sonrası güvenli konuma taşı.
    const id = window.requestAnimationFrame(() => moveNoButton());
    return () => window.cancelAnimationFrame(id);
  }, [noIsDodging, noCount, noLabel, moveNoButton]);

  useEffect(() => {
    if (!noIsDodging) return;
    const onResize = () => moveNoButton();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [moveNoButton, noIsDodging]);

  useEffect(() => {
    return () => {
      if (confettiFrameRef.current) {
        cancelAnimationFrame(confettiFrameRef.current);
      }
      const audio = audioRef.current;
      if (audio) {
        try {
          audio.pause();
          audio.src = "";
          audio.load();
        } catch {
          // Temizleme sırasında oluşabilecek tarayıcı hatalarını yoksay.
        }
        audioRef.current = null;
      }
    };
  }, []);

  const launchConfetti = useCallback(() => {
    const canvas = confettiCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ["#fb7185", "#f472b6", "#fda4af", "#f9a8d4", "#c084fc", "#fbbf24", "#ffffff"];
    const pieces: ConfettiPiece[] = [];
    const total = 140;

    for (let i = 0; i < total; i++) {
      pieces.push({
        x: width * 0.5 + (Math.random() - 0.5) * 120,
        y: height * 0.35 + (Math.random() - 0.5) * 40,
        vx: (Math.random() - 0.5) * 6,
        vy: -Math.random() * 7 - 3,
        size: 6 + Math.random() * 8,
        color: colors[i % colors.length],
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.2,
        shape: Math.random() > 0.35 ? "rect" : "heart",
        life: 1,
      });
    }
    confettiPiecesRef.current = pieces;

    const start = performance.now();
    const duration = 3200;

    const drawHeart = (x: number, y: number, size: number, color: string, rotation: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotation);
      ctx.scale(size / 16, size / 16);
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.bezierCurveTo(0, -2, -10, -2, -10, 4);
      ctx.bezierCurveTo(-10, 9, -4, 12, 0, 16);
      ctx.bezierCurveTo(4, 12, 10, 9, 10, 4);
      ctx.bezierCurveTo(10, -2, 0, -2, 0, 4);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();
    };

    const tick = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, width, height);

      let alive = 0;
      for (const p of confettiPiecesRef.current) {
        p.vy += 0.12;
        p.vx *= 0.995;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.rotationSpeed;
        p.life = 1 - elapsed / duration;

        if (p.y < height + 40 && p.life > 0) {
          alive++;
          ctx.globalAlpha = Math.max(0, p.life);
          if (p.shape === "rect") {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rotation);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
            ctx.restore();
          } else {
            drawHeart(p.x, p.y, p.size, p.color, p.rotation);
          }
        }
      }
      ctx.globalAlpha = 1;

      if (elapsed < duration && alive > 0) {
        confettiFrameRef.current = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
        confettiPiecesRef.current = [];
        confettiFrameRef.current = null;
      }
    };

    if (confettiFrameRef.current) {
      cancelAnimationFrame(confettiFrameRef.current);
    }
    confettiFrameRef.current = requestAnimationFrame(tick);
  }, []);

  const handleNoClick = () => {
    handleFirstInteraction();
    const next = noCount + 1;
    setNoCount(next);
    if (next >= 2) {
      // İlk tıklamalardan sonra kaçmaya başlasın.
      setNoIsDodging(true);
      window.requestAnimationFrame(() => moveNoButton());
    }
  };

  const handleYesClick = () => {
    handleFirstInteraction();
    setYesPressed(true);
    launchConfetti();
  };

  const handleReset = () => {
    setNoCount(0);
    setYesPressed(false);
    setNoIsDodging(false);
    setNoPosition({ x: 12, y: 24 });
  };

  return (
    <div
      className={`relative min-h-screen overflow-x-hidden overflow-y-auto px-3 py-4 sm:px-6 sm:py-8${yesPressed ? " celebrating" : ""}`}
    >
      {/* Arka plan: aurora ışıkları, "Beril" deseni, bokeh, kalpler ve parıltılar */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {AURORA_ITEMS.map((item) => (
          <div
            key={`a-${item.id}`}
            className="aurora-blob"
            style={
              {
                left: item.left,
                top: item.top,
                width: `${item.size}px`,
                height: `${item.size}px`,
                "--blob-color": `var(${item.blob})`,
                "--aurora-duration": `${item.duration}s`,
                "--aurora-delay": `${item.delay}s`,
              } as CSSProperties
            }
          />
        ))}

        <div className="star-field" />

        {BOKEH_ITEMS.map((item) => (
          <span
            key={`b-${item.id}`}
            className="bokeh-orb decor-hide-mobile"
            style={
              {
                left: `${item.left}%`,
                top: `${item.top}%`,
                width: `${item.size}px`,
                height: `${item.size}px`,
                "--bokeh-duration": `${item.duration}s`,
                "--bokeh-delay": `${item.delay}s`,
              } as CSSProperties
            }
          />
        ))}

        {NAME_ITEMS.map((item) => (
          <span
            key={item.id}
            className={`name-float${item.id % 3 === 0 ? " name-outline" : ""}`}
            style={{
              left: `${item.left}%`,
              fontSize: `${item.size}px`,
              animationDuration: `${item.duration}s`,
              animationDelay: `${item.delay}s`,
            }}
          >
            Beril
          </span>
        ))}

        <div className="soft-vignette absolute inset-0" />

        {SPARKLE_ITEMS.map((item) => (
          <span
            key={`s-${item.id}`}
            className={`sparkle-float${item.id % 4 === 0 ? " decor-hide-mobile" : ""}`}
            style={{
              left: `${item.left}%`,
              top: `${item.top}%`,
              fontSize: `${item.size}px`,
              animationDuration: `${item.duration}s`,
              animationDelay: `${item.delay}s`,
            }}
          >
            {item.symbol}
          </span>
        ))}

        {HEART_ITEMS.map((item) => (
          <span
            key={`h-${item.id}`}
            className="heart-float"
            style={{
              left: `${item.left}%`,
              fontSize: `${item.size}px`,
              animationDuration: `${item.duration}s`,
              animationDelay: `${item.delay}s`,
            }}
          >
            ♥
          </span>
        ))}
      </div>

      {/* Tema seçici */}
      <div
        className="theme-btn fixed left-3 top-3 z-30 inline-flex items-center gap-1.5 rounded-full px-2.5 py-2 shadow-md sm:left-4 sm:top-4 sm:gap-2 sm:px-3"
        role="group"
        aria-label="Arka plan teması seç"
      >
        <span className="hidden text-[11px] font-semibold tracking-wide sm:inline">
          Tema
        </span>
        {THEMES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTheme(item.id)}
            aria-label={`${item.label} temasına geç`}
            aria-pressed={theme === item.id}
            title={item.label}
            className={`h-5 w-5 rounded-full border-2 transition-transform duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-current sm:h-6 sm:w-6 ${
              theme === item.id ? "scale-110 border-current shadow-sm" : "border-transparent opacity-75 hover:opacity-100"
            }`}
            style={{ background: item.swatch }}
          />
        ))}
      </div>

      {/* Müzik kontrolü */}
      <div className="fixed right-3 top-3 z-30 sm:right-4 sm:top-4">
        <button
          type="button"
          onClick={toggleMusic}
          className="music-btn inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold shadow-md transition hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-current sm:px-4 sm:text-sm"
          aria-label={isMusicOn ? "Müziği kapat" : "Müziği aç"}
          title={musicReady ? (isMusicOn ? "Müziği kapat" : "Müziği aç") : "Müzik dosyası bulunamadı"}
        >
          <span aria-hidden="true" className="text-base leading-none">
            {isMusicOn ? "♫" : "♪"}
          </span>
          <span>{isMusicOn ? "Müziği Kapat" : "Müziği Aç"}</span>
        </button>
        {!musicReady && (
          <p className="music-error mt-2 max-w-[220px] rounded-lg px-2 py-1 text-right text-[11px] leading-relaxed shadow-sm">
            Müzik şu an açılamadı. İstersen biraz sonra tekrar deneyebilirsin.
          </p>
        )}
      </div>

      {/* Ana içerik */}
      <main className="relative z-10 mx-auto flex min-h-[calc(100dvh-2rem)] w-full max-w-3xl items-center justify-center pt-16 sm:min-h-[calc(100dvh-4rem)] sm:pt-12">
        <div className="glass-card pop-in relative w-full overflow-visible rounded-[1.75rem] px-4 py-6 text-center sm:rounded-[2rem] sm:px-10 sm:py-10">
          <p className="mb-3 inline-flex max-w-full items-center justify-center gap-2 rounded-full badge-pill px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] shadow-sm sm:text-xs sm:tracking-[0.2em]">
            <span aria-hidden="true">♥</span>
            <span>Beril&apos;e kalpten bir soru</span>
          </p>
          <p className="mb-2 text-xs font-medium muted-copy">
            {isMusicOn ? "Arka planda bizim şarkımız çalıyor." : "İstersen sağ üstten müziği açabilirsin."}
          </p>

          {yesPressed ? (
            <div className="mx-auto flex max-w-xl flex-col items-center">
              <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full icon-circle text-4xl shadow-inner sm:h-24 sm:w-24 sm:text-5xl">
                <span aria-hidden="true">💖</span>
              </div>
              <h1 className="mb-3 text-[2rem] font-extrabold leading-tight page-title [text-wrap:balance] sm:text-5xl">
                Biliyordum! Ben de seni çok seviyorum, Beril!
              </h1>
              <p className="mb-5 text-[15px] leading-relaxed body-copy sm:text-lg">
                Bu &quot;evet&quot;, kalbimin en sevdiği cevap oldu. Gülüşün günümü aydınlatıyor,
                varlığın dünyamı güzelleştiriyor. Seninle her şey daha anlamlı.
              </p>
              <div className="mb-6 w-full rounded-2xl letter-box px-4 py-4 text-sm shadow-sm sm:px-5 sm:text-base">
                <p className="font-medium">İyi ki varsın, iyi ki kalbimdesin. 💌</p>
                <p className="mt-1 muted-copy">Hadi bu güzel anı birlikte kutlayalım.</p>
              </div>

              <div
                className="cute-scene cute-scene--kiss mb-6"
                role="img"
                aria-label="Sarılan iki sevimli ayıcık ve kalpler"
              >
                <span className="cute-scene__main" aria-hidden="true">🧸</span>
                <span className="cute-scene__prop" aria-hidden="true">💖</span>
                <span className="cute-scene__heart cute-scene__heart--1" aria-hidden="true">♥</span>
                <span className="cute-scene__heart cute-scene__heart--2" aria-hidden="true">♥</span>
                <span className="cute-scene__heart cute-scene__heart--3" aria-hidden="true">✦</span>
              </div>

              <div className="flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
                <button
                  type="button"
                  onClick={launchConfetti}
                  className="w-full rounded-full btn-primary px-5 py-3 text-sm font-semibold shadow-md transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-current active:scale-[0.99] sm:w-auto"
                >
                  Kutlamayı Tekrarla
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full rounded-full btn-ghost px-5 py-3 text-sm font-semibold shadow-sm transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-current active:scale-[0.99] sm:w-auto"
                >
                  Başa Dön
                </button>
              </div>
            </div>
          ) : (
            <div className="mx-auto flex max-w-xl flex-col items-center">
              <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full icon-circle text-4xl shadow-inner sm:h-24 sm:w-24 sm:text-5xl">
                <span aria-hidden="true">💗</span>
              </div>

              <h1 className="mb-3 text-[2rem] font-extrabold leading-tight page-title [text-wrap:balance] sm:text-5xl">
                Beril, beni seviyor musun?
              </h1>
              <p className="mb-6 max-w-md text-[15px] leading-relaxed body-copy sm:text-base">
                Küçük bir itiraf: Seni çok önemsiyorum. Şimdi cesaretimi toplayıp soruyorum...
                Cevabın kalbimi çok mutlu edecek.
              </p>

              <div
                className="cute-scene cute-scene--roses mb-5 sm:mb-6"
                role="img"
                aria-label="Elinde güller tutan sevimli ayıcık"
              >
                <span className="cute-scene__main" aria-hidden="true">🧸</span>
                <span className="cute-scene__prop" aria-hidden="true">🌹</span>
                <span className="cute-scene__heart cute-scene__heart--1" aria-hidden="true">♥</span>
                <span className="cute-scene__heart cute-scene__heart--2" aria-hidden="true">♥</span>
                <span className="cute-scene__heart cute-scene__heart--3" aria-hidden="true">✦</span>
              </div>

              <div className="w-full px-1">
                <div className="flex w-full flex-wrap items-center justify-center gap-3 sm:gap-4">
                  <button
                    type="button"
                    onClick={handleYesClick}
                    className="soft-pulse z-10 max-w-full rounded-2xl btn-yes px-6 py-3 font-bold shadow-lg transition duration-200 hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-current active:scale-[0.99]"
                    style={{
                      fontSize: `${yesFontSize}px`,
                      transform: `scale(${yesScale})`,
                      transformOrigin: "center top",
                    }}
                    aria-label="Evet, seni seviyorum"
                  >
                    Evet!
                  </button>

                  {!noIsDodging && (
                    <button
                      ref={noButtonRef}
                      type="button"
                      onClick={handleNoClick}
                      className="max-w-full whitespace-normal break-words rounded-2xl btn-no px-5 py-3 text-base font-bold leading-snug shadow-md transition duration-200 hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-current active:scale-[0.99]"
                      aria-label={`Hayır cevabı: ${noLabel}`}
                    >
                      {noLabel}
                    </button>
                  )}
                </div>

                <div
                  ref={actionAreaRef}
                  className={`relative mt-3 w-full ${noIsDodging ? "min-h-[150px] sm:min-h-[130px]" : "min-h-[0px]"}`}
                >
                  {noIsDodging && (
                    <button
                      ref={noButtonRef}
                      type="button"
                      onClick={handleNoClick}
                      onMouseEnter={moveNoButton}
                      onTouchStart={moveNoButton}
                      onPointerDown={(e) => {
                        if (e.pointerType !== "mouse") moveNoButton();
                      }}
                      className="absolute z-20 max-w-[calc(100%-16px)] whitespace-normal break-words rounded-2xl btn-no px-4 py-3 text-sm font-bold leading-snug shadow-md transition-[left,top,filter,transform] duration-200 hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-current active:scale-[0.99] sm:px-5 sm:text-base"
                      style={{
                        left: `${noPosition.x}px`,
                        top: `${noPosition.y}px`,
                      }}
                      aria-label={`Hayır cevabı: ${noLabel}`}
                    >
                      {noLabel}
                    </button>
                  )}
                </div>
              </div>

              <p className="mt-2 min-h-[1.25rem] px-2 text-xs leading-relaxed muted-copy sm:text-sm" aria-live="polite">
                {noCount === 0
                  ? "Küçük bir ipucu: “Evet” butonu çok sevimli görünüyor."
                  : `"Hayır" butonu biraz utangaç galiba... (${noCount}. deneme)`}
              </p>
            </div>
          )}
        </div>
      </main>

      <footer className="relative z-10 mt-4 pb-2 text-center text-xs muted-copy">
        Beril için sevgiyle hazırlandı.
      </footer>

      <canvas
        ref={confettiCanvasRef}
        className="pointer-events-none fixed inset-0 z-20"
        aria-hidden="true"
      />
    </div>
  );
}



