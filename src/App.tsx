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

const FIELD_PREFERENCE_KEY = 'pageField';
function readFieldPreference(): boolean {
    try {
        return window.localStorage.getItem(FIELD_PREFERENCE_KEY) !== 'off';
    } catch {
        return true;
    }
}

function App() {
    const [mode, setMode] = useState<Mode>('dark');
    // The particle field lives behind the whole page. If it cannot run, the page drops
    // its panels and the hero shows the static image instead.
    const [fieldFailed, setFieldFailed] = useState(false);
    const handleFieldFallback = useCallback(() => setFieldFailed(true), []);
    // Visitors can switch the animated background off from the nav bar; the choice is remembered.
    const [fieldEnabled, setFieldEnabled] = useState(readFieldPreference);
    const handleFieldToggle = () => {
        const next = !fieldEnabled;
        setFieldEnabled(next);
        try {
            window.localStorage.setItem(FIELD_PREFERENCE_KEY, next ? 'on' : 'off');
        } catch {
            // Storage blocked (private mode, policy): the choice just lasts for this visit.
        }
    };
    const fieldOn = fieldEnabled && !fieldFailed;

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
    <div className={`main-container ${mode === 'dark' ? 'dark-mode' : 'light-mode'}${fieldOn ? ' page-field-on' : ''}`}>
        {fieldOn && (
            <Suspense fallback={null}>
                <LazyPageField mode={mode} onFallback={handleFieldFallback}/>
            </Suspense>
        )}
        <Navigation parentToChild={{mode}} modeChange={handleModeChange}
            field={fieldFailed ? undefined : {enabled: fieldEnabled, onToggle: handleFieldToggle}}/>
        <FadeIn transitionDuration={700}>
            <Main mode={mode} fieldFailed={!fieldOn}/>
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