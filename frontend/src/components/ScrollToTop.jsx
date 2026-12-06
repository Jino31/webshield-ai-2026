import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

// Every page opens at the top, including when a link to the current page is clicked.
export default function ScrollToTop() {
  const { pathname, key } = useLocation();
  useLayoutEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, key]);
  return null;
}
