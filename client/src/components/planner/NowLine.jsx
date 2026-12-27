import { useEffect, useState } from "react";
import {
  GRID_END_MIN,
  GRID_START_MIN,
  HOUR_HEIGHT_PX,
  getCurrentMinutes,
} from "../../utils/time";

// Coral horizontal "now" indicator drawn only inside today's column, updated every minute
export default function NowLine({ timezone }) {
  const [minutes, setMinutes] = useState(() => getCurrentMinutes(timezone));

  useEffect(() => {
    setMinutes(getCurrentMinutes(timezone));
    const interval = setInterval(() => {
      setMinutes(getCurrentMinutes(timezone));
    }, 60 * 1000);
    return () => clearInterval(interval);
  }, [timezone]);

  if (minutes < GRID_START_MIN || minutes > GRID_END_MIN) {
    return null;
  }

  const topPx = ((minutes - GRID_START_MIN) / 60) * HOUR_HEIGHT_PX;

  return (
    <div
      style={{ top: `${topPx}px` }}
      className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
      aria-hidden="true"
    >
      <span className="-ml-1.5 h-3 w-3 shrink-0 rounded-full bg-coral-500 ring-2 ring-white dark:bg-[#F76C82] dark:ring-[#1A333A]" />
      <span className="h-[2px] w-full bg-coral-500 dark:bg-[#F76C82]" />
    </div>
  );
}
