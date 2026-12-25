"use client";

import { useEffect, useState } from "react";

export function AnimatedCorridor({
  corridors,
  intervalMs = 2600,
}: {
  corridors: string[];
  intervalMs?: number;
}) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setIdx((prev) => (prev + 1) % corridors.length);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [corridors.length, intervalMs]);

  return (
    <span
      key={idx}
      className="inline-block anim-corridor anim-orange-shimmer bg-gradient-to-r from-[#FF4D00] via-[#FF7A1A] to-[#E04300] bg-clip-text text-transparent underline decoration-[#FF4D00]/35 decoration-4 underline-offset-8"
    >
      {corridors[idx]}
    </span>
  );
}
