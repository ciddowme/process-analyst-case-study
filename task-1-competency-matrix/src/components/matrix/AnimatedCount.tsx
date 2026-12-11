import { useEffect, useRef, useState } from "react";

interface AnimatedCountProps {
  value: number;
  className?: string;
  durationMs?: number;
}

/**
 * Smoothly animates integer KPI numbers over 180ms ease-out.
 * Immediately snaps when prefers-reduced-motion is enabled.
 */
export function AnimatedCount({
  value,
  className,
  durationMs = 180,
}: AnimatedCountProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion || currentRef.current === value) {
      currentRef.current = value;
      setDisplayValue(value);
      return;
    }

    const startValue = currentRef.current;
    const delta = value - startValue;
    const startTime = performance.now();
    let frameId = 0;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - (1 - t) * (1 - t);
      const next = Math.round(startValue + delta * eased);
      currentRef.current = next;
      setDisplayValue(next);
      if (t < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        currentRef.current = value;
        setDisplayValue(value);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [value, durationMs]);

  return <span className={className}>{displayValue}</span>;
}
