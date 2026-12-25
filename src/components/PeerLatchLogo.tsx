import React from "react";

interface PeerLatchLogoProps {
  size?: "sm" | "md" | "lg";
  theme?: "light" | "dark";
}

export function PeerLatchLogo({
  size = "md",
  theme = "light",
}: PeerLatchLogoProps) {
  const box = size === "sm" ? "w-7 h-7" : size === "lg" ? "w-10 h-10" : "w-8 h-8";
  const text =
    size === "sm" ? "text-[18px]" : size === "lg" ? "text-[24px]" : "text-[20px]";
  const mainInk = theme === "dark" ? "text-white" : "text-[#0F172A]";
  const markBase = theme === "dark" ? "#FFFFFF" : "#0F172A";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {/* Minimal Geometric Bilateral Latch Mark (No generic padlock clip art) */}
      <svg
        className={`${box} shrink-0`}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Upper Left Interlocking Counterparty Clasp */}
        <path
          d="M5 10C5 7.23858 7.23858 5 10 5H27C28.6569 5 30 6.34315 30 8V14.5H14.5V27H8C6.34315 27 5 25.6569 5 24V10Z"
          fill={markBase}
        />
        {/* Lower Right Interlocking Settlement Clasp in Signature Orange */}
        <path
          d="M35 30C35 32.7614 32.7614 35 30 35H13C11.3431 35 10 33.6569 10 32V25.5H25.5V13H32C33.6569 13 35 14.3431 35 16V30Z"
          fill="#FF4D00"
        />
      </svg>

      <span
        className={`font-display ${text} font-bold tracking-[-0.03em] ${mainInk} leading-none`}
      >
        Peer<span className="text-[#FF4D00]">Latch</span>
      </span>
    </span>
  );
}
