import { useEffect, useRef } from "react";
import { useTheme } from "../../hooks/useTheme";

/**
 * Ambient fixed background layer with soft Seashell palette blobs (light)
 * and calm Rosewood glowing blobs (dark).
 * - Pure CSS keyframes slowly drift the blobs (30-60s).
 * - Single passive scroll listener throttled with requestAnimationFrame shifts
 *   outer wrapper layers via translate3d for subtle parallax depth.
 * - Completely static when prefers-reduced-motion: reduce is enabled.
 */
export default function AnimatedBackground() {
  const { isDark } = useTheme();
  const b1 = useRef(null);
  const b2 = useRef(null);
  const b3 = useRef(null);
  const b4 = useRef(null);

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (mq?.matches) return undefined;

    let rafId = null;

    function applyParallax() {
      rafId = null;
      const y = window.scrollY || 0;
      if (b1.current) {
        b1.current.style.transform = `translate3d(0, ${y * 0.08}px, 0)`;
      }
      if (b2.current) {
        b2.current.style.transform = `translate3d(0, ${y * -0.06}px, 0)`;
      }
      if (b3.current) {
        b3.current.style.transform = `translate3d(0, ${y * 0.11}px, 0)`;
      }
      if (b4.current) {
        b4.current.style.transform = `translate3d(0, ${y * -0.05}px, 0)`;
      }
    }

    function onScroll() {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(applyParallax);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden transition-colors duration-200"
      style={{
        background: isDark
          ? "linear-gradient(135deg, #1E1217 0%, #24151B 52%, #28171E 100%)"
          : "linear-gradient(135deg, #fbf9f6 0%, #f2f6fa 48%, #fef6ec 100%)",
      }}
    >
      {/* Top-left blob (teal light / wine dark) */}
      <div
        ref={b1}
        className="absolute -top-28 -left-24"
        style={{ willChange: "transform" }}
      >
        <div
          className={`blob-anim-1 h-[420px] w-[420px] rounded-full blur-3xl ${
            isDark ? "bg-[#713B4B]/18" : "bg-[#09A1A1]/14"
          }`}
        />
      </div>

      {/* Top-right blob (peach light / amber dark) */}
      <div
        ref={b2}
        className="absolute -top-20 right-[-80px]"
        style={{ willChange: "transform" }}
      >
        <div
          className={`blob-anim-2 h-[460px] w-[460px] rounded-full blur-3xl ${
            isDark ? "bg-[#F2B66D]/10" : "bg-[#F6C992]/26"
          }`}
        />
      </div>

      {/* Bottom-left blob (coral light / mauve dark) */}
      <div
        ref={b3}
        className="absolute bottom-[-120px] left-[8%]"
        style={{ willChange: "transform" }}
      >
        <div
          className={`blob-anim-3 h-[380px] w-[380px] rounded-full blur-3xl ${
            isDark ? "bg-[#A65F70]/16" : "bg-[#F76C82]/14"
          }`}
        />
      </div>

      {/* Bottom-right blob (steel blue light / sage teal dark) */}
      <div
        ref={b4}
        className="absolute right-[4%] bottom-[-140px]"
        style={{ willChange: "transform" }}
      >
        <div
          className={`blob-anim-4 h-[440px] w-[440px] rounded-full blur-3xl ${
            isDark ? "bg-[#6FCDB8]/10" : "bg-[#5484A4]/16"
          }`}
        />
      </div>
    </div>
  );
}
