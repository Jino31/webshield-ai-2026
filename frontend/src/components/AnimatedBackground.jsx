import { useEffect, useRef } from 'react';

// Network background: slowly drifting nodes joined by thin lines, 
// Theme-aware, pauses when the tab is hidden, and stays still with "Reduce motion".
export default function AnimatedBackground() {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; const ctx = cv.getContext('2d');
    let w = 0; let h = 0; let raf = 0; let nodes = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const reduced = () => document.documentElement.dataset.motion === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const light = () => document.documentElement.dataset.theme === 'light' || (document.documentElement.dataset.theme !== 'dark' && window.matchMedia('(prefers-color-scheme: light)').matches);

    const resize = () => {
      w = window.innerWidth; h = window.innerHeight;
      cv.width = w * dpr; cv.height = h * dpr; cv.style.width = `${w}px`; cv.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(70, Math.floor((w * h) / 18000));
      nodes = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25, r: 1 + Math.random() * 1.6 }));
      draw(false);
    };

    function draw(step = true) {
      const L = light();
      const dot = L ? '5,150,105' : '52,211,153'; const line = L ? '15,118,110' : '45,212,191';
      ctx.clearRect(0, 0, w, h);
      for (const p of nodes) {
        if (step) { p.x += p.vx; p.y += p.vy; if (p.x < 0 || p.x > w) p.vx *= -1; if (p.y < 0 || p.y > h) p.vy *= -1; }
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fillStyle = `rgba(${dot},${L ? 0.5 : 0.55})`; ctx.fill();
      }
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i]; const b = nodes[j]; const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 140) { ctx.strokeStyle = `rgba(${line},${(1 - d / 140) * (L ? 0.22 : 0.2)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      }
    }
    const loop = () => { if (!document.hidden && !reduced()) draw(); raf = requestAnimationFrame(loop); };
    resize(); loop();
    window.addEventListener('resize', resize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, []);
  return (
    <div className="ws-bg no-print" aria-hidden="true">
      <div className="ws-aurora" />
      <canvas ref={ref} />
    </div>
  );
}
