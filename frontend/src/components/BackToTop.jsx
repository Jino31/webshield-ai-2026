import { useEffect, useState } from 'react';

export default function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const f = () => setShow(window.scrollY > 500);
    f(); window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);
  if (!show) return null;
  return <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Back to top" title="Back to top"
    className="no-print fixed bottom-24 right-6 z-40 grid h-10 w-10 place-items-center rounded-full border border-emerald-500/40 bg-panel text-emerald-400 shadow-lg transition hover:-translate-y-0.5 hover:bg-emerald-500 hover:text-on-accent">↑</button>;
}
