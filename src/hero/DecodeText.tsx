import React, { useEffect, useState } from 'react';
import { scrambleFrame } from './decode';
import { loadHeroFont } from './fonts';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

interface Props {
  text: string;
  as?: 'h1' | 'p';
  delayMs?: number;
  durationMs?: number;
  className?: string;
}

/** Word spans (start index + length) separated by single spaces. */
function words(text: string): { start: number; length: number }[] {
  const out: { start: number; length: number }[] = [];
  let i = 0;
  for (const word of text.split(' ')) {
    out.push({ start: i, length: word.length });
    i += word.length + 1;
  }
  return out;
}

export default function DecodeText({ text, as = 'p', delayMs = 700, durationMs = 1200, className }: Props) {
  const reduced = usePrefersReducedMotion();
  const [frame, setFrame] = useState<string>(() => (reduced ? text : scrambleFrame(text, 0, Math.random)));

  useEffect(() => {
    if (reduced) {
      setFrame(text);
      return;
    }
    let cancelled = false;
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const startAt = performance.now() + delayMs;

    const tick = () => {
      if (cancelled) return;
      const progress = (performance.now() - startAt) / durationMs;
      setFrame(scrambleFrame(text, progress, Math.random));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };

    loadHeroFont().then(() => {
      if (cancelled) return;
      timer = setTimeout(() => { raf = requestAnimationFrame(tick); }, Math.max(0, startAt - performance.now()));
    });

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [text, reduced, delayMs, durationMs]);

  const Tag = as;
  return (
    <Tag className={['decode-text', className].filter(Boolean).join(' ')}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words(text).map(({ start, length }, w) => (
          <React.Fragment key={start}>
            {w > 0 && <span className="decode-space">{' '}</span>}
            <span className="decode-word">
              {Array.from({ length }, (_, k) => (
                <span key={k} className="decode-char" data-ghost={text[start + k]}>
                  <span className="decode-glyph">{frame[start + k]}</span>
                </span>
              ))}
            </span>
          </React.Fragment>
        ))}
      </span>
    </Tag>
  );
}
