import { ReactNode } from 'react';
import { StepNavigation } from './StepNavigation';
import styles from './Layout.module.css';

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <>
      <div className={styles.layout}>
        <StepNavigation variant="desktop" />
        <main className={styles.main}>
          <StepNavigation variant="mobile" />
          {children}
        </main>
      </div>
    </>
  );
}
