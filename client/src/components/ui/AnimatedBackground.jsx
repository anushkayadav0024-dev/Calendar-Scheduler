import { useEffect, useRef } from "react";

/**
 * Ambient fixed background layer with soft Seashell palette blobs.
 * - Pure CSS keyframes slowly drift the blobs (30-60s).
 * - Single passive scroll listener throttled with requestAnimationFrame shifts
 *   outer wrapper layers via translate3d for subtle parallax depth.
 * - Completely static when prefers-reduced-motion: reduce is enabled.
 */
export default function AnimatedBackground() {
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
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={{
        background:
          "linear-gradient(135deg, #fbf9f6 0%, #f2f6fa 48%, #fef6ec 100%)",
      }}
    >
      {/* Teal top-left blob */}
      <div
        ref={b1}
        className="absolute -top-28 -left-24"
        style={{ willChange: "transform" }}
      >
        <div className="blob-anim-1 h-[420px] w-[420px] rounded-full bg-[#09A1A1]/14 blur-3xl" />
      </div>

      {/* Peach top-right blob */}
      <div
        ref={b2}
        className="absolute -top-20 right-[-80px]"
        style={{ willChange: "transform" }}
      >
        <div className="blob-anim-2 h-[460px] w-[460px] rounded-full bg-[#F6C992]/26 blur-3xl" />
      </div>

      {/* Coral bottom-left blob */}
      <div
        ref={b3}
        className="absolute bottom-[-120px] left-[8%]"
        style={{ willChange: "transform" }}
      >
        <div className="blob-anim-3 h-[380px] w-[380px] rounded-full bg-[#F76C82]/14 blur-3xl" />
      </div>

      {/* Steel blue bottom-right blob */}
      <div
        ref={b4}
        className="absolute right-[4%] bottom-[-140px]"
        style={{ willChange: "transform" }}
      >
        <div className="blob-anim-4 h-[440px] w-[440px] rounded-full bg-[#5484A4]/16 blur-3xl" />
      </div>
    </div>
  );
}
