import React, { lazy, Suspense, useEffect, useState } from "react";
import GitHubIcon from '@mui/icons-material/GitHub';
import LinkedInIcon from '@mui/icons-material/LinkedIn';
import '../assets/styles/Main.scss';
import DecodeText from '../hero/DecodeText';
import PjvMark from '../hero/pjv/PjvMark';
import type { Mode } from '../hero/types';

// If the three.js chunk fails to load (stale deploy, flaky network), fall back to the
// static image instead of letting the rejected import take down the whole page.
function ChunkFailed({ onFallback }: { mode: Mode; onFallback: () => void }) {
  useEffect(() => { onFallback(); }, [onFallback]);
  return null;
}
const HeroBackground = lazy<React.ComponentType<{ mode: Mode; onFallback: () => void }>>(() =>
  import('../hero/field/HeroBackground').catch(() => ({ default: ChunkFailed })),
);

function Main({ mode }: { mode: Mode }) {
  const [fallback, setFallback] = useState(false);

  return (
    <div className="container">
      <div className={`about-section${fallback ? ' hero-fallback' : ''}`}>
        {!fallback && (
          <Suspense fallback={null}>
            <HeroBackground mode={mode} onFallback={() => setFallback(true)} />
          </Suspense>
        )}
        <div className="image-wrapper">
          <PjvMark mode={mode} />
        </div>
        <div className="content">
          <div className="social_icons">
            <a href="https://github.com/pjaramillov" target="_blank" rel="noreferrer"><GitHubIcon/></a>
            <a href="https://www.linkedin.com/in/pablo-jaramillo-vesperinas/" target="_blank" rel="noreferrer"><LinkedInIcon/></a>
          </div>
          <DecodeText as="h1" text="Pablo Jaramillo" />
          <DecodeText text="ML Engineer" delayMs={1100} />

          <div className="mobile_social_icons">
            <a href="https://github.com/pjaramillov" target="_blank" rel="noreferrer"><GitHubIcon/></a>
            <a href="https://www.linkedin.com/in/pablo-jaramillo-vesperinas/" target="_blank" rel="noreferrer"><LinkedInIcon/></a>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Main;