import { useEffect, useState } from "react";
import {
  GRID_END_MIN,
  GRID_START_MIN,
  HOUR_HEIGHT_PX,
  getCurrentMinutes,
} from "../../utils/time";

// Horizontal red "now" indicator drawn only inside today's column, updated every minute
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
      <span className="-ml-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-red-500" />
      <span className="h-[2px] w-full bg-red-500" />
    </div>
  );
}
