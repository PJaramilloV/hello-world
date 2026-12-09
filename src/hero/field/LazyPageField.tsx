import React, { lazy, useEffect } from 'react';
import type { Mode } from '../types';

export interface PageFieldProps {
  mode: Mode;
  onFallback: () => void;
}

// If the three.js chunk fails to load (stale deploy, flaky network), report a fallback
// instead of letting the rejected import take down the whole page.
function ChunkFailed({ onFallback }: PageFieldProps) {
  useEffect(() => { onFallback(); }, [onFallback]);
  return null;
}

const LazyPageField = lazy<React.ComponentType<PageFieldProps>>(() =>
  import('./PageField').catch(() => ({ default: ChunkFailed })),
);

export default LazyPageField;
