import React from "react";
import GitHubIcon from '@mui/icons-material/GitHub';
import LinkedInIcon from '@mui/icons-material/LinkedIn';
import '../assets/styles/Main.scss';
import DecodeText from '../hero/DecodeText';
import type { Mode } from '../hero/types';

function Main({ mode }: { mode: Mode }) {

  return (
    <div className="container">
      <div className="about-section">
        <div className="image-wrapper">
          <img src="https://purepng.com/public/uploads/large/31508450097pvfewr0ivkfpo5tyz6do1gcgnwevbei6hcaromkvzral2l2yuzl0dxharwhya5ravvbn6aqdh1xi6mhp1ecbwdtknnzbhq9qqisy.png" alt="Avatar" />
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