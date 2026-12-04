import type { ReactNode } from 'react';
import styles from './BrewingIntro.module.css';

export default function BrewingIntro({ children }: { children: ReactNode }) {
  return <div className={styles.copy}>{children}</div>;
}
