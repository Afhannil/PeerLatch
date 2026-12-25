import React from "react";

interface PeerLatchLogoProps {
  size?: "sm" | "md" | "lg";
  theme?: "light" | "dark";
}

export function PeerLatchLogo({
  size = "md",
  theme = "light",
}: PeerLatchLogoProps) {
  const box = size === "sm" ? "w-7 h-7" : size === "lg" ? "w-11 h-11" : "w-9 h-9";
  const text =
    size === "sm" ? "text-[18px]" : size === "lg" ? "text-[25px]" : "text-[21px]";
  const mainInk = theme === "dark" ? "text-white" : "text-[#16100C]";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        className={`${box} shrink-0`}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="16" fill="#FF4D00" />
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="13"
          stroke="#FF8547"
          strokeWidth="1.6"
        />
        {/* Pure White Interlocking Latch Shackle */}
        <path
          d="M19 28V22C19 16.477 23.477 12 29 12H35C40.523 12 45 16.477 45 22V24"
          stroke="#FFFFFF"
          strokeWidth="4.8"
          strokeLinecap="round"
        />
        {/* Pure White Vault Body */}
        <rect x="14" y="27" width="36" height="24" rx="8" fill="#FFFFFF" />
        {/* Signature Orange Verification Release Check */}
        <path
          d="M24.5 39L29.8 44.2L40 33.8"
          stroke="#FF4D00"
          strokeWidth="4.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <span
        className={`font-display ${text} font-bold tracking-tight ${mainInk} leading-none`}
      >
        Peer<span className="text-[#FF4D00]">Latch</span>
      </span>
    </span>
  );
}
