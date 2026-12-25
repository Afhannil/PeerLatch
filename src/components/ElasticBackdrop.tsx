"use client";

import { useEffect, useRef } from "react";

interface GridNode {
  ox: number;
  oy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  col: number;
  row: number;
}

export function ElasticBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    const spacing = 42;
    let cols = 0;
    let rows = 0;
    let nodes: GridNode[] = [];

    const buildGrid = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.ceil(width / spacing) + 2;
      rows = Math.ceil(height / spacing) + 2;
      nodes = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const ox = c * spacing - spacing * 0.5;
          const oy = r * spacing - spacing * 0.5;
          nodes.push({ ox, oy, x: ox, y: oy, vx: 0, vy: 0, col: c, row: r });
        }
      }
    };

    buildGrid();

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "rgba(255, 77, 0, 0.13)";
      for (const n of nodes) {
        ctx.beginPath();
        ctx.arc(n.ox, n.oy, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    if (reduced || isTouch) {
      drawStatic();
      const onResize = () => {
        buildGrid();
        drawStatic();
      };
      window.addEventListener("resize", onResize, { passive: true });
      return () => window.removeEventListener("resize", onResize);
    }

    let pointerX = -9999;
    let pointerY = -9999;
    let smoothX = -9999;
    let smoothY = -9999;
    let active = false;
    let glow = 0;
    let rafId = 0;

    const onMove = (e: MouseEvent) => {
      pointerX = e.clientX;
      pointerY = e.clientY;
      if (!active) {
        smoothX = pointerX;
        smoothY = pointerY;
        active = true;
      }
    };

    const onLeave = () => {
      active = false;
    };

    const INFLUENCE_RADIUS = 215;
    const PULL_STRENGTH = 0.24;
    const SPRING = 0.085;
    const FRICTION = 0.78;

    const tick = () => {
      ctx.clearRect(0, 0, width, height);

      if (active) {
        smoothX += (pointerX - smoothX) * 0.18;
        smoothY += (pointerY - smoothY) * 0.18;
        glow += (1 - glow) * 0.12;
      } else {
        glow *= 0.9;
      }

      // Soft warm atmospheric glow behind the warped mesh
      if (glow > 0.01 && smoothX > -500) {
        const bgGrad = ctx.createRadialGradient(
          smoothX,
          smoothY,
          0,
          smoothX,
          smoothY,
          INFLUENCE_RADIUS * 1.15
        );
        bgGrad.addColorStop(0, `rgba(255, 77, 0, ${0.11 * glow})`);
        bgGrad.addColorStop(0.5, `rgba(255, 138, 76, ${0.045 * glow})`);
        bgGrad.addColorStop(1, "rgba(255, 77, 0, 0)");
        ctx.fillStyle = bgGrad;
        ctx.beginPath();
        ctx.arc(smoothX, smoothY, INFLUENCE_RADIUS * 1.15, 0, Math.PI * 2);
        ctx.fill();
      }

      // Update spring physics for every lattice node
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        let targetX = n.ox;
        let targetY = n.oy;

        if (active) {
          const dx = smoothX - n.ox;
          const dy = smoothY - n.oy;
          const dist = Math.hypot(dx, dy);
          if (dist < INFLUENCE_RADIUS && dist > 1) {
            const falloff = Math.cos((dist / INFLUENCE_RADIUS) * (Math.PI / 2));
            const pull = falloff * falloff * PULL_STRENGTH;
            targetX = n.ox + dx * pull;
            targetY = n.oy + dy * pull;
          }
        }

        n.vx = (n.vx + (targetX - n.x) * SPRING) * FRICTION;
        n.vy = (n.vy + (targetY - n.y) * SPRING) * FRICTION;
        n.x += n.vx;
        n.y += n.vy;
      }

      // Render subtle stretched mesh lines ONLY where fabric is actively pulled
      ctx.lineWidth = 1;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          const n = nodes[idx];
          const disp = Math.hypot(n.x - n.ox, n.y - n.oy);

          if (disp > 0.65) {
            const alpha = Math.min(0.32, (disp / 22) * 0.34);
            ctx.strokeStyle = `rgba(255, 77, 0, ${alpha})`;

            if (c + 1 < cols) {
              const right = nodes[idx + 1];
              ctx.beginPath();
              ctx.moveTo(n.x, n.y);
              ctx.lineTo(right.x, right.y);
              ctx.stroke();
            }
            if (r + 1 < rows) {
              const down = nodes[idx + cols];
              ctx.beginPath();
              ctx.moveTo(n.x, n.y);
              ctx.lineTo(down.x, down.y);
              ctx.stroke();
            }
          }

          const dotAlpha = 0.13 + Math.min(0.52, (disp / 18) * 0.52);
          const dotRadius = 1.25 + Math.min(1.6, (disp / 18) * 1.6);
          ctx.fillStyle = `rgba(255, 77, 0, ${dotAlpha})`;
          ctx.beginPath();
          ctx.arc(n.x, n.y, dotRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener("resize", buildGrid, { passive: true });
    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("resize", buildGrid);
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
