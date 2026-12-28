import { useEffect, useRef, useState, type CSSProperties } from "react";

type EyesBackgroundProps = {
  noCount: number;
  calm?: boolean;
};

const MAX_TENSION_COUNT = 20;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export default function EyesBackground({ noCount, calm = false }: EyesBackgroundProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const motionRef = useRef<HTMLDivElement | null>(null);
  const targetRef = useRef({ x: 0, y: 0, scroll: 0 });
  const tensionRef = useRef(0);
  const [photoOk, setPhotoOk] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  const baseUrl = import.meta.env.BASE_URL || "/";
  const imageSrc = `${baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`}eyes.jpg`;
  const tension = calm ? 0 : Math.min(noCount, MAX_TENSION_COUNT) / MAX_TENSION_COUNT;

  useEffect(() => {
    tensionRef.current = tension;
  }, [tension]);

  useEffect(() => {
    if (!window.matchMedia) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    setReducedMotion(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  // Parallax, dokunma/kaydırma tepkisi ve çok hafif nefes ritmi (göz kırpma yok).
  useEffect(() => {
    const motion = motionRef.current;
    if (!motion) return;

    if (reducedMotion) {
      motion.style.transform = "none";
      return;
    }

    let frameId = 0;
    let currentX = 0;
    let currentY = 0;
    let currentScale = 1.05;

    const updatePointer = (clientX: number, clientY: number) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      targetRef.current.x = clamp((clientX / w - 0.5) * 2, -1, 1);
      targetRef.current.y = clamp((clientY / h - 0.5) * 2, -1, 1);
    };

    const onPointerMove = (event: PointerEvent) => {
      updatePointer(event.clientX, event.clientY);
    };

    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (touch) updatePointer(touch.clientX, touch.clientY);
    };

    const onScroll = () => {
      const h = window.innerHeight || 1;
      targetRef.current.scroll = clamp(window.scrollY / h, -1.5, 1.5);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });

    const tick = (now: number) => {
      const tensionValue = tensionRef.current;
      const targetY = clamp(targetRef.current.y * 0.8 - targetRef.current.scroll * 0.32, -1.2, 1.2);

      currentX += (targetRef.current.x - currentX) * 0.055;
      currentY += (targetY - currentY) * 0.055;

      const desiredScale = 1.045 + tensionValue * 0.04;
      currentScale += (desiredScale - currentScale) * 0.04;

      const breathSpeed = 0.00055 + tensionValue * 0.0002;
      const breath = Math.sin(now * breathSpeed);
      const breathPx = breath * 3;
      const breathScale = breath * 0.0035;

      const translateX = currentX * 14;
      const translateY = currentY * 9 + breathPx;
      const scale = currentScale + breathScale;

      motion.style.transform = `translate3d(${translateX.toFixed(2)}px, ${translateY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("scroll", onScroll);
    };
  }, [reducedMotion]);

  return (
    <div
      ref={rootRef}
      className={`eyes-bg${calm ? " eyes-bg--calm" : ""}`}
      style={{ "--eye-tension": tension.toFixed(3) } as CSSProperties}
      aria-hidden="true"
    >
      <div className="eyes-backdrop" style={{ backgroundImage: `url("${imageSrc}")` }} />

      {photoOk ? (
        <div className="eyes-plate-anchor">
          <div ref={motionRef} className="eyes-motion">
            <img
              src={imageSrc}
              alt=""
              className="eyes-photo"
              draggable={false}
              onError={() => setPhotoOk(false)}
            />
            <div className="eye-narrow eye-narrow--left" />
            <div className="eye-narrow eye-narrow--right" />
          </div>
        </div>
      ) : (
        <div className="eyes-fallback" />
      )}

      <div className="eyes-overlay" />
    </div>
  );
}
