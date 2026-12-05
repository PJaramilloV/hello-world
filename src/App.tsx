import React, {useState, useEffect} from "react";
import {
  Main,
  Timeline,
  Expertise,
  PersonalProjects,
  Contact,
  Navigation,
  Footer,
} from "./components";
import FadeIn from './components/FadeIn';
import './index.scss';
import type { Mode } from './hero/types';

function App() {
    const [mode, setMode] = useState<Mode>('dark');

    const handleModeChange = () => {
        if (mode === 'dark') {
            setMode('light');
        } else {
            setMode('dark');
        }
    }

    useEffect(() => {
        window.scrollTo({top: 0, left: 0, behavior: 'smooth'});
      }, []);

    return (
    <div className={`main-container ${mode === 'dark' ? 'dark-mode' : 'light-mode'}`}>
        <Navigation parentToChild={{mode}} modeChange={handleModeChange}/>
        <FadeIn transitionDuration={700}>
            <Main mode={mode}/>
            <Expertise/>
            <Timeline/>
            <PersonalProjects/>
            <Contact/>
        </FadeIn>
        <Footer />
    </div>
    );
}

export default App;