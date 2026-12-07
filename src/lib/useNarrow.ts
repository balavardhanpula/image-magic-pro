'use client';

import { useEffect, useState } from 'react';

/** True on phones and tablets, where the layout stacks and the settings become a sheet. */
export function useNarrow(query = '(max-width: 1023px)') {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setNarrow(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [query]);
  return narrow;
}
