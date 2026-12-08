import React, { useEffect, useState } from 'react';
import { useTheme } from '@/context/ThemeContext';

export const AnimatedCounter: React.FC<{
  value: number;
  suffix?: string;
  decimals?: number;
}> = ({ value, suffix = '', decimals = 0 }) => {
  const { reducedMotion } = useTheme();
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (reducedMotion) {
      setDisplay(value);
      return;
    }
    let frame = 0;
    const totalFrames = 24;
    const startVal = 0;
    const step = () => {
      frame += 1;
      const progress = Math.min(1, frame / totalFrames);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(startVal + (value - startVal) * eased);
      if (frame < totalFrames) {
        requestAnimationFrame(step);
      }
    };
    const id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [value, reducedMotion]);

  return (
    <span className="tabular-nums">
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
};
