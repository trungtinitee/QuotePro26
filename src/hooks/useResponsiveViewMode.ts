import { useState, useEffect } from 'react';

export type ResponsiveViewMode = 'table' | 'cards';

const DESKTOP_QUERY = '(min-width: 768px)';

/**
 * Automatically switches between 'table' (>= 768px) and 'cards' (< 768px)
 * whenever the viewport crosses the 768px breakpoint (window resize or device rotation),
 * while allowing manual user toggling within the current breakpoint.
 */
export function useResponsiveViewMode(): [
  ResponsiveViewMode,
  React.Dispatch<React.SetStateAction<ResponsiveViewMode>>,
] {
  const [viewMode, setViewMode] = useState<ResponsiveViewMode>(() => {
    if (typeof window !== 'undefined') {
      return window.matchMedia(DESKTOP_QUERY).matches ? 'table' : 'cards';
    }
    return 'table';
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;

    const mql = window.matchMedia(DESKTOP_QUERY);
    const handleChange = (e: MediaQueryListEvent) => {
      setViewMode(e.matches ? 'table' : 'cards');
    };

    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handleChange);
      return () => mql.removeEventListener('change', handleChange);
    }

    // Legacy Safari fallback
    mql.addListener(handleChange);
    return () => mql.removeListener(handleChange);
  }, []);

  return [viewMode, setViewMode];
}
