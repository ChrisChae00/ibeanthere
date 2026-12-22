'use client';

import { useEffect, useRef, useState, type ComponentProps } from 'react';
import styles from './RevealSection.module.css';

export default function RevealSection({
  enabled = true,
  children,
  ...props
}: ComponentProps<'section'> & { enabled?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!enabled || !element) return;
    if (!('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [enabled]);

  return (
    <section {...props} ref={ref}>
      {enabled ? <div className={`${styles.reveal} ${visible ? styles.visible : ''}`}>{children}</div> : children}
    </section>
  );
}
