import { useEffect, useState } from 'react';

// Phones in portrait and other narrow windows get a compact game screen
const NARROW_QUERY = '(max-width: 600px)';
// Phones in landscape: wide but short
const SHORT_QUERY = '(max-height: 500px) and (min-width: 601px)';

// Whether a CSS media query matches, kept up to date as the window changes
export function useMediaQuery(mediaQuery) {
  const [matches, setMatches] = useState(() => window.matchMedia(mediaQuery).matches);

  useEffect(() => {
    const query = window.matchMedia(mediaQuery);
    const update = () => setMatches(query.matches);
    query.addEventListener('change', update);
    update();
    return () => query.removeEventListener('change', update);
  }, [mediaQuery]);

  return matches;
}

export const useNarrowScreen = () => useMediaQuery(NARROW_QUERY);
export const useShortScreen = () => useMediaQuery(SHORT_QUERY);
