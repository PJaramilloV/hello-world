import React, { lazy, Suspense, useState } from "react";
import GitHubIcon from '@mui/icons-material/GitHub';
import LinkedInIcon from '@mui/icons-material/LinkedIn';
import '../assets/styles/Main.scss';
import DecodeText from '../hero/DecodeText';
import PjvMark from '../hero/pjv/PjvMark';
import type { Mode } from '../hero/types';

const HeroBackground = lazy(() => import('../hero/field/HeroBackground'));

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