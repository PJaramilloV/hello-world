import React, {Suspense, useCallback, useState, useEffect} from "react";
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
import LazyPageField from './hero/field/LazyPageField';

function App() {
    const [mode, setMode] = useState<Mode>('dark');
    // The particle field lives behind the whole page. If it cannot run, the page drops
    // its panels and the hero shows the static image instead.
    const [fieldFailed, setFieldFailed] = useState(false);
    const handleFieldFallback = useCallback(() => setFieldFailed(true), []);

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
    <div className={`main-container ${mode === 'dark' ? 'dark-mode' : 'light-mode'}${fieldFailed ? '' : ' page-field-on'}`}>
        {!fieldFailed && (
            <Suspense fallback={null}>
                <LazyPageField mode={mode} onFallback={handleFieldFallback}/>
            </Suspense>
        )}
        <Navigation parentToChild={{mode}} modeChange={handleModeChange}/>
        <FadeIn transitionDuration={700}>
            <Main mode={mode} fieldFailed={fieldFailed}/>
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