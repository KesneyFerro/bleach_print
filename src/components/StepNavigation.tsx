import { useApp } from '../context/AppContext';
import type { AppState } from '../types';
import styles from './StepNavigation.module.css';

interface Step {
  id: AppState['currentScreen'];
  label: string;
  number: number;
}

const steps: Step[] = [
  { id: 'upload', label: 'Upload', number: 1 },
  { id: 'crop', label: 'Crop & Workspace', number: 2 },
  { id: 'halftone', label: 'Halftone & Features', number: 3 },
  { id: 'preview', label: 'Preview & Export', number: 4 }
];

interface StepNavigationProps {
  variant: 'desktop' | 'mobile';
}

export function StepNavigation({ variant }: StepNavigationProps) {
  const { state, setCurrentScreen } = useApp();

  if (variant === 'desktop') {
    return (
      <nav className={`${styles.nav} ${styles.navDesktop}`} aria-label="Step navigation">
        <h1 className={styles.title}>Bleach Stencil DXF</h1>
        <div className={styles.steps}>
          {steps.map((step) => (
            <button
              key={step.id}
              className={`${styles.step} ${state.currentScreen === step.id ? styles.stepActive : ''}`}
              onClick={() => setCurrentScreen(step.id)}
              aria-current={state.currentScreen === step.id ? 'step' : undefined}
            >
              <span className={styles.stepNumber}>{step.number}</span>
              <span className={styles.stepLabel}>{step.label}</span>
            </button>
          ))}
        </div>
      </nav>
    );
  }

  return (
    <nav className={`${styles.nav} ${styles.navMobile}`} aria-label="Step navigation">
      <div className={styles.stepsMobile}>
        {steps.map((step) => (
          <button
            key={step.id}
            className={`${styles.step} ${styles.stepMobile} ${
              state.currentScreen === step.id ? styles.stepActiveMobile : ''
            }`}
            onClick={() => setCurrentScreen(step.id)}
            aria-current={state.currentScreen === step.id ? 'step' : undefined}
          >
            {step.label}
          </button>
        ))}
      </div>
    </nav>
  );
}
